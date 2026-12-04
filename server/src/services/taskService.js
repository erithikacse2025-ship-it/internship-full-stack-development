const { Task } = require('../models/Task');
const { Project } = require('../models/Project');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const { canAccessProject, canManageProject, toIdString } = require('../middleware/rbac');
const { logActivity } = require('./activityService');
const { createNotification } = require('./notificationService');
const { emitToProject } = require('../sockets');

const TASK_POPULATE = [
  { path: 'project', select: 'name status workspace' },
  { path: 'assignedTo', select: 'name email avatar role title' },
  { path: 'createdBy', select: 'name email avatar role' },
];

async function getAccessibleProjectIds(user) {
  if (user.role === 'ADMIN') return null;
  const projects = await Project.find({
    $or: [
      { manager: user._id },
      { createdBy: user._id },
      { members: user._id },
    ],
  }).select('_id');
  return projects.map((p) => p._id);
}

async function listTasks(user, filters = {}) {
  const query = {};

  if (filters.project) {
    const project = await Project.findById(filters.project);
    if (!project) {
      throw new AppError('Project not found.', 404);
    }
    if (!canAccessProject(user, project)) {
      throw new AppError('You do not have access to this project.', 403);
    }
    query.project = project._id;
  } else {
    const accessibleIds = await getAccessibleProjectIds(user);
    if (accessibleIds !== null) {
      query.project = { $in: accessibleIds };
    }
  }

  if (filters.workspace) query.workspace = filters.workspace;
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  if (filters.assignedTo) {
    query.assignedTo = filters.assignedTo === 'unassigned' ? null : filters.assignedTo;
  }
  if (filters.overdue === 'true') {
    query.status = { $ne: 'Completed' };
    query.dueDate = { $lt: new Date() };
  }
  if (filters.search && filters.search.trim()) {
    const regex = new RegExp(filters.search.trim(), 'i');
    query.$or = [{ title: regex }, { description: regex }];
  }

  const tasks = await Task.find(query)
    .sort({ status: 1, order: 1, dueDate: 1, createdAt: -1 })
    .populate(TASK_POPULATE)
    .lean();

  // Attach comment counts
  const taskIds = tasks.map((t) => t._id);
  const counts = await Comment.aggregate([
    { $match: { task: { $in: taskIds } } },
    { $group: { _id: '$task', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

  return tasks.map((t) => ({
    ...t,
    commentCount: countMap.get(t._id.toString()) || 0,
  }));
}

async function getTaskById(taskId, user) {
  const task = await Task.findById(taskId).populate(TASK_POPULATE).lean();
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project._id || task.project);
  if (!canAccessProject(user, project)) {
    throw new AppError('You do not have access to this task.', 403);
  }

  const comments = await Comment.find({ task: taskId })
    .sort({ createdAt: 1 })
    .populate('author', 'name email avatar role title')
    .lean();

  return { ...task, comments };
}

async function createTask(data, user) {
  const project = await Project.findById(data.project);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(user, project)) {
    throw new AppError('Only admins or project managers can create tasks.', 403);
  }

  const status = data.status || 'To Do';
  const lastInCol = await Task.findOne({ project: project._id, status })
    .sort({ order: -1 })
    .select('order')
    .lean();
  const nextOrder = lastInCol ? lastInCol.order + 1 : 0;

  if (data.assignedTo) {
    const assigneeId = toIdString(data.assignedTo);
    if (!project.members.some((m) => m.toString() === assigneeId)) {
      project.members.push(assigneeId);
      await project.save();
    }
  }

  const task = await Task.create({
    title: data.title,
    description: data.description || '',
    project: project._id,
    workspace: project.workspace,
    assignedTo: data.assignedTo || null,
    createdBy: user._id,
    priority: data.priority || 'Medium',
    status,
    dueDate: new Date(data.dueDate),
    completedAt: status === 'Completed' ? new Date() : null,
    order: nextOrder,
  });

  await logActivity({
    actor: user._id,
    workspace: project.workspace,
    project: project._id,
    task: task._id,
    action: 'TASK_CREATED',
    entityType: 'Task',
    description: `Created task "${task.title}" in ${project.name}`,
  });

  if (task.assignedTo) {
    await createNotification({
      recipient: task.assignedTo,
      sender: user._id,
      type: 'TASK_ASSIGNED',
      title: 'New Task Assigned',
      message: `${user.name} assigned you "${task.title}" in ${project.name}.`,
      link: `/projects/${project._id}`,
      relatedProject: project._id,
      relatedTask: task._id,
    });
  }

  const populated = await Task.findById(task._id).populate(TASK_POPULATE).lean();
  populated.commentCount = 0;
  emitToProject(project._id, 'task:created', populated);
  return populated;
}

async function updateTask(taskId, updates, user) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project || !canAccessProject(user, project)) {
    throw new AppError('You do not have access to this task.', 403);
  }

  const isManager = canManageProject(user, project);

  if (!isManager) {
    // MEMBER permissions: can update status/order on tasks assigned to them
    const isAssignee = task.assignedTo && task.assignedTo.toString() === user._id.toString();
    if (!isAssignee) {
      throw new AppError('Members can only update tasks assigned to them.', 403);
    }
    const disallowedFields = ['title', 'description', 'priority', 'dueDate', 'assignedTo', 'project'];
    const attemptedRestricted = disallowedFields.some((f) => updates[f] !== undefined);
    if (attemptedRestricted) {
      throw new AppError('Only admins or managers can edit task details, priority, assignee, or due date.', 403);
    }
  }

  const previousAssignee = task.assignedTo ? task.assignedTo.toString() : null;
  const previousStatus = task.status;

  if (isManager) {
    if (updates.title !== undefined) task.title = updates.title;
    if (updates.description !== undefined) task.description = updates.description;
    if (updates.priority !== undefined) task.priority = updates.priority;
    if (updates.dueDate !== undefined) {
      task.dueDate = new Date(updates.dueDate);
      task.reminderSent = false;
    }
    if (updates.assignedTo !== undefined) {
      task.assignedTo = updates.assignedTo || null;
      if (task.assignedTo && !project.members.some((m) => m.toString() === task.assignedTo.toString())) {
        project.members.push(task.assignedTo);
        await project.save();
      }
    }
  }

  if (updates.status !== undefined) {
    task.status = updates.status;
    if (updates.status === 'Completed' && !task.completedAt) {
      task.completedAt = new Date();
    } else if (updates.status !== 'Completed') {
      task.completedAt = null;
    }
  }
  if (updates.order !== undefined) {
    task.order = Number(updates.order);
  }

  await task.save();

  if (updates.status && updates.status !== previousStatus) {
    await logActivity({
      actor: user._id,
      workspace: project.workspace,
      project: project._id,
      task: task._id,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'Task',
      description: `Moved "${task.title}" from ${previousStatus} to ${task.status}`,
    });

    const notifyTarget =
      user._id.toString() === project.manager.toString()
        ? task.assignedTo
        : project.manager;

    if (notifyTarget) {
      await createNotification({
        recipient: notifyTarget,
        sender: user._id,
        type: 'TASK_UPDATED',
        title: 'Task Status Updated',
        message: `${user.name} moved "${task.title}" to ${task.status}.`,
        link: `/projects/${project._id}`,
        relatedProject: project._id,
        relatedTask: task._id,
      });
    }
  } else {
    await logActivity({
      actor: user._id,
      workspace: project.workspace,
      project: project._id,
      task: task._id,
      action: 'TASK_UPDATED',
      entityType: 'Task',
      description: `Updated task "${task.title}"`,
    });
  }

  const newAssignee = task.assignedTo ? task.assignedTo.toString() : null;
  if (newAssignee && newAssignee !== previousAssignee) {
    await createNotification({
      recipient: newAssignee,
      sender: user._id,
      type: 'TASK_ASSIGNED',
      title: 'Task Assigned to You',
      message: `${user.name} assigned "${task.title}" in ${project.name} to you.`,
      link: `/projects/${project._id}`,
      relatedProject: project._id,
      relatedTask: task._id,
    });
  }

  const populated = await Task.findById(task._id).populate(TASK_POPULATE).lean();
  populated.commentCount = await Comment.countDocuments({ task: task._id });
  emitToProject(project._id, 'task:updated', populated);
  return populated;
}

