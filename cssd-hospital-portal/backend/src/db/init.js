const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

async function initDatabase() {
  const client = await pool.connect();
  try {
    console.log('Initializing CSSD Hospital Portal PostgreSQL database...');
    const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
    const seedPath = path.resolve(__dirname, '../../../database/seed.sql');

    await client.query(fs.readFileSync(schemaPath, 'utf8'));
    await client.query(fs.readFileSync(seedPath, 'utf8'));

    const defaultUsers = [
      { login_id: 'CSSD-ADM-1001', full_name: 'Dr. Meenakshi Rao', email: 'admin@cssdhospital.org', password: 'Admin@123', role: 'admin', dept_code: 'DEPT-CSSD', phone: '+91-98400-10001' },
      { login_id: 'CSSD-STF-2001', full_name: 'Karthik Sundaram', email: 'staff@cssdhospital.org', password: 'Staff@123', role: 'staff', dept_code: 'DEPT-CSSD', phone: '+91-98400-20001' },
      { login_id: 'CSSD-STF-2002', full_name: 'Nivetha Balasubramanian', email: 'nivetha.cssd@cssdhospital.org', password: 'Staff@123', role: 'staff', dept_code: 'DEPT-SURG', phone: '+91-98400-20002' },
      { login_id: 'CSSD-GST-3001', full_name: 'Hospital Observer (Guest)', email: 'guest@cssdhospital.org', password: 'Guest@123', role: 'guest', dept_code: 'DEPT-ICU', phone: '+91-98400-30001' },
    ];

    for (const u of defaultUsers) {
      const existing = await client.query('SELECT id FROM users WHERE login_id = $1 OR email = $2', [u.login_id, u.email]);
      if (!existing.rows.length) {
        const hash = await bcrypt.hash(u.password, 10);
        await client.query(
          `INSERT INTO users (login_id, full_name, email, password_hash, role, department_id, phone)
           VALUES ($1, $2, $3, $4, $5, (SELECT id FROM departments WHERE code = $6), $7)`,
          [u.login_id, u.full_name, u.email, hash, u.role, u.dept_code, u.phone]
        );
      }
    }

    await client.query(`SELECT setval('seq_login_admin', GREATEST(1001, (SELECT COALESCE(MAX(CAST(SPLIT_PART(login_id, '-', 3) AS INT)), 1001) FROM users WHERE role='admin')), true)`);
    await client.query(`SELECT setval('seq_login_staff', GREATEST(2002, (SELECT COALESCE(MAX(CAST(SPLIT_PART(login_id, '-', 3) AS INT)), 2002) FROM users WHERE role='staff')), true)`);
    await client.query(`SELECT setval('seq_login_guest', GREATEST(3001, (SELECT COALESCE(MAX(CAST(SPLIT_PART(login_id, '-', 3) AS INT)), 3001) FROM users WHERE role='guest')), true)`);

    const { rows: instCountRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM instruments');
    if (instCountRows[0].cnt === 0) {
      const instruments = [
        ['BC-CSSD-10001', 'QR:CSSD:INST:10001', 'Kelly Hemostatic Forceps', 'Forceps', 'General Surgery', 'Aesculap', 'SN-KHF-01', 'ZONE_I', 'INTAKE', 42, 120, null, 'DEPT-SURG', 'OT-01'],
        ['BC-CSSD-10002', 'QR:CSSD:INST:10002', 'Metzenbaum Dissecting Scissors', 'Scissors', 'General Surgery', 'Storz', 'SN-MDS-02', 'ZONE_I', 'DECONTAMINATION', 88, 100, null, 'DEPT-SURG', 'OT-01'],
        ['BC-CSSD-10003', 'QR:CSSD:INST:10003', 'Bard-Parker Scalpel Handle #4', 'Scalpel', 'General Surgery', 'Swann-Morton', 'SN-BPS-03', 'ZONE_II', 'INSPECTION_PACKING', 64, 150, null, 'DEPT-SURG', 'OT-01'],
        ['BC-CSSD-10004', 'QR:CSSD:INST:10004', 'Mayo-Hegar Needle Holder', 'Needle Holder', 'General Surgery', 'Aesculap', 'SN-MHN-04', 'ZONE_II', 'STERILIZATION', 95, 100, null, 'DEPT-SURG', 'OT-01'],
        ['BC-CSSD-10005', 'QR:CSSD:INST:10005', 'DeBakey Atraumatic Forceps', 'Forceps', 'Cardiothoracic', 'Scanlan', 'SN-DAF-05', 'ZONE_III', 'STERILE_STORE_ISSUE', 29, 120, 'DRW-B2', 'DEPT-CARD', 'OT-03'],
        ['BC-CSSD-10006', 'QR:CSSD:INST:10006', 'Orthopedic Bone Saw Blade', 'Orthopedic Saw', 'Orthopedics', 'Stryker', 'SN-OBS-06', 'ZONE_III', 'STERILE_STORE_ISSUE', 48, 50, 'DRW-B1', 'DEPT-ORTH', 'OT-02'],
        ['BC-CSSD-10007', 'QR:CSSD:INST:10007', 'Langenbeck Surgical Retractor', 'Retractor', 'Orthopedics', 'Synthes', 'SN-LSR-07', 'ZONE_III', 'DELIVERED_TO_DEPARTMENT', 18, 200, 'DRW-B1', 'DEPT-ORTH', 'OT-02'],
        ['BC-CSSD-10008', 'QR:CSSD:INST:10008', 'Laparoscopic Maryland Grasper', 'Laparoscopic', 'General Surgery', 'Karl Storz', 'SN-LMG-08', 'ZONE_III', 'STERILE_STORE_ISSUE', 72, 80, 'DRW-C2', 'DEPT-OBGY', 'OT-04'],
        ['BC-CSSD-10009', 'QR:CSSD:INST:10009', 'Allis Tissue Forceps 6-inch', 'Forceps', 'General Surgery', 'Aesculap', 'SN-ATF-09', 'ZONE_III', 'STERILE_STORE_ISSUE', 31, 120, 'DRW-A1', 'DEPT-SURG', 'OT-01'],
        ['BC-CSSD-10010', 'QR:CSSD:INST:10010', 'Castaldo Microsurgical Scissors', 'Scissors', 'Cardiothoracic', 'Scanlan', 'SN-CMS-10', 'ZONE_III', 'STERILE_STORE_ISSUE', 100, 100, 'DRW-A2', 'DEPT-CARD', 'OT-03'],
      ];

      for (const inst of instruments) {
        await client.query(
          `INSERT INTO instruments
            (barcode, qr_code, name, instrument_type, category, manufacturer, serial_number,
             current_zone, current_stage, sterilization_cycles_count, max_cycles,
             drawer_id, department_id, ot_id, last_scanned_at)
           VALUES (
             $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
             (SELECT id FROM drawers WHERE drawer_code = $12),
             (SELECT id FROM departments WHERE code = $13),
             (SELECT id FROM operation_theaters WHERE ot_code = $14),
             NOW() - INTERVAL '2 hours'
           )`,
          inst
        );
      }
      await client.query(`SELECT setval('seq_instrument_barcode', 10010, true)`);

      const adminId = (await client.query(`SELECT id FROM users WHERE login_id='CSSD-ADM-1001'`)).rows[0]?.id || null;
      const staffRow = (await client.query(`SELECT id, login_id FROM users WHERE login_id='CSSD-STF-2001'`)).rows[0];
      const staffId = staffRow?.id || null;
      const staffLogin = staffRow?.login_id || 'CSSD-STF-2001';

      const set1 = await client.query(
        `INSERT INTO surgical_sets (set_code, name, specialty, department_id, drawer_id, current_zone, status, created_by)
         VALUES ('SET-CSSD-5001', 'General Laparotomy Standard Set', 'General Surgery',
           (SELECT id FROM departments WHERE code='DEPT-SURG'),
           (SELECT id FROM drawers WHERE drawer_code='DRW-C1'), 'ZONE_III', 'STERILE_READY', $1)
         RETURNING id`, [adminId]
      );
      const set2 = await client.query(
        `INSERT INTO surgical_sets (set_code, name, specialty, department_id, drawer_id, current_zone, status, created_by)
         VALUES ('SET-CSSD-5002', 'Orthopedic Trauma Core Tray', 'Orthopedics',
           (SELECT id FROM departments WHERE code='DEPT-ORTH'),
           (SELECT id FROM drawers WHERE drawer_code='DRW-B1'), 'ZONE_III', 'STERILE_READY', $1)
         RETURNING id`, [adminId]
      );
      await client.query(`SELECT setval('seq_surgical_set', 5002, true)`);

      await client.query(`INSERT INTO surgical_set_items (surgical_set_id, instrument_id) SELECT $1, id FROM instruments WHERE barcode IN ('BC-CSSD-10003','BC-CSSD-10009') ON CONFLICT DO NOTHING`, [set1.rows[0].id]);
      await client.query(`INSERT INTO surgical_set_items (surgical_set_id, instrument_id) SELECT $1, id FROM instruments WHERE barcode IN ('BC-CSSD-10006','BC-CSSD-10007') ON CONFLICT DO NOTHING`, [set2.rows[0].id]);

      const b1 = await client.query(
        `INSERT INTO sterilization_batches
          (batch_number, autoclave_machine, cycle_type, temperature_c, pressure_bar, duration_minutes,
           zone, status, operator_id, operator_login_id, checklist, checklist_completed, started_at, completed_at)
         VALUES ('BATCH-2026-1001','Autoclave-A1','Steam 134C / 18 min',134.0,2.1,18,'ZONE_III','COMPLETED',$1,$2,
           '{"bowie_dick_passed":true,"chemical_indicator_verified":true,"biological_indicator_loaded":true,"pouch_seal_integrity":true,"load_dryness_verified":true}'::jsonb,
           TRUE, NOW() - INTERVAL '4 hours', NOW() - INTERVAL '3 hours') RETURNING id`,
        [staffId, staffLogin]
      );
      const b2 = await client.query(
        `INSERT INTO sterilization_batches
          (batch_number, autoclave_machine, cycle_type, temperature_c, pressure_bar, duration_minutes,
           zone, status, operator_id, operator_login_id, checklist, checklist_completed, started_at)
         VALUES ('BATCH-2026-1002','Autoclave-A2','Steam 134C / 18 min',134.0,2.1,18,'ZONE_II','PREPARING',$1,$2,
           '{"bowie_dick_passed":true,"chemical_indicator_verified":true,"biological_indicator_loaded":false,"pouch_seal_integrity":false,"load_dryness_verified":false}'::jsonb,
           FALSE, NOW() - INTERVAL '30 minutes') RETURNING id`,
        [staffId, staffLogin]
      );
      await client.query(`SELECT setval('seq_batch_number', 1002, true)`);

      await client.query(`INSERT INTO batch_items (batch_id, instrument_id, scanned_instrument_type, added_by) SELECT $1, id, instrument_type, $2 FROM instruments WHERE barcode IN ('BC-CSSD-10005','BC-CSSD-10006','BC-CSSD-10009')`, [b1.rows[0].id, staffId]);
      await client.query(`INSERT INTO batch_items (batch_id, instrument_id, scanned_instrument_type, added_by) SELECT $1, id, instrument_type, $2 FROM instruments WHERE barcode IN ('BC-CSSD-10003','BC-CSSD-10004')`, [b2.rows[0].id, staffId]);

      await client.query(
        `INSERT INTO activity_logs
          (actor_id, actor_login_id, actor_name, actor_role, action_type, entity_type, entity_id, what_happened, why_reason, zone)
         VALUES
          ($1,'CSSD-STF-2001','Karthik Sundaram','staff','WORKFLOW_TRANSITION','instrument','BC-CSSD-10002',
           'Moved Metzenbaum Dissecting Scissors [Type: Scissors] from INTAKE to DECONTAMINATION',
           'Post-surgery soiled intake verified via barcode scan for Zone I enzymatic wash','ZONE_I'),
          ($1,'CSSD-STF-2001','Karthik Sundaram','staff','BATCH_COMPLETED','batch','BATCH-2026-1001',
           'Completed Steam 134C sterilization batch BATCH-2026-1001 with 3 instruments',
           'All 5 sterilization checklist indicators (Bowie-Dick, CI, BI, Seal, Dryness) passed','ZONE_III'),
          ($2,'CSSD-ADM-1001','Dr. Meenakshi Rao','admin','DELIVERY_DISPATCHED','instrument','BC-CSSD-10007',
           'Dispatched Langenbeck Surgical Retractor from STERILE_STORE_ISSUE to DELIVERED_TO_DEPARTMENT (Orthopedics & Trauma / OT-02)',
           'Scheduled orthopedic trauma surgery tray request fulfilled for OT-02','ZONE_III'),
          ($2,'CSSD-ADM-1001','Dr. Meenakshi Rao','admin','LIFESPAN_ALERT','instrument','BC-CSSD-10010',
           'Flagged Castaldo Microsurgical Scissors at 100/100 sterilization cycles (RETIRED_EOL)',
           'Maximum manufacturer sterilization cycle threshold reached; queued for replacement','ZONE_III')`,
        [staffId, adminId]
      );
    }

    console.log('CSSD Hospital Portal database initialization complete!');
  } catch (err) {
    console.error('Database initialization error:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

initDatabase();
