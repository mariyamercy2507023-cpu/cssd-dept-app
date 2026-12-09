const express = require('express');
const router = express.Router();
const { listInstruments, lookupByCode, registerInstrument, updateInstrument } = require('../controllers/instrumentController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/', listInstruments);
router.get('/lookup/:code', requireRole('admin', 'staff'), lookupByCode);
router.post('/', requireRole('admin', 'staff'), registerInstrument);
router.patch('/:id', requireRole('admin', 'staff'), updateInstrument);
module.exports = router;
