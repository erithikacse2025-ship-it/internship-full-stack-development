const mongoose = require('mongoose');
const { Project } = require('../models/Project');
const { Task } = require('../models/Task');
const { User } = require('../models/User');
const { attachTaskStatsToProjects } = require('./projectService');
const { getActivities } = require('./activityService');

async function getScopedProjectIds(user, workspaceId) {
  const filter = {};
  if (workspaceId) {
    filter.workspace = new mongoose.Types.ObjectId(workspaceId);
  }
  if (user.role !== 'ADMIN') {
    filter.$or = [
      { manager: user._id },
      { createdBy: user._id },
      { members: user._id },
    ];
  }
  const projects = await Project.find(filter)
    .populate('workspace', 'name color')
    .populate('manager', 'name avatar')
    .lean();

  return projects;
}

async function getDashboardAnalytics(user, workspaceId) {
  const projects = await getScopedProjectIds(user, workspaceId);
  const projectIds = projects.map((p) => p._id);
  const now = new Date();
  const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const taskMatch = { project: { $in: projectIds } };

  const [
    totalTasks,
    completedTasks,
    inProgressTasks,
    todoTasks,
    overdueTasks,
    priorityStats,
    upcomingDeadlines,
    enrichedProjects,
    recentActivities,
  ] = await Promise.all([
    Task.countDocuments(taskMatch),
    Task.countDocuments({ ...taskMatch, status: 'Completed' }),
    Task.countDocuments({ ...taskMatch, status: 'In Progress' }),
    Task.countDocuments({ ...taskMatch, status: 'To Do' }),
    Task.countDocuments({
      ...taskMatch,
      status: { $ne: 'Completed' },
      dueDate: { $lt: now },
    }),
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.find({
      ...taskMatch,
      status: { $ne: 'Completed' },
      dueDate: { $lte: next7Days },
    })
      .sort({ dueDate: 1 })
      .limit(8)
      .populate('project', 'name')
      .populate('assignedTo', 'name avatar')
      .lean(),
    attachTaskStatsToProjects(projects.slice(0, 6)),
    getActivities(user, { workspaceId, limit: 10 }),
  ]);

  const pendingTasks = todoTasks + inProgressTasks;
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const activeProjects = projects.filter((p) => p.status === 'Active').length;

  const priorityMap = new Map(priorityStats.map((p) => [p._id, p.count]));

  return {
    summary: {
      totalProjects: projects.length,
      activeProjects,
      totalTasks,
      completedTasks,
      inProgressTasks,
      todoTasks,
      pendingTasks,
      overdueTasks,
      completionRate,
    },
    statusDistribution: [
      { name: 'To Do', value: todoTasks, color: '#64748b' },
      { name: 'In Progress', value: inProgressTasks, color: '#2563eb' },
      { name: 'Completed', value: completedTasks, color: '#10b981' },
    ],
    priorityDistribution: [
      { name: 'High', value: priorityMap.get('High') || 0, color: '#ef4444' },
      { name: 'Medium', value: priorityMap.get('Medium') || 0, color: '#f59e0b' },
      { name: 'Low', value: priorityMap.get('Low') || 0, color: '#3b82f6' },
    ],
    projectProgress: enrichedProjects.map((p) => ({
      _id: p._id,
      name: p.name,
      status: p.status,
      deadline: p.deadline,
      progress: p.taskStats.progress,
      totalTasks: p.taskStats.totalTasks,
      completedTasks: p.taskStats.completedTasks,
    })),
    upcomingDeadlines,
    recentActivities,
  };
}

async function getFullAnalytics(user, workspaceId) {
  const dashboard = await getDashboardAnalytics(user, workspaceId);
  const projects = await getScopedProjectIds(user, workspaceId);
  const projectIds = projects.map((p) => p._id);
  const allEnrichedProjects = await attachTaskStatsToProjects(projects);

  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [memberAgg, createdMonthly, completedMonthly, projectMonthly, activeUsers] =
    await Promise.all([
      Task.aggregate([
        { $match: { project: { $in: projectIds }, assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo',
            assigned: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
            },
            inProgress: {
              $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
            },
            todo: {
              $sum: { $cond: [{ $eq: ['$status', 'To Do'] }, 1, 0] },
            },
            overdue: {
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
      ]),
      Task.aggregate([
        { $match: { project: { $in: projectIds }, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Task.aggregate([
        {
          $match: {
            project: { $in: projectIds },
            status: 'Completed',
            completedAt: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$completedAt' },
              month: { $month: '$completedAt' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Project.aggregate([
        { $match: { _id: { $in: projectIds }, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      User.find({ isActive: true }).select('name email avatar role title').lean(),
    ]);

  const userMap = new Map(activeUsers.map((u) => [u._id.toString(), u]));
  const teamProductivity = memberAgg
    .map((m) => {
      const u = userMap.get(m._id.toString());
      if (!u) return null;
      return {
        user: u,
        assigned: m.assigned,
        completed: m.completed,
        inProgress: m.inProgress,
        todo: m.todo,
        overdue: m.overdue,
        completionRate: m.assigned > 0 ? Math.round((m.completed / m.assigned) * 100) : 0,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.completed - a.completed);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const createdMap = new Map(
    createdMonthly.map((item) => [`${item._id.year}-${item._id.month}`, item.count])
  );
  const completedMap = new Map(
    completedMonthly.map((item) => [`${item._id.year}-${item._id.month}`, item.count])
  );
  const projectMap = new Map(
    projectMonthly.map((item) => [`${item._id.year}-${item._id.month}`, item.count])
  );

  const monthlyActivity = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
    monthlyActivity.push({
      month: `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
      tasksCreated: createdMap.get(key) || 0,
      tasksCompleted: completedMap.get(key) || 0,
      projectsCreated: projectMap.get(key) || 0,
    });
  }

  return {
    ...dashboard,
    projectProgress: allEnrichedProjects.map((p) => ({
      _id: p._id,
      name: p.name,
      status: p.status,
      deadline: p.deadline,
      progress: p.taskStats.progress,
      totalTasks: p.taskStats.totalTasks,
      completedTasks: p.taskStats.completedTasks,
    })),
    teamProductivity,
    monthlyActivity,
  };
}

module.exports = {
  getDashboardAnalytics,
  getFullAnalytics,
};