async function deleteTask(taskId, user) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project || !canManageProject(user, project)) {
    throw new AppError('Only admins or project managers can delete tasks.', 403);
  }

  await Promise.all([
    Comment.deleteMany({ task: task._id }),
    Task.findByIdAndDelete(task._id),
  ]);

  await logActivity({
    actor: user._id,
    workspace: project.workspace,
    project: project._id,
    action: 'TASK_DELETED',
    entityType: 'Task',
    description: `Deleted task "${task.title}"`,
  });

  emitToProject(project._id, 'task:deleted', {
    taskId: task._id.toString(),
    projectId: project._id.toString(),
  });

  return { deletedId: task._id.toString() };
}

async function addComment(taskId, content, user) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project || !canAccessProject(user, project)) {
    throw new AppError('You do not have access to comment on this task.', 403);
  }

  const comment = await Comment.create({
    task: task._id,
    project: project._id,
    author: user._id,
    content,
  });

  const populated = await Comment.findById(comment._id)
    .populate('author', 'name email avatar role title')
    .lean();

  await logActivity({
    actor: user._id,
    workspace: project.workspace,
    project: project._id,
    task: task._id,
    action: 'COMMENT_ADDED',
    entityType: 'Comment',
    description: `Commented on "${task.title}"`,
  });

  const recipients = new Set();
  if (task.assignedTo) recipients.add(task.assignedTo.toString());
  if (project.manager) recipients.add(project.manager.toString());
  recipients.delete(user._id.toString());

  for (const recipient of recipients) {
    await createNotification({
      recipient,
      sender: user._id,
      type: 'COMMENT_ADDED',
      title: 'New Comment on Task',
      message: `${user.name} commented on "${task.title}": "${content.slice(0, 70)}${content.length > 70 ? '...' : ''}"`,
      link: `/projects/${project._id}`,
      relatedProject: project._id,
      relatedTask: task._id,
    });
  }

  emitToProject(project._id, 'comment:added', { taskId: task._id.toString(), comment: populated });
  return populated;
}

module.exports = {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  addComment,
};
