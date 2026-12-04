const ActivityLog = require('../models/ActivityLog');
const { Project } = require('../models/Project');

async function logActivity({
  actor,
  workspace = null,
  project = null,
  task = null,
  action,
  entityType,
  description,
  metadata = {},
}) {
  try {
    const entry = await ActivityLog.create({
      actor,
      workspace,
      project,
      task,
      action,
      entityType,
      description,
      metadata,
    });
    return entry;
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', err.message);
    return null;
  }
}

async function getActivities(user, { workspaceId, projectId, limit = 20 } = {}) {
  const query = {};

  if (workspaceId) {
    query.workspace = workspaceId;
  }
  if (projectId) {
    query.project = projectId;
  }

  if (user.role !== 'ADMIN' && !projectId) {
    const accessibleProjects = await Project.find({
      $or: [
        { manager: user._id },
        { createdBy: user._id },
        { members: user._id },
      ],
    }).select('_id');
    const projectIds = accessibleProjects.map((p) => p._id);
    query.$or = [
      { project: { $in: projectIds } },
      { actor: user._id },
    ];
  }

  const parsedLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);

  return ActivityLog.find(query)
    .sort({ createdAt: -1 })
    .limit(parsedLimit)
    .populate('actor', 'name email avatar role')
    .populate('project', 'name')
    .populate('task', 'title status')
    .lean();
}

module.exports = {
  logActivity,
  getActivities,
};
