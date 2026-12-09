const express = require('express');
const router = express.Router();
const { getPublicStats, getDashboardStats } = require('../controllers/statsController');
const { authenticate } = require('../middleware/auth');

router.get('/public', getPublicStats);
router.get('/dashboard', authenticate, getDashboardStats);
module.exports = router;
