const bcrypt = require('bcryptjs');
const { query, getClient } = require('../config/db');
const { generateLoginId, generateDefaultPassword } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

async function listStaff(req, res) {
  try {
    const { rows } = await query(
      `SELECT u.id, u.login_id, u.full_name, u.email, u.role, u.department_id, u.phone,
              u.is_active, u.must_change_password, u.created_at,
              d.name AS department_name, d.code AS department_code
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       ORDER BY u.created_at DESC`
    );
    res.json({ staff: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve staff directory.' });
  }
}

async function createStaff(req, res) {
  const client = await getClient();
  try {
    const { full_name, email, role = 'staff', department_id = null, phone = '', custom_password = '' } = req.body;
    if (!full_name || !email) return res.status(400).json({ error: 'Full name and email are required.' });
    if (!['admin', 'staff', 'guest'].includes(role)) return res.status(400).json({ error: 'Invalid role.' });

    await client.query('BEGIN');
    const loginId = await generateLoginId(role, client);
    const defaultPassword = custom_password.trim() || generateDefaultPassword(role);
    const hash = await bcrypt.hash(defaultPassword, 10);

    const { rows } = await client.query(
      `INSERT INTO users (login_id, full_name, email, password_hash, role, department_id, phone, must_change_password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)
       RETURNING id, login_id, full_name, email, role, department_id, phone, is_active, created_at`,
      [loginId, full_name.trim(), email.trim().toLowerCase(), hash, role, department_id || null, phone.trim() || null]
    );

    const created = rows[0];
    await logActivity({
      actor: req.user,
      actionType: 'STAFF_CREATED',
      entityType: 'user',
      entityId: created.login_id,
      whatHappened: `Added ${created.full_name} (${created.login_id}) with role ${created.role.toUpperCase()}`,
      whyReason: 'Admin onboarded staff via Drag-and-Drop Staff Management with auto-generated credentials',
      metadata: { department_id: created.department_id, role: created.role },
    }, client);

    await client.query('COMMIT');
    res.status(201).json({
      staff: created,
      generated_credentials: { login_id: created.login_id, default_password: defaultPassword },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') return res.status(409).json({ error: 'Email or Login ID already exists.' });
    res.status(500).json({ error: 'Failed to create staff member.' });
  } finally {
    client.release();
  }
}

async function updateStaff(req, res) {
  try {
    const { id } = req.params;
    const { full_name, role, department_id, phone, is_active, reset_password } = req.body;
    const existing = await query('SELECT * FROM users WHERE id = $1', [id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Staff member not found.' });
    const curr = existing.rows[0];

    let newPasswordPlain = null;
    let passwordHash = curr.password_hash;
    let mustChange = curr.must_change_password;
    if (reset_password) {
      newPasswordPlain = generateDefaultPassword(role || curr.role);
      passwordHash = await bcrypt.hash(newPasswordPlain, 10);
      mustChange = true;
    }

    const { rows } = await query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           role = COALESCE($2, role),
           department_id = $3,
           phone = COALESCE($4, phone),
           is_active = COALESCE($5, is_active),
           password_hash = $6,
           must_change_password = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING id, login_id, full_name, email, role, department_id, phone, is_active, updated_at`,
      [full_name ?? null, role ?? null, department_id === undefined ? curr.department_id : (department_id || null), phone ?? null, typeof is_active === 'boolean' ? is_active : null, passwordHash, mustChange, id]
    );

    const updated = rows[0];
    await logActivity({
      actor: req.user,
      actionType: 'STAFF_UPDATED',
      entityType: 'user',
      entityId: updated.login_id,
      whatHappened: `Updated staff profile for ${updated.full_name} (${updated.login_id}) - Role: ${updated.role}, Dept ID: ${updated.department_id || 'Unassigned'}`,
      whyReason: reset_password ? 'Admin updated staff assignment and reset default password' : 'Admin modified staff department assignment or status',
    });

    res.json({ staff: updated, ...(newPasswordPlain ? { reset_default_password: newPasswordPlain } : {}) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update staff member.' });
  }
}

module.exports = { listStaff, createStaff, updateStaff };
