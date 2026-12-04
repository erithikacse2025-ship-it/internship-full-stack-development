const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const upload = require('../middleware/upload');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters.'),
  ],
  validateRequest,
  authController.register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validateRequest,
  authController.login
);

router.post('/logout', protect, authController.logout);
router.get('/me', protect, authController.getMe);

router.patch(
  '/me',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }),
    body('title').optional().trim().isLength({ max: 80 }),
    body('department').optional().trim().isLength({ max: 80 }),
    body('bio').optional().trim().isLength({ max: 300 }),
  ],
  validateRequest,
  authController.updateMe
);

router.post(
  '/avatar',
  protect,
  upload.single('avatar'),
  authController.uploadAvatar
);

module.exports = router;
