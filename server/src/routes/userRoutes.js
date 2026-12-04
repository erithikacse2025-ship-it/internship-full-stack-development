const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const validateRequest = require('../middleware/validate');
const { USER_ROLES } = require('../models/User');

const router = express.Router();

router.use(protect);

router.get('/', userController.listUsers);
router.get('/:id', userController.getUserById);

router.post(
  '/',
  authorizeRoles('ADMIN'),
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('role').optional().isIn(USER_ROLES).withMessage('Invalid role specified.'),
  ],
  validateRequest,
  userController.createUser
);

router.patch(
  '/:id',
  authorizeRoles('ADMIN'),
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }),
    body('role').optional().isIn(USER_ROLES).withMessage('Invalid role specified.'),
    body('isActive').optional().isBoolean(),
  ],
  validateRequest,
  userController.updateUser
);

module.exports = router;
