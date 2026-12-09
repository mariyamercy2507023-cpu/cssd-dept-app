const express = require('express');
const router = express.Router();
const { listStaff, createStaff, updateStaff } = require('../controllers/staffController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('admin'));
router.get('/', listStaff);
router.post('/', createStaff);
router.patch('/:id', updateStaff);
module.exports = router;
