'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const data = require('./data');
const authMiddleware = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const departmentRoutes = require('./routes/departments');
const studentRoutes = require('./routes/students');
const courseRoutes = require('./routes/courses');
const enrolmentRoutes = require('./routes/enrolments');
const gradeRoutes = require('./routes/grades');
const feesRoutes = require('./routes/fees');
const attendanceRoutes = require('./routes/attendance');

const app = express();

app.use(express.json());

// CORS: use ALLOWED_ORIGIN when provided; otherwise allow all in development.
const allowedOrigin = process.env.ALLOWED_ORIGIN;
const corsOptions = allowedOrigin
  ? { origin: allowedOrigin.split(',').map((origin) => origin.trim()).filter(Boolean) }
  : { origin: process.env.NODE_ENV === 'production' ? false : true };
app.use(cors(corsOptions));

// Frontend is served from ../frontend relative to this file (never the CWD).
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Health check (public)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', mode: data.mode });
});

// Authentication (public)
app.use('/api/auth', authRoutes);

// Everything below requires a valid JWT.
app.use('/api/departments', authMiddleware, departmentRoutes);
app.use('/api/students', authMiddleware, studentRoutes);
app.use('/api/courses', authMiddleware, courseRoutes);
app.use('/api/enrolments', authMiddleware, enrolmentRoutes);
app.use('/api/grades', authMiddleware, gradeRoutes);
app.use('/api/fees', authMiddleware, feesRoutes);
app.use('/api/attendance', attendanceRoutes);

// Unknown API routes -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  const status = err.status && Number.isInteger(err.status) ? err.status : 500;
  console.error('[error]', err.message);

  if (status === 500) {
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
  return res.status(status).json({ error: err.message });
});

const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`SMS API running at http://localhost:${PORT}`);
    console.log(`Data mode: ${data.mode}${data.isMock ? ' (in-memory demo data)' : ' (SQL Server)'}`);
  });
}

module.exports = app;
