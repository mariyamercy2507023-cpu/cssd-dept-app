const express = require('express');
const router = express.Router();
const { listBatches, createBatch, addItemToBatch, removeItemFromBatch, updateBatchChecklist, completeBatch } = require('../controllers/batchController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);
router.get('/', listBatches);
router.post('/', requireRole('admin', 'staff'), createBatch);
router.post('/:id/items', requireRole('admin', 'staff'), addItemToBatch);
router.delete('/:id/items/:instrumentId', requireRole('admin', 'staff'), removeItemFromBatch);
router.patch('/:id/checklist', requireRole('admin', 'staff'), updateBatchChecklist);
router.post('/:id/complete', requireRole('admin', 'staff'), completeBatch);
module.exports = router;
