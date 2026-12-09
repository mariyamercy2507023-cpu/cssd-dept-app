const express = require('express');
const router = express.Router();
const { listSurgicalSets, createSurgicalSet, updateSetItems } = require('../controllers/surgicalSetController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/', listSurgicalSets);
router.post('/', requireRole('admin', 'staff'), createSurgicalSet);
router.patch('/:id', requireRole('admin', 'staff'), updateSetItems);
module.exports = router;
