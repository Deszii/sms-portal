'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

function fail(res, err) {
  if (err.status && Number.isInteger(err.status)) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[enrolments]', err.message);
  return res.status(500).json({ error: 'Internal server error' });
}

// GET /api/enrolments/by-department
router.get('/by-department', async (req, res) => {
  try {
    const counts = await data.enrolments.byDepartment();
    res.json(counts);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/enrolments?limit=8&order=desc&studentId=:id
router.get('/', async (req, res) => {
  try {
    const limit = parsePositiveInt(req.query.limit, 8);
    if (limit === null) {
      return res.status(400).json({ error: 'limit must be a positive integer' });
    }

    const order = String(req.query.order || 'desc').toLowerCase();
    if (order !== 'asc' && order !== 'desc') {
      return res.status(400).json({ error: "order must be 'asc' or 'desc'" });
    }

    const studentId = parsePositiveInt(req.query.studentId, null);

    const enrolments = await data.enrolments.list({ limit, order, studentId });
    res.json(enrolments);
  } catch (err) {
    fail(res, err);
  }
});

// POST /api/enrolments
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    if (typeof body.studentNumber !== 'string' || !body.studentNumber.trim()) {
      return res.status(400).json({ error: 'studentNumber is required' });
    }

    const courseId = parsePositiveInt(body.courseId, null);
    if (courseId === null) {
      return res.status(400).json({ error: 'A valid courseId is required' });
    }

    const result = await data.enrolments.create({
      studentNumber: body.studentNumber.trim(),
      courseId,
      academicYear: body.academicYear,
      semester: body.semester,
    });

    res.status(201).json({ message: 'Enrolment created', result });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
