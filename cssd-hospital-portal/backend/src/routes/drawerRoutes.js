const express = require('express');
const router = express.Router();
const { listDrawersWithContents, assignInstrumentToDrawer } = require('../controllers/drawerController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/', listDrawersWithContents);
router.post('/:drawerId/assign', requireRole('admin', 'staff'), assignInstrumentToDrawer);
module.exports = router;
