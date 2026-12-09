const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/authRoutes');
const statsRoutes = require('./routes/statsRoutes');
const staffRoutes = require('./routes/staffRoutes');
const instrumentRoutes = require('./routes/instrumentRoutes');
const workflowRoutes = require('./routes/workflowRoutes');
const batchRoutes = require('./routes/batchRoutes');
const surgicalSetRoutes = require('./routes/surgicalSetRoutes');
const drawerRoutes = require('./routes/drawerRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      return cb(null, true);
    }
    return cb(null, true);
  },
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'CSSD Hospital Portal API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/instruments', instrumentRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/surgical-sets', surgicalSetRoutes);
app.use('/api/drawers', drawerRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
});

app.use((err, req, res, next) => {
  console.error('Unhandled API Error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

module.exports = app;
