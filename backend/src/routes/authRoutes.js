const express = require('express');
const router = express.Router();
const { login, me, nextLoginIdPreview } = require('../controllers/authController');
const { authenticate, requireRole } = require('../middleware/auth');

router.post('/login', login);
router.get('/me', authenticate, me);
router.get('/next-login-id', authenticate, requireRole('admin'), nextLoginIdPreview);
module.exports = router;
