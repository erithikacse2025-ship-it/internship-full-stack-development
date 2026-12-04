const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/dashboard', analyticsController.getDashboard);
router.get('/overview', analyticsController.getFullAnalytics);
router.get('/activities', analyticsController.getActivities);

module.exports = router;
