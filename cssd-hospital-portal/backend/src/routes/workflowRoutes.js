const express = require('express');
const router = express.Router();
const { transitionStage, listWorkflowLogs } = require('../controllers/workflowController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/logs', requireRole('admin', 'staff'), listWorkflowLogs);
router.post('/transition', requireRole('admin', 'staff'), transitionStage);
module.exports = router;
