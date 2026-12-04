const express = require('express');
const { body } = require('express-validator');
const projectController = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const validateRequest = require('../middleware/validate');
const { PROJECT_STATUSES, PROJECT_PRIORITIES } = require('../models/Project');

const router = express.Router();

router.use(protect);

router.get('/', projectController.listProjects);
router.get('/:id', projectController.getProjectById);

router.post(
  '/',
  authorizeRoles('ADMIN', 'MANAGER'),
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Project name must be 2-120 characters.'),
    body('startDate').isISO8601().withMessage('Valid start date is required.'),
    body('deadline').isISO8601().withMessage('Valid deadline is required.'),
    body('status').optional().isIn(PROJECT_STATUSES).withMessage('Invalid project status.'),
    body('priority').optional().isIn(PROJECT_PRIORITIES).withMessage('Invalid priority.'),
  ],
  validateRequest,
  projectController.createProject
);

router.patch(
  '/:id',
  authorizeRoles('ADMIN', 'MANAGER'),
  [
    body('name').optional().trim().isLength({ min: 2, max: 120 }),
    body('startDate').optional().isISO8601(),
    body('deadline').optional().isISO8601(),
    body('status').optional().isIn(PROJECT_STATUSES),
    body('priority').optional().isIn(PROJECT_PRIORITIES),
  ],
  validateRequest,
  projectController.updateProject
);

router.delete('/:id', authorizeRoles('ADMIN', 'MANAGER'), projectController.deleteProject);

module.exports = router;
