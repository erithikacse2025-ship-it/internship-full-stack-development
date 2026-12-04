const Workspace = require('../models/Workspace');
const { Project } = require('../models/Project');
const { Task } = require('../models/Task');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const { canAccessWorkspace, toIdString } = require('../middleware/rbac');
const { logActivity } = require('./activityService');

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function listWorkspaces(user) {
  const filter = { isArchived: false };
  if (user.role !== 'ADMIN') {
    filter.$or = [{ owner: user._id }, { members: user._id }];
  }

  const workspaces = await Workspace.find(filter)
    .sort({ createdAt: 1 })
    .populate('owner', 'name email avatar role')
    .populate('members', 'name email avatar role title')
    .lean();

  const projectCounts = await Project.aggregate([
    { $match: { workspace: { $in: workspaces.map((w) => w._id) } } },
    { $group: { _id: '$workspace', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(projectCounts.map((p) => [p._id.toString(), p.count]));

  return workspaces.map((ws) => ({
    ...ws,
    projectCount: countMap.get(ws._id.toString()) || 0,
  }));
}

async function createWorkspace({ name, description, color, members = [] }, user) {
  const baseSlug = slugify(name) || 'workspace';
  let slug = baseSlug;
  let suffix = 1;
  while (await Workspace.exists({ slug })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const memberIds = Array.from(new Set([user._id.toString(), ...members.map(toIdString)]));

  const workspace = await Workspace.create({
    name,
    slug,
    description: description || '',
    color: color || '#1d4ed8',
    owner: user._id,
    members: memberIds,
  });

  await logActivity({
    actor: user._id,
    workspace: workspace._id,
    action: 'WORKSPACE_CREATED',
    entityType: 'Workspace',
    description: `Created workspace "${workspace.name}"`,
  });

  return Workspace.findById(workspace._id)
    .populate('owner', 'name email avatar role')
    .populate('members', 'name email avatar role title');
}

async function updateWorkspace(workspaceId, updates, user) {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError('Workspace not found.', 404);
  }
  if (!canAccessWorkspace(user, workspace) || user.role !== 'ADMIN') {
    throw new AppError('Only administrators can update workspaces.', 403);
  }

  if (updates.name !== undefined) workspace.name = updates.name;
  if (updates.description !== undefined) workspace.description = updates.description;
  if (updates.color !== undefined) workspace.color = updates.color;
  if (Array.isArray(updates.members)) {
    workspace.members = Array.from(
      new Set([workspace.owner.toString(), ...updates.members.map(toIdString)])
    );
  }

  await workspace.save();

  await logActivity({
    actor: user._id,
    workspace: workspace._id,
    action: 'WORKSPACE_UPDATED',
    entityType: 'Workspace',
    description: `Updated workspace "${workspace.name}"`,
  });

  return Workspace.findById(workspace._id)
    .populate('owner', 'name email avatar role')
    .populate('members', 'name email avatar role title');
}

async function deleteWorkspace(workspaceId, user) {
  if (user.role !== 'ADMIN') {
    throw new AppError('Only administrators can delete workspaces.', 403);
  }

  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError('Workspace not found.', 404);
  }

  const projects = await Project.find({ workspace: workspaceId }).select('_id');
  const projectIds = projects.map((p) => p._id);

  await Promise.all([
    Comment.deleteMany({ project: { $in: projectIds } }),
    Task.deleteMany({ workspace: workspaceId }),
    Project.deleteMany({ workspace: workspaceId }),
    Workspace.findByIdAndDelete(workspaceId),
  ]);

  await logActivity({
    actor: user._id,
    action: 'WORKSPACE_DELETED',
    entityType: 'Workspace',
    description: `Deleted workspace "${workspace.name}"`,
  });

  return { deletedId: workspaceId };
}

module.exports = {
  listWorkspaces,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
};
