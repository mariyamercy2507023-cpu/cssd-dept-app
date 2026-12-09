const crypto = require('crypto');
const { query } = require('../config/db');

const ROLE_SEQ = {
  admin: { prefix: 'CSSD-ADM', seq: 'seq_login_admin' },
  staff: { prefix: 'CSSD-STF', seq: 'seq_login_staff' },
  guest: { prefix: 'CSSD-GST', seq: 'seq_login_guest' },
};

async function generateLoginId(role = 'staff', client = null) {
  const cfg = ROLE_SEQ[role] || ROLE_SEQ.staff;
  const { rows } = await (client || { query }).query(`SELECT nextval('${cfg.seq}') AS num`);
  return `${cfg.prefix}-${rows[0].num}`;
}

async function previewNextLoginId(role = 'staff') {
  const cfg = ROLE_SEQ[role] || ROLE_SEQ.staff;
  const { rows } = await query(`SELECT last_value, is_called FROM ${cfg.seq}`);
  const nextNum = rows[0].is_called ? Number(rows[0].last_value) + 1 : Number(rows[0].last_value);
  return `${cfg.prefix}-${nextNum}`;
}

function generateDefaultPassword(role = 'staff') {
  const prefix = role === 'admin' ? 'Adm' : role === 'guest' ? 'Gst' : 'Cssd';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}@${rand}!`;
}

async function generateBarcodeAndQr(client = null) {
  const { rows } = await (client || { query }).query(`SELECT nextval('seq_instrument_barcode') AS num`);
  const num = rows[0].num;
  return { barcode: `BC-CSSD-${num}`, qrCode: `QR:CSSD:INST:${num}` };
}

async function generateBatchNumber(client = null) {
  const year = new Date().getFullYear();
  const { rows } = await (client || { query }).query(`SELECT nextval('seq_batch_number') AS num`);
  return `BATCH-${year}-${rows[0].num}`;
}

async function previewNextBatchNumber() {
  const year = new Date().getFullYear();
  const { rows } = await query(`SELECT last_value, is_called FROM seq_batch_number`);
  const nextNum = rows[0].is_called ? Number(rows[0].last_value) + 1 : Number(rows[0].last_value);
  return `BATCH-${year}-${nextNum}`;
}

async function generateSetCode(client = null) {
  const { rows } = await (client || { query }).query(`SELECT nextval('seq_surgical_set') AS num`);
  return `SET-CSSD-${rows[0].num}`;
}

function computeLifespan(cycles, maxCycles) {
  const safeMax = Math.max(Number(maxCycles) || 100, 1);
  const safeCycles = Number(cycles) || 0;
  const pct = Math.min(Math.round((safeCycles / safeMax) * 100), 100);
  let status = 'OK';
  if (safeCycles >= safeMax) status = 'RETIRED_EOL';
  else if (pct >= 80) status = 'NEARING_EOL';
  return {
    lifespan_pct: pct,
    remaining_cycles: Math.max(safeMax - safeCycles, 0),
    lifespan_status: status,
  };
}

module.exports = {
  generateLoginId,
  previewNextLoginId,
  generateDefaultPassword,
  generateBarcodeAndQr,
  generateBatchNumber,
  previewNextBatchNumber,
  generateSetCode,
  computeLifespan,
};
