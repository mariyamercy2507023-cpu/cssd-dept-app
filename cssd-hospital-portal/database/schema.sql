-- ============================================================================
-- CSSD Hospital Portal - PostgreSQL Database Schema
-- Barcode/QR Instrument Tracking (Zero RFID), Zones I/II/III, Lifespan,
-- Surgical Sets, Storage Drawers, Operation Theaters, RBAC & Audit Logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm extension unavailable; application-level fuzzy matching fallback will be used.';
END $$;

-- 1. Hospital Departments
CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(120) UNIQUE NOT NULL,
  floor VARCHAR(40) NOT NULL DEFAULT 'Floor 1',
  head_name VARCHAR(120),
  contact_ext VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users & RBAC (Admin, CSSD Staff, Restricted Guest) + Auto-Generated Login IDs
CREATE SEQUENCE IF NOT EXISTS seq_login_admin START 1001;
CREATE SEQUENCE IF NOT EXISTS seq_login_staff START 2001;
CREATE SEQUENCE IF NOT EXISTS seq_login_guest START 3001;

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  login_id VARCHAR(32) UNIQUE NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'staff', 'guest')),
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  phone VARCHAR(30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Operation Theaters (OT)
CREATE TABLE IF NOT EXISTS operation_theaters (
  id SERIAL PRIMARY KEY,
  ot_code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  floor VARCHAR(40) NOT NULL DEFAULT 'Floor 2',
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'IN_SURGERY', 'STERILIZING', 'MAINTENANCE')),
  lead_coordinator VARCHAR(120),
  hepa_last_checked DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Sterile Storage Drawers (Zone III)
