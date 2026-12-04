const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');
const activityService = require('../services/activityService');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDashboardAnalytics(req.user, req.query.workspace);
  res.status(200).json({
    success: true,
    data,
  });
});

const getFullAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getFullAnalytics(req.user, req.query.workspace);
  res.status(200).json({
    success: true,
    data,
  });
});

const getActivities = asyncHandler(async (req, res) => {
  const activities = await activityService.getActivities(req.user, {
    workspaceId: req.query.workspace,
    projectId: req.query.project,
    limit: req.query.limit,
  });
  res.status(200).json({
    success: true,
    data: { activities },
  });
});

module.exports = {
  getDashboard,
  getFullAnalytics,
  getActivities,
};
