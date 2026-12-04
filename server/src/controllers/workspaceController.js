const asyncHandler = require('../utils/asyncHandler');
const workspaceService = require('../services/workspaceService');

const listWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await workspaceService.listWorkspaces(req.user);
  res.status(200).json({
    success: true,
    data: { workspaces },
  });
});

const createWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.createWorkspace(req.body, req.user);
  res.status(201).json({
    success: true,
    message: 'Workspace created successfully.',
    data: { workspace },
  });
});

const updateWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.updateWorkspace(req.params.id, req.body, req.user);
  res.status(200).json({
    success: true,
    message: 'Workspace updated successfully.',
    data: { workspace },
  });
});

const deleteWorkspace = asyncHandler(async (req, res) => {
  const result = await workspaceService.deleteWorkspace(req.params.id, req.user);
  res.status(200).json({
    success: true,
    message: 'Workspace deleted successfully.',
    data: result,
  });
});

module.exports = {
  listWorkspaces,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
};