CREATE TABLE IF NOT EXISTS drawers (
  id SERIAL PRIMARY KEY,
  drawer_code VARCHAR(30) UNIQUE NOT NULL,
  cabinet_name VARCHAR(80) NOT NULL,
  zone VARCHAR(20) NOT NULL DEFAULT 'ZONE_III' CHECK (zone IN ('ZONE_I', 'ZONE_II', 'ZONE_III')),
  capacity INTEGER NOT NULL DEFAULT 25,
  temperature_c NUMERIC(4,1) DEFAULT 21.5,
  humidity_pct NUMERIC(4,1) DEFAULT 45.0,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Master Instruments (Barcode/QR ONLY - Zero RFID)
CREATE SEQUENCE IF NOT EXISTS seq_instrument_barcode START 10001;

CREATE TABLE IF NOT EXISTS instruments (
  id SERIAL PRIMARY KEY,
  barcode VARCHAR(64) UNIQUE NOT NULL,
  qr_code VARCHAR(120) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  instrument_type VARCHAR(80) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General Surgery',
  manufacturer VARCHAR(120),
  serial_number VARCHAR(80),
  current_zone VARCHAR(20) NOT NULL DEFAULT 'ZONE_I'
    CHECK (current_zone IN ('ZONE_I', 'ZONE_II', 'ZONE_III')),
  current_stage VARCHAR(40) NOT NULL DEFAULT 'INTAKE'
    CHECK (current_stage IN (
      'INTAKE',
      'DECONTAMINATION',
      'INSPECTION_PACKING',
      'STERILIZATION',
      'STERILE_STORE_ISSUE',
      'DELIVERED_TO_DEPARTMENT'
    )),
  sterilization_cycles_count INTEGER NOT NULL DEFAULT 0,
  max_cycles INTEGER NOT NULL DEFAULT 100,
  drawer_id INTEGER REFERENCES drawers(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ot_id INTEGER REFERENCES operation_theaters(id) ON DELETE SET NULL,
  last_scanned_at TIMESTAMPTZ,
  last_scanned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Surgical Sets (Bundled Instruments)
CREATE SEQUENCE IF NOT EXISTS seq_surgical_set START 5001;

CREATE TABLE IF NOT EXISTS surgical_sets (
  id SERIAL PRIMARY KEY,
  set_code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  specialty VARCHAR(100) NOT NULL DEFAULT 'General Surgery',
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  drawer_id INTEGER REFERENCES drawers(id) ON DELETE SET NULL,
  current_zone VARCHAR(20) NOT NULL DEFAULT 'ZONE_II'
    CHECK (current_zone IN ('ZONE_I', 'ZONE_II', 'ZONE_III')),
  status VARCHAR(40) NOT NULL DEFAULT 'ASSEMBLED'
    CHECK (status IN ('ASSEMBLED', 'IN_STERILIZATION', 'STERILE_READY', 'DELIVERED_TO_DEPARTMENT', 'INCOMPLETE')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS surgical_set_items (
  id SERIAL PRIMARY KEY,
  surgical_set_id INTEGER NOT NULL REFERENCES surgical_sets(id) ON DELETE CASCADE,
  instrument_id INTEGER NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (surgical_set_id, instrument_id)
);

-- 7. Sterilization Batches & Stage Completion Checklists
CREATE SEQUENCE IF NOT EXISTS seq_batch_number START 1001;

CREATE TABLE IF NOT EXISTS sterilization_batches (
  id SERIAL PRIMARY KEY,
  batch_number VARCHAR(50) UNIQUE NOT NULL,
  autoclave_machine VARCHAR(80) NOT NULL DEFAULT 'Autoclave-A1',
  cycle_type VARCHAR(60) NOT NULL DEFAULT 'Steam 134C / 18 min',
  temperature_c NUMERIC(5,2) NOT NULL DEFAULT 134.00,
  pressure_bar NUMERIC(4,2) NOT NULL DEFAULT 2.10,
  duration_minutes INTEGER NOT NULL DEFAULT 18,
  zone VARCHAR(20) NOT NULL DEFAULT 'ZONE_II'
    CHECK (zone IN ('ZONE_I', 'ZONE_II', 'ZONE_III')),
  status VARCHAR(30) NOT NULL DEFAULT 'PREPARING'
    CHECK (status IN ('PREPARING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'RELEASED')),
  operator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  operator_login_id VARCHAR(32),
  checklist JSONB NOT NULL DEFAULT '{
    "bowie_dick_passed": false,
    "chemical_indicator_verified": false,
    "biological_indicator_loaded": false,
    "pouch_seal_integrity": false,
    "load_dryness_verified": false
  }'::jsonb,
  checklist_completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS batch_items (
  id SERIAL PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES sterilization_batches(id) ON DELETE CASCADE,
  instrument_id INTEGER NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
  scanned_instrument_type VARCHAR(80) NOT NULL,
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, instrument_id)
);

-- 8. Workflow State Transitions Log
CREATE TABLE IF NOT EXISTS workflow_logs (
  id SERIAL PRIMARY KEY,
  instrument_id INTEGER NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
  barcode_scanned VARCHAR(64) NOT NULL,
  scanned_instrument_type VARCHAR(80) NOT NULL,
  entry_method VARCHAR(20) NOT NULL DEFAULT 'SCAN' CHECK (entry_method IN ('SCAN', 'TYPE')),
  from_zone VARCHAR(20),
  to_zone VARCHAR(20) NOT NULL,
  from_stage VARCHAR(40),
  to_stage VARCHAR(40) NOT NULL,
  batch_id INTEGER REFERENCES sterilization_batches(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  ot_id INTEGER REFERENCES operation_theaters(id) ON DELETE SET NULL,
  drawer_id INTEGER REFERENCES drawers(id) ON DELETE SET NULL,
  receiver_name VARCHAR(120),
  checklist_snapshot JSONB,
  performed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  performed_by_login_id VARCHAR(32),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Recent Activity Audit Trail (Structured WHAT / WHEN / WHY)
CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_login_id VARCHAR(32) NOT NULL DEFAULT 'SYSTEM',
  actor_name VARCHAR(120) NOT NULL DEFAULT 'System',
  actor_role VARCHAR(20) NOT NULL DEFAULT 'admin',
  action_type VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(64),
  what_happened TEXT NOT NULL,
  why_reason TEXT NOT NULL,
  zone VARCHAR(20),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Compliance Audits ("Audits Passed" stat)
CREATE TABLE IF NOT EXISTS compliance_audits (
  id SERIAL PRIMARY KEY,
  audit_code VARCHAR(40) UNIQUE NOT NULL,
  auditor_name VARCHAR(120) NOT NULL,
  standard_name VARCHAR(120) NOT NULL DEFAULT 'ISO 13485 / NABH CSSD',
  score_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  passed BOOLEAN NOT NULL DEFAULT TRUE,
  audit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_instruments_barcode ON instruments(barcode);
CREATE INDEX IF NOT EXISTS idx_instruments_zone_stage ON instruments(current_zone, current_stage);
CREATE INDEX IF NOT EXISTS idx_instruments_drawer ON instruments(drawer_id);
CREATE INDEX IF NOT EXISTS idx_batch_items_batch ON batch_items(batch_id);
CREATE INDEX IF NOT EXISTS idx_workflow_logs_instrument ON workflow_logs(instrument_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
