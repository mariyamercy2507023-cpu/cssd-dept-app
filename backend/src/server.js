require('dotenv').config();
const app = require('./app');
const { pool } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Connected to PostgreSQL successfully.');
  } catch (err) {
    console.warn('Warning: PostgreSQL check failed at startup:', err.message);
  }
  app.listen(PORT, () => {
    console.log(`CSSD Hospital Portal Backend running on http://localhost:${PORT}`);
  });
}

start();
