const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/userService');

const listUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers(req.query);
  res.status(200).json({
    success: true,
    data: { users },
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const data = await userService.getUserProfileWithAssignments(req.params.id, req.user);
  res.status(200).json({
    success: true,
    data,
  });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createTeamMember(req.body, req.user);
  res.status(201).json({
    success: true,
    message: 'Team member invited successfully.',
    data: { user },
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateTeamMember(req.params.id, req.body, req.user);
  res.status(200).json({
    success: true,
    message: 'Team member updated successfully.',
    data: { user },
  });
});

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
};
