const express = require('express');
const router = express.Router();
const { getRecentActivity, fuzzySearch, listDepartments, createDepartment, listOTs, createOT, updateOT, exportExcelAadhaarStyle } = require('../controllers/adminController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/search/fuzzy', fuzzySearch);
router.get('/departments', listDepartments);
router.post('/departments', requireRole('admin'), createDepartment);
router.get('/ots', listOTs);
router.post('/ots', requireRole('admin'), createOT);
router.patch('/ots/:id', requireRole('admin'), updateOT);
router.get('/activity', requireRole('admin', 'staff'), getRecentActivity);
router.get('/export/excel', requireRole('admin'), exportExcelAadhaarStyle);
module.exports = router;
