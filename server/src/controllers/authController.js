const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
const { isCloudinaryConfigured, uploadImageBuffer } = require('../config/cloudinary');
const AppError = require('../utils/AppError');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, title, department } = req.body;
  const result = await authService.registerUser({
    name,
    email,
    password,
    title,
    department,
  });

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.loginUser({ email, password });

  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: result,
  });
});

const logout = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user },
  });
});

const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select an image file to upload.', 400);
  }

  let avatarUrl;
  if (isCloudinaryConfigured()) {
    const uploaded = await uploadImageBuffer(req.file.buffer, 'teamflow/avatars');
    avatarUrl = uploaded.secure_url;
  } else {
    // Clean data-URI fallback when Cloudinary credentials are not set in local dev
    const base64 = req.file.buffer.toString('base64');
    avatarUrl = `data:${req.file.mimetype};base64,${base64}`;
  }

  const user = await authService.updateProfile(req.user._id, { avatar: avatarUrl });
  res.status(200).json({
    success: true,
    message: 'Avatar updated successfully.',
    data: { user },
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateMe,
  uploadAvatar,
};
