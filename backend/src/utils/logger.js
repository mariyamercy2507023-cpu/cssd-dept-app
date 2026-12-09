const { query } = require('../config/db');

async function logActivity({
  actor = null,
  actionType,
  entityType,
  entityId = null,
  whatHappened,
  whyReason,
  zone = null,
  metadata = {},
}, client = null) {
  const executor = client || { query };
  await executor.query(
    `INSERT INTO activity_logs
      (actor_id, actor_login_id, actor_name, actor_role, action_type, entity_type, entity_id, what_happened, why_reason, zone, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
    [
      actor?.id || null,
      actor?.login_id || 'SYSTEM',
      actor?.full_name || 'System',
      actor?.role || 'admin',
      actionType,
      entityType,
      entityId ? String(entityId) : null,
      whatHappened,
      whyReason || 'Standard CSSD operational workflow',
      zone,
      JSON.stringify(metadata || {}),
    ]
  );
}

module.exports = { logActivity };
