const { User } = require('../models/User');
const { Task } = require('../models/Task');
const { Project } = require('../models/Project');
const Workspace = require('../models/Workspace');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activityService');
const { createNotification } = require('./notificationService');

async function listUsers({ search, role, includeInactive } = {}) {
  const filter = {};
  if (includeInactive !== 'true') {
    filter.isActive = true;
  }
  if (role) {
    filter.role = role;
  }
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { title: regex }, { department: regex }];
  }

  const users = await User.find(filter).sort({ role: 1, name: 1 }).lean();

  const [taskAgg, projectAgg] = await Promise.all([
    Task.aggregate([
      { $match: { assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          assignedTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
          pendingTasks: {
            $sum: { $cond: [{ $ne: ['$status', 'Completed'] }, 1, 0] },
          },
        },
      },
    ]),
    Project.aggregate([
      { $unwind: '$members' },
      { $group: { _id: '$members', projectCount: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(taskAgg.map((t) => [t._id.toString(), t]));
  const projMap = new Map(projectAgg.map((p) => [p._id.toString(), p.projectCount]));

  return users.map((u) => {
    const stats = taskMap.get(u._id.toString()) || {
      assignedTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
    };
    return {
      ...u,
      stats: {
        assignedTasks: stats.assignedTasks,
        completedTasks: stats.completedTasks,
        pendingTasks: stats.pendingTasks,
        projectCount: projMap.get(u._id.toString()) || 0,
      },
    };
  });
}

async function getUserProfileWithAssignments(userId, requester) {
  const user = await User.findById(userId).lean();
  if (!user) {
    throw new AppError('Team member not found.', 404);
  }

  const projectFilter = { members: userId };
  if (requester.role !== 'ADMIN') {
    projectFilter.$or = [
      { manager: requester._id },
      { createdBy: requester._id },
      { members: requester._id },
    ];
  }

  const projects = await Project.find(projectFilter)
    .select('name status deadline priority')
    .lean();

  const taskFilter = { assignedTo: userId };
  if (requester.role !== 'ADMIN') {
    const accessibleProjIds = projects.map((p) => p._id);
    taskFilter.project = { $in: accessibleProjIds };
  }

  const tasks = await Task.find(taskFilter)
    .sort({ dueDate: 1 })
    .populate('project', 'name status')
    .lean();

  return { user, projects, tasks };
}

async function createTeamMember({ name, email, password, role, title, department }, actor) {
  const normalizedEmail = email.toLowerCase().trim();
  const exists = await User.exists({ email: normalizedEmail });
  if (exists) {
    throw new AppError('A user with this email already exists.', 409);
  }

  const newUser = await User.create({
    name,
    email: normalizedEmail,
    password: password || 'TeamFlow@123',
    role: role || 'MEMBER',
    title: title || 'Team Member',
    department: department || 'Engineering',
  });

  const defaultWs = await Workspace.findOne({ isArchived: false }).sort({ createdAt: 1 });
  if (defaultWs) {
    await Workspace.findByIdAndUpdate(defaultWs._id, {
      $addToSet: { members: newUser._id },
    });
  }

  await logActivity({
    actor: actor._id,
    action: 'MEMBER_INVITED',
    entityType: 'User',
    description: `Invited ${newUser.name} (${newUser.role}) to TeamFlow`,
  });

  await createNotification({
    recipient: newUser._id,
    sender: actor._id,
    type: 'WORKSPACE_UPDATE',
    title: 'Welcome to TeamFlow',
    message: `${actor.name} added you to TeamFlow as ${newUser.role}.`,
    link: '/dashboard',
  });

  return newUser.toJSON();
}

async function updateTeamMember(userId, updates, actor) {
  const target = await User.findById(userId);
  if (!target) {
    throw new AppError('User not found.', 404);
  }

  if (target._id.toString() === actor._id.toString() && updates.isActive === false) {
    throw new AppError('You cannot deactivate your own account.', 400);
  }

  if (target.role === 'ADMIN' && updates.role && updates.role !== 'ADMIN') {
    const adminCount = await User.countDocuments({ role: 'ADMIN', isActive: true });
    if (adminCount <= 1) {
      throw new AppError('Cannot demote the last active administrator.', 400);
    }
  }

  if (updates.name !== undefined) target.name = updates.name;
  if (updates.role !== undefined) target.role = updates.role;
  if (updates.title !== undefined) target.title = updates.title;
  if (updates.department !== undefined) target.department = updates.department;
  if (updates.isActive !== undefined) target.isActive = updates.isActive;

  await target.save();

  await logActivity({
    actor: actor._id,
    action: 'MEMBER_UPDATED',
    entityType: 'User',
    description: `Updated team member ${target.name} (${target.role})`,
  });

  return target.toJSON();
}

module.exports = {
  listUsers,
  getUserProfileWithAssignments,
  createTeamMember,
  updateTeamMember,
};
