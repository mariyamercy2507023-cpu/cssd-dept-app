const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { logActivity } = require('../utils/logger');
const { previewNextLoginId } = require('../utils/generators');

function signToken(user) {
  return jwt.sign(
    { id: user.id, login_id: user.login_id, role: user.role },
    process.env.JWT_SECRET || 'cssd_dev_secret_change_me',
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );
}

async function login(req, res) {
  try {
    const { identifier, login_id, email, password } = req.body;
    const lookup = (identifier || login_id || email || '').trim();
    if (!lookup || !password) {
      return res.status(400).json({ error: 'Login ID (or email) and password are required.' });
    }

    const { rows } = await query(
      `SELECT u.*, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE UPPER(u.login_id) = UPPER($1) OR LOWER(u.email) = LOWER($1)`,
      [lookup]
    );

    if (!rows.length) return res.status(401).json({ error: 'Invalid Login ID or password.' });
    const user = rows[0];
    if (!user.is_active) return res.status(403).json({ error: 'Your account has been deactivated by CSSD Admin.' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid Login ID or password.' });

    const token = signToken(user);
    await logActivity({
      actor: user,
      actionType: 'USER_LOGIN',
      entityType: 'user',
      entityId: user.login_id,
      whatHappened: `${user.full_name} (${user.login_id}) logged into CSSD Portal as ${user.role.toUpperCase()}`,
      whyReason: 'User authenticated via portal login form',
    });

    res.json({
      token,
      user: {
        id: user.id,
        login_id: user.login_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        department_id: user.department_id,
        department_name: user.department_name,
        must_change_password: user.must_change_password,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Authentication service error.' });
  }
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function nextLoginIdPreview(req, res) {
  try {
    const role = ['admin', 'staff', 'guest'].includes(req.query.role) ? req.query.role : 'staff';
    const next_login_id = await previewNextLoginId(role);
    res.json({ role, next_login_id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to preview next Login ID.' });
  }
}

module.exports = { login, me, nextLoginIdPreview };
