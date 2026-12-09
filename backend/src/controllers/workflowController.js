const { query, getClient } = require('../config/db');
const { computeLifespan } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

const STAGE_ZONE_MAP = {
  INTAKE: 'ZONE_I',
  DECONTAMINATION: 'ZONE_I',
  INSPECTION_PACKING: 'ZONE_II',
  STERILIZATION: 'ZONE_II',
  STERILE_STORE_ISSUE: 'ZONE_III',
  DELIVERED_TO_DEPARTMENT: 'ZONE_III',
};

async function transitionStage(req, res) {
  const client = await getClient();
  try {
    const {
      code, instrument_id, to_stage, entry_method = 'SCAN',
      drawer_id = null, department_id = null, ot_id = null,
      receiver_name = null, reason = '', checklist = null,
    } = req.body;

    if (!STAGE_ZONE_MAP[to_stage]) return res.status(400).json({ error: `Invalid target stage: ${to_stage}` });
    if (!code && !instrument_id) return res.status(400).json({ error: 'Please scan or type an instrument Barcode/QR code.' });

    await client.query('BEGIN');
    const instRes = instrument_id
      ? await client.query('SELECT * FROM instruments WHERE id = $1 FOR UPDATE', [instrument_id])
      : await client.query('SELECT * FROM instruments WHERE UPPER(barcode) = UPPER($1) OR UPPER(qr_code) = UPPER($1) FOR UPDATE', [code.trim()]);

    if (!instRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: `Instrument not found for Barcode/QR "${code || instrument_id}".` });
    }

    const inst = instRes.rows[0];
    const fromZone = inst.current_zone;
    const fromStage = inst.current_stage;
    const toZone = STAGE_ZONE_MAP[to_stage];
    const verifiedInstrumentType = inst.instrument_type;

    const finalDeptId = department_id || inst.department_id;
    const finalOtId = ot_id || inst.ot_id;
    const finalDrawerId = to_stage === 'DELIVERED_TO_DEPARTMENT'
      ? null
      : (drawer_id !== null && drawer_id !== undefined ? (drawer_id || null) : inst.drawer_id);

    if (to_stage === 'DELIVERED_TO_DEPARTMENT' && !finalDeptId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Please select a destination Hospital Department for delivery.' });
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE instruments
       SET current_zone = $1, current_stage = $2, drawer_id = $3, department_id = $4, ot_id = $5,
           last_scanned_at = NOW(), last_scanned_by = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [toZone, to_stage, finalDrawerId, finalDeptId, finalOtId, req.user.id, inst.id]
    );

    const { rows: wfRows } = await client.query(
      `INSERT INTO workflow_logs
        (instrument_id, barcode_scanned, scanned_instrument_type, entry_method,
         from_zone, to_zone, from_stage, to_stage, department_id, ot_id, drawer_id,
         receiver_name, checklist_snapshot, performed_by, performed_by_login_id, reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16) RETURNING *`,
      [inst.id, inst.barcode, verifiedInstrumentType, entry_method === 'TYPE' ? 'TYPE' : 'SCAN', fromZone, toZone, fromStage, to_stage, finalDeptId, finalOtId, finalDrawerId, receiver_name || null, checklist ? JSON.stringify(checklist) : null, req.user.id, req.user.login_id, reason || `Stage transition ${fromStage} -> ${to_stage}`]
    );

    let deptLabel = '';
    if (finalDeptId) {
      const dRes = await client.query('SELECT name FROM departments WHERE id = $1', [finalDeptId]);
      if (dRes.rows.length) deptLabel = ` -> Dept: ${dRes.rows[0].name}`;
    }

    const whatText = to_stage === 'DELIVERED_TO_DEPARTMENT'
      ? `Delivered ${inst.name} [Type: ${verifiedInstrumentType}] (${inst.barcode}) from ${fromStage} to DELIVERED_TO_DEPARTMENT${deptLabel}${receiver_name ? ` (Received by: ${receiver_name})` : ''}`
      : `Moved ${inst.name} [Type: ${verifiedInstrumentType}] (${inst.barcode}) from ${fromStage} (${fromZone}) to ${to_stage} (${toZone}) via ${entry_method}`;

    await logActivity({
      actor: req.user,
      actionType: to_stage === 'DELIVERED_TO_DEPARTMENT' ? 'DELIVERY_DISPATCHED' : 'WORKFLOW_TRANSITION',
      entityType: 'instrument',
      entityId: inst.barcode,
      whatHappened: whatText,
      whyReason: reason || `Processed through ${toZone} (${to_stage}) with verified instrument type: ${verifiedInstrumentType}`,
      zone: toZone,
      metadata: { from_stage: fromStage, to_stage, scanned_instrument_type: verifiedInstrumentType, entry_method },
    }, client);

    await client.query('COMMIT');
    res.json({
      instrument: { ...updatedRows[0], ...computeLifespan(updatedRows[0].sterilization_cycles_count, updatedRows[0].max_cycles) },
      workflow_log: wfRows[0],
      verified_instrument_type: verifiedInstrumentType,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to process workflow stage transition.' });
  } finally {
    client.release();
  }
}

async function listWorkflowLogs(req, res) {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const { rows } = await query(
      `SELECT wl.*, i.name AS instrument_name, d.name AS department_name,
              dr.drawer_code, ot.ot_code, u.full_name AS performed_by_name
       FROM workflow_logs wl
       JOIN instruments i ON i.id = wl.instrument_id
       LEFT JOIN departments d ON d.id = wl.department_id
       LEFT JOIN drawers dr ON dr.id = wl.drawer_id
       LEFT JOIN operation_theaters ot ON ot.id = wl.ot_id
       LEFT JOIN users u ON u.id = wl.performed_by
       ORDER BY wl.created_at DESC
       LIMIT $1`,
      [limit]
    );
    res.json({ logs: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load workflow logs.' });
  }
}

module.exports = { transitionStage, listWorkflowLogs };
