const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models/User');
const Workspace = require('../models/Workspace');
const AppError = require('../utils/AppError');

function generateToken(userId) {
  return jwt.sign({ id: userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function registerUser({ name, email, password, title, department }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // First user registered in an empty database becomes ADMIN so initial setup is never locked out.
  const userCount = await User.countDocuments();
  const assignedRole = userCount === 0 ? 'ADMIN' : 'MEMBER';

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: assignedRole,
    title: title || (assignedRole === 'ADMIN' ? 'Workspace Administrator' : 'Team Member'),
    department: department || 'Engineering',
  });

  // Add newly registered user to the primary workspace if one exists
  const defaultWorkspace = await Workspace.findOne({ isArchived: false }).sort({ createdAt: 1 });
  if (defaultWorkspace) {
    await Workspace.findByIdAndUpdate(defaultWorkspace._id, {
      $addToSet: { members: user._id },
    });
  }

  const token = generateToken(user._id);
  return { user: user.toJSON(), token };
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  user.lastActiveAt = new Date();
  await user.save();

  const token = generateToken(user._id);
  return { user: user.toJSON(), token };
}

async function updateProfile(userId, updates) {
  const allowed = {};
  if (updates.name !== undefined) allowed.name = updates.name;
  if (updates.title !== undefined) allowed.title = updates.title;
  if (updates.department !== undefined) allowed.department = updates.department;
  if (updates.bio !== undefined) allowed.bio = updates.bio;
  if (updates.avatar !== undefined) allowed.avatar = updates.avatar;

  const user = await User.findByIdAndUpdate(userId, allowed, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  return user;
}

module.exports = {
  generateToken,
  registerUser,
  loginUser,
  updateProfile,
};
