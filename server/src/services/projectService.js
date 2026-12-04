const mongoose = require('mongoose');
const { Project } = require('../models/Project');
const { Task } = require('../models/Task');
const Comment = require('../models/Comment');
const Workspace = require('../models/Workspace');
const AppError = require('../utils/AppError');
const { canAccessProject, canManageProject, toIdString } = require('../middleware/rbac');
const { logActivity } = require('./activityService');
const { createNotification } = require('./notificationService');
const { emitToProject } = require('../sockets');

async function attachTaskStatsToProjects(projects) {
  if (!projects.length) return [];

  const projectIds = projects.map((p) => new mongoose.Types.ObjectId(p._id));
  const now = new Date();

  const stats = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
        },
        todoTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'To Do'] }, 1, 0] },
        },
        overdueTasks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $lt: ['$dueDate', now] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [s._id.toString(), s]));

  return projects.map((project) => {
    const s = statsMap.get(project._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      todoTasks: 0,
      overdueTasks: 0,
    };
    const progress =
      s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0;

    return {
      ...project,
      taskStats: {
        totalTasks: s.totalTasks,
        completedTasks: s.completedTasks,
        inProgressTasks: s.inProgressTasks,
        todoTasks: s.todoTasks,
        overdueTasks: s.overdueTasks,
        progress,
      },
    };
  });
}

async function listProjects(user, { workspace, status, search } = {}) {
  const filter = {};
  if (workspace) filter.workspace = workspace;
  if (status) filter.status = status;
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { description: regex }];
  }

  if (user.role !== 'ADMIN') {
    const accessFilter = {
      $or: [
        { manager: user._id },
        { createdBy: user._id },
        { members: user._id },
      ],
    };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, accessFilter];
      delete filter.$or;
    } else {
      Object.assign(filter, accessFilter);
    }
  }

  const projects = await Project.find(filter)
    .sort({ updatedAt: -1 })
    .populate('workspace', 'name color slug')
    .populate('manager', 'name email avatar role title')
    .populate('members', 'name email avatar role title')
    .populate('createdBy', 'name email avatar')
    .lean();

  return attachTaskStatsToProjects(projects);
}

async function getProjectById(projectId, user) {
  const project = await Project.findById(projectId)
    .populate('workspace', 'name color slug')
    .populate('manager', 'name email avatar role title')
    .populate('members', 'name email avatar role title department')
    .populate('createdBy', 'name email avatar')
    .lean();

  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canAccessProject(user, project)) {
    throw new AppError('You do not have access to this project.', 403);
  }

  const [enriched] = await attachTaskStatsToProjects([project]);
  return enriched;
}

async function createProject(data, user) {
  let workspaceId = data.workspace;
  if (!workspaceId) {
    const defaultWs = await Workspace.findOne({ isArchived: false }).sort({ createdAt: 1 });
    if (!defaultWs) {
      throw new AppError('No workspace found. Please create a workspace first.', 400);
    }
    workspaceId = defaultWs._id;
  } else {
    const exists = await Workspace.exists({ _id: workspaceId });
    if (!exists) {
      throw new AppError('Selected workspace does not exist.', 404);
    }
  }

  const startDate = new Date(data.startDate);
  const deadline = new Date(data.deadline);
  if (deadline < startDate) {
    throw new AppError('Project deadline cannot be earlier than start date.', 400);
  }

  const managerId = data.manager ? toIdString(data.manager) : user._id.toString();
  const memberSet = new Set([
    user._id.toString(),
    managerId,
    ...(Array.isArray(data.members) ? data.members.map(toIdString) : []),
  ]);

  const project = await Project.create({
    name: data.name,
    description: data.description || '',
    workspace: workspaceId,
    startDate,
    deadline,
    status: data.status || 'Active',
    priority: data.priority || 'Medium',
    manager: managerId,
    members: Array.from(memberSet),
    createdBy: user._id,
    tags: Array.isArray(data.tags) ? data.tags : [],
  });

  await Workspace.findByIdAndUpdate(workspaceId, {
    $addToSet: { members: { $each: Array.from(memberSet) } },
  });

  await logActivity({
    actor: user._id,
    workspace: workspaceId,
    project: project._id,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    description: `Created project "${project.name}"`,
  });

  for (const memberId of memberSet) {
    if (memberId !== user._id.toString()) {
      await createNotification({
        recipient: memberId,
        sender: user._id,
        type: 'PROJECT_UPDATE',
        title: 'Added to New Project',
        message: `${user.name} added you to "${project.name}".`,
        link: `/projects/${project._id}`,
        relatedProject: project._id,
      });
    }
  }

  return getProjectById(project._id, user);
}

