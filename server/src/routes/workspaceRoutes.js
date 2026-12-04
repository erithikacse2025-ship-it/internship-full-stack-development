const express = require('express');
const { body } = require('express-validator');
const workspaceController = require('../controllers/workspaceController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', workspaceController.listWorkspaces);

router.post(
  '/',
  authorizeRoles('ADMIN'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Workspace name must be 2-100 characters.'),
    body('description').optional().trim().isLength({ max: 500 }),
  ],
  validateRequest,
  workspaceController.createWorkspace
);

router.patch(
  '/:id',
  authorizeRoles('ADMIN'),
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('description').optional().trim().isLength({ max: 500 }),
  ],
  validateRequest,
  workspaceController.updateWorkspace
);

router.delete('/:id', authorizeRoles('ADMIN'), workspaceController.deleteWorkspace);

module.exports = router;
