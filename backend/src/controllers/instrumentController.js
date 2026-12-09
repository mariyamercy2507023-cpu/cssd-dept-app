const { query, getClient } = require('../config/db');
const { generateBarcodeAndQr, computeLifespan } = require('../utils/generators');
const { rankFuzzyItems } = require('../utils/fuzzy');
const { logActivity } = require('../utils/logger');

function enrichInstrument(row) {
  return { ...row, ...computeLifespan(row.sterilization_cycles_count, row.max_cycles) };
}

async function listInstruments(req, res) {
  try {
    const { zone, stage, department_id, drawer_id, q, eol_only } = req.query;
    const params = [];
    const where = ['i.is_active = TRUE'];
    if (zone) { params.push(zone); where.push(`i.current_zone = $${params.length}`); }
    if (stage) { params.push(stage); where.push(`i.current_stage = $${params.length}`); }
    if (department_id) { params.push(Number(department_id)); where.push(`i.department_id = $${params.length}`); }
    if (drawer_id) { params.push(Number(drawer_id)); where.push(`i.drawer_id = $${params.length}`); }

    const { rows } = await query(
      `SELECT i.*,
              d.name AS department_name, d.code AS department_code,
              dr.drawer_code, dr.cabinet_name,
              ot.ot_code, ot.name AS ot_name,
              u.login_id AS last_scanned_by_login
       FROM instruments i
       LEFT JOIN departments d ON d.id = i.department_id
       LEFT JOIN drawers dr ON dr.id = i.drawer_id
       LEFT JOIN operation_theaters ot ON ot.id = i.ot_id
       LEFT JOIN users u ON u.id = i.last_scanned_by
       WHERE ${where.join(' AND ')}
       ORDER BY i.updated_at DESC, i.id DESC`,
      params
    );

    let enriched = rows.map(enrichInstrument);
    if (eol_only === 'true') enriched = enriched.filter((item) => item.lifespan_status !== 'OK');
    if (q && q.trim()) {
      enriched = rankFuzzyItems(enriched, q, ['barcode', 'qr_code', 'name', 'instrument_type', 'category', 'manufacturer', 'department_name', 'drawer_code'], 0.5);
    }
    res.json({ instruments: enriched, count: enriched.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load instruments.' });
  }
}

async function lookupByCode(req, res) {
  try {
    const code = (req.params.code || '').trim();
    const { rows } = await query(
      `SELECT i.*, d.name AS department_name, dr.drawer_code, dr.cabinet_name, ot.ot_code
       FROM instruments i
       LEFT JOIN departments d ON d.id = i.department_id
       LEFT JOIN drawers dr ON dr.id = i.drawer_id
       LEFT JOIN operation_theaters ot ON ot.id = i.ot_id
       WHERE UPPER(i.barcode) = UPPER($1) OR UPPER(i.qr_code) = UPPER($1)`,
      [code]
    );
    if (!rows.length) return res.status(404).json({ error: `No instrument found matching Barcode/QR '${code}'.` });
    res.json({ instrument: enrichInstrument(rows[0]) });
  } catch (err) {
    res.status(500).json({ error: 'Instrument lookup failed.' });
  }
}

async function registerInstrument(req, res) {
  const client = await getClient();
  try {
    const {
      name, instrument_type, category = 'General Surgery', manufacturer = '', serial_number = '',
      max_cycles = 100, department_id = null, drawer_id = null, ot_id = null,
      current_zone = 'ZONE_I', current_stage = 'INTAKE', barcode: customBarcode, notes = '',
    } = req.body;
    if (!name || !instrument_type) return res.status(400).json({ error: 'Instrument name and type are required.' });

    await client.query('BEGIN');
    const generated = await generateBarcodeAndQr(client);
    const finalBarcode = customBarcode && customBarcode.trim() ? customBarcode.trim().toUpperCase() : generated.barcode;
    const finalQr = customBarcode && customBarcode.trim() ? `QR:CSSD:INST:${finalBarcode}` : generated.qrCode;

    const { rows } = await client.query(
      `INSERT INTO instruments
        (barcode, qr_code, name, instrument_type, category, manufacturer, serial_number,
         current_zone, current_stage, max_cycles, department_id, drawer_id, ot_id,
         last_scanned_at, last_scanned_by, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW(),$14,$15)
       RETURNING *`,
      [finalBarcode, finalQr, name.trim(), instrument_type.trim(), category.trim(), manufacturer.trim() || null, serial_number.trim() || null, current_zone, current_stage, Number(max_cycles) || 100, department_id || null, drawer_id || null, ot_id || null, req.user.id, notes.trim() || null]
    );

    const created = enrichInstrument(rows[0]);
    await logActivity({
      actor: req.user,
      actionType: 'INSTRUMENT_REGISTERED',
      entityType: 'instrument',
      entityId: created.barcode,
      whatHappened: `Registered new instrument "${created.name}" (${created.instrument_type}) with Barcode ${created.barcode}`,
      whyReason: `Added to CSSD Master Inventory with lifespan limit of ${created.max_cycles} cycles`,
      zone: created.current_zone,
    }, client);

    await client.query('COMMIT');
    res.status(201).json({ instrument: created });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') return res.status(409).json({ error: 'Barcode or QR code already exists.' });
    res.status(500).json({ error: 'Failed to register instrument.' });
  } finally {
    client.release();
  }
}

async function updateInstrument(req, res) {
  try {
    const { id } = req.params;
    const { name, instrument_type, category, manufacturer, max_cycles, department_id, drawer_id, ot_id, notes } = req.body;
    const currRes = await query('SELECT * FROM instruments WHERE id = $1', [id]);
    if (!currRes.rows.length) return res.status(404).json({ error: 'Instrument not found.' });
    const curr = currRes.rows[0];

    const { rows } = await query(
      `UPDATE instruments
       SET name = COALESCE($1, name),
           instrument_type = COALESCE($2, instrument_type),
           category = COALESCE($3, category),
           manufacturer = COALESCE($4, manufacturer),
           max_cycles = COALESCE($5, max_cycles),
           department_id = $6,
           drawer_id = $7,
           ot_id = $8,
           notes = COALESCE($9, notes),
           updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [name ?? null, instrument_type ?? null, category ?? null, manufacturer ?? null, max_cycles !== undefined ? Number(max_cycles) : null, department_id === undefined ? curr.department_id : (department_id || null), drawer_id === undefined ? curr.drawer_id : (drawer_id || null), ot_id === undefined ? curr.ot_id : (ot_id || null), notes ?? null, id]
    );

    const updated = enrichInstrument(rows[0]);
    await logActivity({
      actor: req.user,
      actionType: 'INSTRUMENT_UPDATED',
      entityType: 'instrument',
      entityId: updated.barcode,
      whatHappened: `Updated master details for ${updated.name} (${updated.barcode})`,
      whyReason: 'Admin/Staff updated department, drawer, or lifespan specifications',
      zone: updated.current_zone,
    });
    res.json({ instrument: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update instrument.' });
  }
}

module.exports = { listInstruments, lookupByCode, registerInstrument, updateInstrument };
