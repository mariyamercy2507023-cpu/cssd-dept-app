const { query } = require('../config/db');
const { computeLifespan } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

async function listDrawersWithContents(req, res) {
  try {
    const { rows: drawers } = await query('SELECT * FROM drawers ORDER BY drawer_code ASC');
    const enriched = await Promise.all(drawers.map(async (dr) => {
      const [instRes, setRes] = await Promise.all([
        query(
          `SELECT i.id, i.barcode, i.name, i.instrument_type, i.category, i.current_zone, i.current_stage,
                  i.sterilization_cycles_count, i.max_cycles, d.name AS department_name
           FROM instruments i
           LEFT JOIN departments d ON d.id = i.department_id
           WHERE i.drawer_id = $1 AND i.is_active = TRUE
           ORDER BY i.name`,
          [dr.id]
        ),
        query(
          `SELECT s.id, s.set_code, s.name, s.specialty, s.status,
                  (SELECT COUNT(*)::int FROM surgical_set_items ssi WHERE ssi.surgical_set_id = s.id) AS item_count
           FROM surgical_sets s WHERE s.drawer_id = $1 ORDER BY s.name`,
          [dr.id]
        ),
      ]);
      const instruments = instRes.rows.map((i) => ({ ...i, ...computeLifespan(i.sterilization_cycles_count, i.max_cycles) }));
      return { ...dr, occupied_count: instruments.length, instruments, surgical_sets: setRes.rows };
    }));
    res.json({ drawers: enriched });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sterile storage drawers.' });
  }
}

async function assignInstrumentToDrawer(req, res) {
  try {
    const { drawerId } = req.params;
    const { instrument_id, code } = req.body;
    const dRes = await query('SELECT * FROM drawers WHERE id = $1', [drawerId]);
    if (!dRes.rows.length) return res.status(404).json({ error: 'Drawer not found.' });
    const drawer = dRes.rows[0];

    const iRes = instrument_id
      ? await query('SELECT * FROM instruments WHERE id = $1', [instrument_id])
      : await query('SELECT * FROM instruments WHERE UPPER(barcode)=UPPER($1) OR UPPER(qr_code)=UPPER($1)', [(code || '').trim()]);
    if (!iRes.rows.length) return res.status(404).json({ error: 'Instrument not found.' });
    const inst = iRes.rows[0];

    await query(`UPDATE instruments SET drawer_id=$1, current_zone='ZONE_III', current_stage='STERILE_STORE_ISSUE', updated_at=NOW() WHERE id=$2`, [drawer.id, inst.id]);
    await logActivity({
      actor: req.user,
      actionType: 'DRAWER_ASSIGNED',
      entityType: 'drawer',
      entityId: drawer.drawer_code,
      whatHappened: `Placed ${inst.name} (${inst.barcode}) into ${drawer.cabinet_name} / ${drawer.drawer_code}`,
      whyReason: 'Organized sterile inventory inside Zone III controlled storage drawer',
      zone: 'ZONE_III',
    });
    res.json({ success: true, drawer_code: drawer.drawer_code, barcode: inst.barcode });
  } catch (err) {
    res.status(500).json({ error: 'Failed to assign instrument to drawer.' });
  }
}

module.exports = { listDrawersWithContents, assignInstrumentToDrawer };
