const express = require('express');
const { body } = require('express-validator');
const taskController = require('../controllers/taskController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const validateRequest = require('../middleware/validate');
const { TASK_PRIORITIES, TASK_STATUSES } = require('../models/Task');

const router = express.Router();

router.use(protect);

router.get('/', taskController.listTasks);
router.get('/:id', taskController.getTaskById);

router.post(
  '/',
  authorizeRoles('ADMIN', 'MANAGER'),
  [
    body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Task title must be 2-160 characters.'),
    body('project').isMongoId().withMessage('Valid project ID is required.'),
    body('dueDate').isISO8601().withMessage('Valid due date is required.'),
    body('priority').optional().isIn(TASK_PRIORITIES).withMessage('Invalid priority.'),
    body('status').optional().isIn(TASK_STATUSES).withMessage('Invalid status.'),
  ],
  validateRequest,
  taskController.createTask
);

router.patch(
  '/:id',
  [
    body('title').optional().trim().isLength({ min: 2, max: 160 }),
    body('dueDate').optional().isISO8601(),
    body('priority').optional().isIn(TASK_PRIORITIES),
    body('status').optional().isIn(TASK_STATUSES),
  ],
  validateRequest,
  taskController.updateTask
);

router.patch(
  '/:id/status',
  [
    body('status').isIn(TASK_STATUSES).withMessage('Valid status is required.'),
    body('order').optional().isNumeric(),
  ],
  validateRequest,
  taskController.updateTaskStatus
);

router.delete('/:id', authorizeRoles('ADMIN', 'MANAGER'), taskController.deleteTask);

router.post(
  '/:id/comments',
  [
    body('content')
      .trim()
      .isLength({ min: 1, max: 2000 })
      .withMessage('Comment cannot be empty or exceed 2000 characters.'),
  ],
  validateRequest,
  taskController.addComment
);

module.exports = router;
