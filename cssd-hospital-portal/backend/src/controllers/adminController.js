const ExcelJS = require('exceljs');
const { query } = require('../config/db');
const { rankFuzzyItems } = require('../utils/fuzzy');
const { computeLifespan } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

async function getRecentActivity(req, res) {
  try {
    const { zone, action_type, limit = 100 } = req.query;
    const params = [];
    const where = [];
    if (zone) { params.push(zone); where.push(`zone = $${params.length}`); }
    if (action_type) { params.push(action_type); where.push(`action_type = $${params.length}`); }
    params.push(Math.min(Number(limit) || 100, 300));

    const { rows } = await query(
      `SELECT id, actor_login_id, actor_name, actor_role, action_type, entity_type, entity_id,
              what_happened, why_reason, zone, metadata, created_at
       FROM activity_logs
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    res.json({ activities: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load recent activity logs.' });
  }
}

async function fuzzySearch(req, res) {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ query: '', instruments: [], batches: [], surgical_sets: [], staff: [], departments: [], operation_theaters: [] });
    const isGuest = req.user.role === 'guest';

    const [instRes, batchRes, setRes, deptRes, otRes, staffRes] = await Promise.all([
      query(`SELECT i.id, i.barcode, i.name, i.instrument_type, i.category, i.current_zone, i.current_stage,
                    i.sterilization_cycles_count, i.max_cycles, d.name AS department_name, dr.drawer_code
             FROM instruments i LEFT JOIN departments d ON d.id=i.department_id LEFT JOIN drawers dr ON dr.id=i.drawer_id WHERE i.is_active=TRUE`),
      query(`SELECT id, batch_number, autoclave_machine, cycle_type, status, zone, operator_login_id FROM sterilization_batches`),
      query(`SELECT id, set_code, name, specialty, status FROM surgical_sets`),
      query(`SELECT id, code, name, floor, head_name FROM departments`),
      query(`SELECT id, ot_code, name, floor, status, lead_coordinator FROM operation_theaters`),
      isGuest ? Promise.resolve({ rows: [] }) : query(`SELECT id, login_id, full_name, email, role FROM users`),
    ]);

    res.json({
      query: q,
      instruments: rankFuzzyItems(instRes.rows, q, ['barcode', 'name', 'instrument_type', 'category', 'department_name', 'drawer_code'], 0.52).slice(0, 15),
      batches: rankFuzzyItems(batchRes.rows, q, ['batch_number', 'autoclave_machine', 'cycle_type', 'operator_login_id'], 0.52).slice(0, 10),
      surgical_sets: rankFuzzyItems(setRes.rows, q, ['set_code', 'name', 'specialty'], 0.52).slice(0, 10),
      departments: rankFuzzyItems(deptRes.rows, q, ['code', 'name', 'head_name'], 0.52).slice(0, 10),
      operation_theaters: rankFuzzyItems(otRes.rows, q, ['ot_code', 'name', 'lead_coordinator', 'status'], 0.52).slice(0, 10),
      staff: isGuest ? [] : rankFuzzyItems(staffRes.rows, q, ['login_id', 'full_name', 'email', 'role'], 0.52).slice(0, 10),
    });
  } catch (err) {
    res.status(500).json({ error: 'Fuzzy search failed.' });
  }
}

async function listDepartments(req, res) {
  try {
    const { rows } = await query(
      `SELECT d.*,
              (SELECT COUNT(*)::int FROM users u WHERE u.department_id = d.id) AS staff_count,
              (SELECT COUNT(*)::int FROM instruments i WHERE i.department_id = d.id AND i.is_active = TRUE) AS instrument_count
       FROM departments d ORDER BY d.name ASC`
    );
    res.json({ departments: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load departments.' });
  }
}

async function createDepartment(req, res) {
  try {
    const { code, name, floor = 'Floor 1', head_name = '', contact_ext = '' } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Department code and name are required.' });
    const { rows } = await query(
      `INSERT INTO departments (code, name, floor, head_name, contact_ext) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [code.trim().toUpperCase(), name.trim(), floor.trim(), head_name.trim() || null, contact_ext.trim() || null]
    );
    await logActivity({
      actor: req.user, actionType: 'DEPARTMENT_CREATED', entityType: 'department', entityId: rows[0].code,
      whatHappened: `Created Hospital Department "${rows[0].name}" (${rows[0].code}) on ${rows[0].floor}`,
      whyReason: 'Admin added new hospital department for CSSD assignment',
    });
    res.status(201).json({ department: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Department code or name already exists.' });
    res.status(500).json({ error: 'Failed to create department.' });
  }
}

async function listOTs(req, res) {
  try {
    const { rows } = await query(
      `SELECT ot.*, d.name AS department_name FROM operation_theaters ot LEFT JOIN departments d ON d.id = ot.department_id ORDER BY ot.ot_code ASC`
    );
    res.json({ operation_theaters: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Operation Theaters.' });
  }
}

async function createOT(req, res) {
  try {
    const { ot_code, name, floor = 'Floor 2', department_id = null, status = 'ACTIVE', lead_coordinator = '', hepa_last_checked = null, notes = '' } = req.body;
    if (!ot_code || !name) return res.status(400).json({ error: 'OT code and name are required.' });
    const { rows } = await query(
      `INSERT INTO operation_theaters (ot_code, name, floor, department_id, status, lead_coordinator, hepa_last_checked, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [ot_code.trim().toUpperCase(), name.trim(), floor.trim(), department_id || null, status, lead_coordinator.trim() || null, hepa_last_checked || null, notes.trim() || null]
    );
    await logActivity({
      actor: req.user, actionType: 'OT_CREATED', entityType: 'operation_theater', entityId: rows[0].ot_code,
      whatHappened: `Created Operation Theater ${rows[0].ot_code} - ${rows[0].name}`,
      whyReason: 'Admin added new Operation Theater suite',
    });
    res.status(201).json({ operation_theater: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'OT code already exists.' });
    res.status(500).json({ error: 'Failed to create Operation Theater.' });
  }
}

async function updateOT(req, res) {
  try {
    const { id } = req.params;
    const { name, floor, department_id, status, lead_coordinator, hepa_last_checked, notes } = req.body;
    const currRes = await query('SELECT * FROM operation_theaters WHERE id = $1', [id]);
    if (!currRes.rows.length) return res.status(404).json({ error: 'Operation Theater not found.' });
    const curr = currRes.rows[0];

    const { rows } = await query(
      `UPDATE operation_theaters
       SET name = COALESCE($1, name), floor = COALESCE($2, floor), department_id = $3,
           status = COALESCE($4, status), lead_coordinator = COALESCE($5, lead_coordinator),
           hepa_last_checked = COALESCE($6, hepa_last_checked), notes = COALESCE($7, notes), updated_at = NOW()
       WHERE id = $8 RETURNING *`,
      [name ?? null, floor ?? null, department_id === undefined ? curr.department_id : (department_id || null), status ?? null, lead_coordinator ?? null, hepa_last_checked ?? null, notes ?? null, id]
    );

    await logActivity({
      actor: req.user, actionType: 'OT_UPDATED', entityType: 'operation_theater', entityId: rows[0].ot_code,
      whatHappened: `Edited Operation Theater ${rows[0].ot_code} (${rows[0].name}) -> Status: ${rows[0].status}`,
      whyReason: 'Admin updated OT operational details, coordinator, or HEPA inspection record',
    });
    res.json({ operation_theater: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update Operation Theater details.' });
  }
}

async function exportExcelAadhaarStyle(req, res) {
  try {
    const [instRes, batchRes, staffRes, actRes] = await Promise.all([
      query(`SELECT i.barcode, i.qr_code, i.name, i.instrument_type, i.category, i.manufacturer,
                    i.current_zone, i.current_stage, i.sterilization_cycles_count, i.max_cycles,
                    d.name AS department_name, dr.drawer_code, ot.ot_code, i.updated_at
             FROM instruments i LEFT JOIN departments d ON d.id=i.department_id
             LEFT JOIN drawers dr ON dr.id=i.drawer_id LEFT JOIN operation_theaters ot ON ot.id=i.ot_id
             WHERE i.is_active=TRUE ORDER BY i.barcode ASC`),
      query(`SELECT b.batch_number, b.autoclave_machine, b.cycle_type, b.temperature_c, b.pressure_bar,
                    b.duration_minutes, b.zone, b.status, b.operator_login_id, b.checklist_completed,
                    COUNT(bi.id)::int AS item_count, b.completed_at
             FROM sterilization_batches b LEFT JOIN batch_items bi ON bi.batch_id=b.id
             GROUP BY b.id ORDER BY b.created_at DESC`),
      query(`SELECT u.login_id, u.full_name, u.email, u.role, d.name AS department_name, u.phone, u.is_active
             FROM users u LEFT JOIN departments d ON d.id=u.department_id ORDER BY u.login_id ASC`),
      query(`SELECT created_at, actor_login_id, actor_name, action_type, zone, what_happened, why_reason
             FROM activity_logs ORDER BY created_at DESC LIMIT 200`),
    ]);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'CSSD Hospital Portal';
    wb.created = new Date();

    const borderThin = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };

    function applyBanner(ws, title, subtitle, colCount) {
      ws.mergeCells(1, 1, 1, colCount);
      const r1 = ws.getCell(1, 1);
      r1.value = 'CENTRAL STERILE SUPPLY DEPARTMENT (CSSD) — UNIQUE INSTRUMENT & COMPLIANCE REGISTRY';
      r1.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
      r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF091E3E' } };
      r1.alignment = { horizontal: 'center', vertical: 'middle' };
      ws.getRow(1).height = 28;

      ws.mergeCells(2, 1, 2, colCount);
      const r2 = ws.getCell(2, 1);
      r2.value = `${title}  |  ${subtitle}  |  Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC  |  By: ${req.user.login_id}`;
      r2.font = { name: 'Arial', size: 9.5, italic: true, color: { argb: 'FF1E293B' } };
      r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
      r2.alignment = { horizontal: 'center', vertical: 'middle' };
      ws.getRow(2).height = 20;

      ws.mergeCells(3, 1, 3, colCount);
      const r3 = ws.getCell(3, 1);
      r3.value = 'VERIFIED BARCODE/QR TRACEABILITY RECORD — ZERO-RFID STANDARDIZED HOSPITAL EXPORT';
      r3.font = { name: 'Arial', size: 8.5, bold: true, color: { argb: 'FF065F46' } };
      r3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
      r3.alignment = { horizontal: 'center', vertical: 'middle' };
      ws.getRow(3).height = 18;
    }

    function styleTableHeader(ws, rowIndex) {
      const row = ws.getRow(rowIndex);
      row.height = 24;
      row.eachCell((cell) => {
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF06A3DA' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = borderThin;
      });
    }

    const ws1 = wb.addWorksheet('CSSD Master Registry', { views: [{ state: 'frozen', ySplit: 5 }] });
    const h1 = ['Unique Barcode ID', 'QR Identifier', 'Instrument Name', 'Type', 'Category', 'Current Zone', 'Current Stage', 'Cycles Used', 'Max Cycles', 'Lifespan Status', 'Storage Drawer', 'Assigned Department', 'OT Code', 'Last Updated'];
    applyBanner(ws1, 'MASTER INSTRUMENT REGISTRY', `Total Instruments: ${instRes.rows.length}`, h1.length);
    ws1.getRow(5).values = h1;
    styleTableHeader(ws1, 5);
    instRes.rows.forEach((row, idx) => {
      const life = computeLifespan(row.sterilization_cycles_count, row.max_cycles);
      const r = ws1.addRow([
        row.barcode, row.qr_code, row.name, row.instrument_type, row.category,
        row.current_zone, row.current_stage, row.sterilization_cycles_count, row.max_cycles,
        `${life.lifespan_status} (${life.lifespan_pct}%)`,
        row.drawer_code || '—', row.department_name || 'Unassigned', row.ot_code || '—',
        row.updated_at ? new Date(row.updated_at).toISOString().slice(0, 16).replace('T', ' ') : '—',
      ]);
      r.eachCell((cell, colNum) => {
        cell.font = { name: 'Arial', size: 9.5, bold: colNum === 1 };
        cell.border = borderThin;
        cell.alignment = { vertical: 'middle', horizontal: [8, 9, 10, 11].includes(colNum) ? 'center' : 'left' };
        if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        if (colNum === 10 && life.lifespan_status === 'RETIRED_EOL') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
          cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF991B1B' } };
        } else if (colNum === 10 && life.lifespan_status === 'NEARING_EOL') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
          cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF92400E' } };
        }
      });
    });
    ws1.columns = [18, 22, 28, 16, 18, 13, 24, 12, 12, 20, 14, 24, 12, 18].map((w) => ({ width: w }));

    const ws2 = wb.addWorksheet('Sterilization Batches', { views: [{ state: 'frozen', ySplit: 5 }] });
    const h2 = ['Batch Number', 'Autoclave Machine', 'Cycle Type', 'Temp (C)', 'Pressure (Bar)', 'Duration (Min)', 'Zone', 'Status', 'Operator Login ID', 'Checklist Passed', 'Item Count', 'Completed At'];
    applyBanner(ws2, 'STERILIZATION BATCH LOG', `Total Batches: ${batchRes.rows.length}`, h2.length);
    ws2.getRow(5).values = h2;
    styleTableHeader(ws2, 5);
    batchRes.rows.forEach((b, idx) => {
      const r = ws2.addRow([b.batch_number, b.autoclave_machine, b.cycle_type, Number(b.temperature_c), Number(b.pressure_bar), b.duration_minutes, b.zone, b.status, b.operator_login_id || '—', b.checklist_completed ? 'YES' : 'NO', b.item_count, b.completed_at ? new Date(b.completed_at).toISOString().slice(0, 16).replace('T', ' ') : 'Pending']);
      r.eachCell((cell) => { cell.font = { name: 'Arial', size: 9.5 }; cell.border = borderThin; if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }; });
    });
    ws2.columns = [20, 18, 22, 10, 14, 14, 12, 14, 18, 16, 12, 18].map((w) => ({ width: w }));

    const ws3 = wb.addWorksheet('Staff & Roles', { views: [{ state: 'frozen', ySplit: 5 }] });
    const h3 = ['Login ID', 'Full Name', 'Email', 'Role', 'Assigned Department', 'Phone', 'Active'];
    applyBanner(ws3, 'CSSD STAFF & RBAC DIRECTORY', `Total Accounts: ${staffRes.rows.length}`, h3.length);
    ws3.getRow(5).values = h3;
    styleTableHeader(ws3, 5);
    staffRes.rows.forEach((s, idx) => {
      const r = ws3.addRow([s.login_id, s.full_name, s.email, s.role.toUpperCase(), s.department_name || 'Unassigned', s.phone || '—', s.is_active ? 'ACTIVE' : 'INACTIVE']);
      r.eachCell((cell) => { cell.font = { name: 'Arial', size: 9.5 }; cell.border = borderThin; if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }; });
    });
    ws3.columns = [18, 26, 28, 12, 26, 18, 12].map((w) => ({ width: w }));

    const ws4 = wb.addWorksheet('Audit Activity Log', { views: [{ state: 'frozen', ySplit: 5 }] });
    const h4 = ['When (UTC)', 'Actor Login ID', 'Actor Name', 'Action', 'Zone', 'What Happened', 'Why (Reason)'];
    applyBanner(ws4, 'RECENT ACTIVITY AUDIT TRAIL (WHAT / WHEN / WHY)', `Entries: ${actRes.rows.length}`, h4.length);
    ws4.getRow(5).values = h4;
    styleTableHeader(ws4, 5);
    actRes.rows.forEach((a, idx) => {
      const r = ws4.addRow([new Date(a.created_at).toISOString().slice(0, 19).replace('T', ' '), a.actor_login_id, a.actor_name, a.action_type, a.zone || '—', a.what_happened, a.why_reason]);
      r.eachCell((cell) => { cell.font = { name: 'Arial', size: 9.5 }; cell.border = borderThin; cell.alignment = { wrapText: true, vertical: 'top' }; if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }; });
    });
    ws4.columns = [20, 18, 22, 22, 12, 48, 42].map((w) => ({ width: w }));

    await logActivity({
      actor: req.user, actionType: 'EXCEL_EXPORTED', entityType: 'report', entityId: 'CSSD_MASTER_EXPORT',
      whatHappened: `Admin ${req.user.full_name} downloaded standardized CSSD Master Registry Excel report`,
      whyReason: 'Compliance audit & administrative reporting export',
    });

    const filename = `CSSD_Master_Registry_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Excel export error:', err);
    res.status(500).json({ error: 'Failed to generate Excel report.' });
  }
}

module.exports = { getRecentActivity, fuzzySearch, listDepartments, createDepartment, listOTs, createOT, updateOT, exportExcelAadhaarStyle };
