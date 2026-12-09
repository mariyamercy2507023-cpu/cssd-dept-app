INSERT INTO departments (code, name, floor, head_name, contact_ext) VALUES
  ('DEPT-CSSD', 'Central Sterile Supply Dept', 'Basement B1', 'Dr. Meenakshi Rao', '4001'),
  ('DEPT-SURG', 'General Surgery', 'Floor 2', 'Dr. Arjun Subramanian', '4102'),
  ('DEPT-ORTH', 'Orthopedics & Trauma', 'Floor 3', 'Dr. Vikram Menon', '4205'),
  ('DEPT-CARD', 'Cardiothoracic Surgery', 'Floor 4', 'Dr. Kavitha Nair', '4308'),
  ('DEPT-OBGY', 'Obstetrics & Gynecology', 'Floor 2', 'Dr. Priya Deshmukh', '4119'),
  ('DEPT-ICU', 'Surgical Intensive Care Unit', 'Floor 5', 'Dr. Rajesh Kulkarni', '4410')
ON CONFLICT (code) DO NOTHING;

INSERT INTO drawers (drawer_code, cabinet_name, zone, capacity, temperature_c, humidity_pct, description) VALUES
  ('DRW-A1', 'Sterile Cabinet A', 'ZONE_III', 25, 21.0, 44.0, 'General Surgery Forceps & Clamps'),
  ('DRW-A2', 'Sterile Cabinet A', 'ZONE_III', 20, 21.2, 43.5, 'Scalpels, Scissors & Fine Cutters'),
  ('DRW-B1', 'Sterile Cabinet B', 'ZONE_III', 15, 20.8, 42.0, 'Orthopedic Drills, Saws & Retractors'),
  ('DRW-B2', 'Sterile Cabinet B', 'ZONE_III', 18, 21.1, 45.0, 'Cardiovascular & Microsurgical Instruments'),
  ('DRW-C1', 'Sterile Cabinet C', 'ZONE_III', 12, 20.5, 44.0, 'Bundled Surgical Trays & Sets'),
  ('DRW-C2', 'Sterile Cabinet C', 'ZONE_III', 20, 21.0, 43.0, 'OBGYN & Laparoscopic Instruments')
ON CONFLICT (drawer_code) DO NOTHING;

INSERT INTO operation_theaters (ot_code, name, floor, department_id, status, lead_coordinator, hepa_last_checked, notes) VALUES
  ('OT-01', 'Operation Theater 1 - General', 'Floor 2', (SELECT id FROM departments WHERE code='DEPT-SURG'), 'ACTIVE', 'Nurse Ananya Krishnan', CURRENT_DATE - INTERVAL '5 days', 'Primary laparoscopic & general surgery suite'),
  ('OT-02', 'Operation Theater 2 - Ortho', 'Floor 3', (SELECT id FROM departments WHERE code='DEPT-ORTH'), 'IN_SURGERY', 'Nurse Deepak Sharma', CURRENT_DATE - INTERVAL '3 days', 'Laminar airflow ortho trauma suite'),
  ('OT-03', 'Operation Theater 3 - Cardiac', 'Floor 4', (SELECT id FROM departments WHERE code='DEPT-CARD'), 'STERILIZING', 'Nurse Lakshmi Iyer', CURRENT_DATE - INTERVAL '1 day', 'Hybrid cardiac theater - post-case turnover'),
  ('OT-04', 'Operation Theater 4 - OBGYN', 'Floor 2', (SELECT id FROM departments WHERE code='DEPT-OBGY'), 'ACTIVE', 'Nurse Sneha Patil', CURRENT_DATE - INTERVAL '7 days', 'Cesarean & gynecological procedures')
ON CONFLICT (ot_code) DO NOTHING;

INSERT INTO compliance_audits (audit_code, auditor_name, standard_name, score_pct, passed, audit_date, notes) VALUES
  ('AUD-2025-Q1', 'NABH Accreditation Board', 'NABH 5th Edition CSSD', 99.2, TRUE, '2025-03-18', 'Zero biological indicator failures'),
  ('AUD-2025-Q2', 'ISO Quality Team', 'ISO 13485 Sterile Processing', 100.0, TRUE, '2025-06-22', '100% barcode traceability verified'),
  ('AUD-2025-Q3', 'Hospital Infection Control', 'IC-CSSD Zone Separation', 98.8, TRUE, '2025-09-14', 'Positive/negative pressure logs compliant'),
  ('AUD-2025-Q4', 'NABH Surveillance Team', 'NABH CSSD Annual Audit', 100.0, TRUE, '2025-12-10', 'Full compliance across Zones I, II, III'),
  ('AUD-2026-Q1', 'Joint Commission Internal', 'AAMI ST79 Steam Sterilization', 99.6, TRUE, '2026-03-20', 'Batch checklist compliance 100%'),
  ('AUD-2026-Q2', 'State Health Inspectorate', 'Hospital Sterile Store Audit', 100.0, TRUE, '2026-06-25', 'Drawer humidity and FIFO logs validated')
ON CONFLICT (audit_code) DO NOTHING;
