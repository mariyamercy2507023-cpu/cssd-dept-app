const { query, getClient } = require('../config/db');
const { generateSetCode } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

async function listSurgicalSets(req, res) {
  try {
    const { rows } = await query(
      `SELECT s.*, d.name AS department_name, dr.drawer_code, dr.cabinet_name, u.login_id AS created_by_login
       FROM surgical_sets s
       LEFT JOIN departments d ON d.id = s.department_id
       LEFT JOIN drawers dr ON dr.id = s.drawer_id
       LEFT JOIN users u ON u.id = s.created_by
       ORDER BY s.created_at DESC`
    );

    const enriched = await Promise.all(rows.map(async (s) => {
      const itemsRes = await query(
        `SELECT i.id, i.barcode, i.name, i.instrument_type, i.current_zone, i.current_stage,
                i.sterilization_cycles_count, i.max_cycles
         FROM surgical_set_items ssi
         JOIN instruments i ON i.id = ssi.instrument_id
         WHERE ssi.surgical_set_id = $1 ORDER BY i.name`,
        [s.id]
      );
      return { ...s, item_count: itemsRes.rows.length, instruments: itemsRes.rows };
    }));
    res.json({ surgical_sets: enriched });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load surgical sets.' });
  }
}

async function createSurgicalSet(req, res) {
  const client = await getClient();
  try {
    const { name, specialty = 'General Surgery', department_id = null, drawer_id = null, instrument_ids = [] } = req.body;
    if (!name) return res.status(400).json({ error: 'Surgical set name is required.' });

    await client.query('BEGIN');
    const setCode = await generateSetCode(client);
    const { rows } = await client.query(
      `INSERT INTO surgical_sets (set_code, name, specialty, department_id, drawer_id, current_zone, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'ASSEMBLED',$7) RETURNING *`,
      [setCode, name.trim(), specialty.trim(), department_id || null, drawer_id || null, drawer_id ? 'ZONE_III' : 'ZONE_II', req.user.id]
    );
    const created = rows[0];

    for (const instId of instrument_ids) {
      await client.query(`INSERT INTO surgical_set_items (surgical_set_id, instrument_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [created.id, instId]);
      if (drawer_id) await client.query(`UPDATE instruments SET drawer_id=$1 WHERE id=$2`, [drawer_id, instId]);
    }

    await logActivity({
      actor: req.user,
      actionType: 'SURGICAL_SET_CREATED',
      entityType: 'surgical_set',
      entityId: created.set_code,
      whatHappened: `Bundled Surgical Set "${created.name}" (${created.set_code}) with ${instrument_ids.length} instruments`,
      whyReason: `Assembled standardized ${specialty} procedure tray`,
      zone: created.current_zone,
    }, client);

    await client.query('COMMIT');
    res.status(201).json({ surgical_set: created });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to create surgical set.' });
  } finally {
    client.release();
  }
}

async function updateSetItems(req, res) {
  const client = await getClient();
  try {
    const { id } = req.params;
    const { instrument_ids, drawer_id, status, department_id } = req.body;
    await client.query('BEGIN');
    const sRes = await client.query('SELECT * FROM surgical_sets WHERE id=$1 FOR UPDATE', [id]);
    if (!sRes.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Surgical set not found.' }); }

    await client.query(
      `UPDATE surgical_sets SET drawer_id=COALESCE($1,drawer_id), status=COALESCE($2,status), department_id=COALESCE($3,department_id), updated_at=NOW() WHERE id=$4`,
      [drawer_id ?? null, status ?? null, department_id ?? null, id]
    );
    if (Array.isArray(instrument_ids)) {
      await client.query('DELETE FROM surgical_set_items WHERE surgical_set_id=$1', [id]);
      for (const instId of instrument_ids) {
        await client.query('INSERT INTO surgical_set_items (surgical_set_id, instrument_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, instId]);
      }
    }
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to update surgical set.' });
  } finally {
    client.release();
  }
}

module.exports = { listSurgicalSets, createSurgicalSet, updateSetItems };