async function updateProject(projectId, updates, user) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(user, project)) {
    throw new AppError('You do not have permission to update this project.', 403);
  }

  const previousMembers = new Set(project.members.map((m) => m.toString()));
  const previousStatus = project.status;

  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  if (updates.workspace !== undefined) project.workspace = updates.workspace;
  if (updates.startDate !== undefined) project.startDate = new Date(updates.startDate);
  if (updates.deadline !== undefined) project.deadline = new Date(updates.deadline);
  if (project.deadline < project.startDate) {
    throw new AppError('Project deadline cannot be earlier than start date.', 400);
  }
  if (updates.status !== undefined) project.status = updates.status;
  if (updates.priority !== undefined) project.priority = updates.priority;
  if (updates.manager !== undefined) project.manager = updates.manager;
  if (Array.isArray(updates.tags)) project.tags = updates.tags;

  if (Array.isArray(updates.members)) {
    const updatedSet = new Set([
      project.manager.toString(),
      ...updates.members.map(toIdString),
    ]);
    project.members = Array.from(updatedSet);
  } else {
    if (!project.members.some((m) => m.toString() === project.manager.toString())) {
      project.members.push(project.manager);
    }
  }

  await project.save();

  await logActivity({
    actor: user._id,
    workspace: project.workspace,
    project: project._id,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    description: `Updated project "${project.name}"`,
  });

  // Notify newly added members
  for (const mId of project.members) {
    const idStr = mId.toString();
    if (!previousMembers.has(idStr) && idStr !== user._id.toString()) {
      await createNotification({
        recipient: idStr,
        sender: user._id,
        type: 'PROJECT_UPDATE',
        title: 'Added to Project',
        message: `${user.name} added you to "${project.name}".`,
        link: `/projects/${project._id}`,
        relatedProject: project._id,
      });
    }
  }

  // Notify existing members if status changed
  if (updates.status && updates.status !== previousStatus) {
    for (const mId of project.members) {
      const idStr = mId.toString();
      if (previousMembers.has(idStr) && idStr !== user._id.toString()) {
        await createNotification({
          recipient: idStr,
          sender: user._id,
          type: 'PROJECT_UPDATE',
          title: 'Project Status Updated',
          message: `"${project.name}" status changed from ${previousStatus} to ${project.status}.`,
          link: `/projects/${project._id}`,
          relatedProject: project._id,
        });
      }
    }
  }

  const result = await getProjectById(project._id, user);
  emitToProject(project._id, 'project:updated', result);
  return result;
}

async function deleteProject(projectId, user) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(user, project)) {
    throw new AppError('You do not have permission to delete this project.', 403);
  }

  await Promise.all([
    Comment.deleteMany({ project: project._id }),
    Task.deleteMany({ project: project._id }),
    Project.findByIdAndDelete(project._id),
  ]);

  await logActivity({
    actor: user._id,
    workspace: project.workspace,
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    description: `Deleted project "${project.name}"`,
  });

  emitToProject(project._id, 'project:deleted', { projectId: project._id.toString() });
  return { deletedId: project._id.toString() };
}

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  attachTaskStatsToProjects,
};
