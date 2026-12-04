const asyncHandler = require('../utils/asyncHandler');
const taskService = require('../services/taskService');

const listTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listTasks(req.user, req.query);
  res.status(200).json({
    success: true,
    data: { tasks },
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user);
  res.status(200).json({
    success: true,
    data: { task },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user);
  res.status(201).json({
    success: true,
    message: 'Task created successfully.',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user);
  res.status(200).json({
    success: true,
    message: 'Task updated successfully.',
    data: { task },
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status, order } = req.body;
  const task = await taskService.updateTask(req.params.id, { status, order }, req.user);
  res.status(200).json({
    success: true,
    message: 'Task status updated.',
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTask(req.params.id, req.user);
  res.status(200).json({
    success: true,
    message: 'Task deleted successfully.',
    data: result,
  });
});

const addComment = asyncHandler(async (req, res) => {
  const comment = await taskService.addComment(req.params.id, req.body.content, req.user);
  res.status(201).json({
    success: true,
    message: 'Comment added.',
    data: { comment },
  });
});

module.exports = {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
  addComment,
};
