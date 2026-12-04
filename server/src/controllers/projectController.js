const asyncHandler = require('../utils/asyncHandler');
const projectService = require('../services/projectService');

const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.user, req.query);
  res.status(200).json({
    success: true,
    data: { projects },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.id, req.user);
  res.status(200).json({
    success: true,
    data: { project },
  });
});

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user);
  res.status(201).json({
    success: true,
    message: 'Project created successfully.',
    data: { project },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.user);
  res.status(200).json({
    success: true,
    message: 'Project updated successfully.',
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.id, req.user);
  res.status(200).json({
    success: true,
    message: 'Project deleted successfully.',
    data: result,
  });
});

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
};
