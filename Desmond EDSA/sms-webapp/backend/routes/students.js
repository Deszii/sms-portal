'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

const STATUSES = ['Active', 'Graduated', 'Suspended', 'Withdrawn'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function fail(res, err) {
  if (err.status && Number.isInteger(err.status)) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[students]', err.message);
  return res.status(500).json({ error: 'Internal server error' });
}

// GET /api/students/stats
router.get('/stats', async (req, res) => {
  try {
    const stats = await data.students.stats();
    res.json(stats);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/students?page=1&limit=15&search=&departmentId=&level=&status=
router.get('/', async (req, res) => {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 15);
    if (page === null || limit === null) {
      return res.status(400).json({ error: 'page and limit must be positive integers' });
    }

    let departmentId = null;
    if (req.query.departmentId !== undefined && req.query.departmentId !== '') {
      departmentId = parsePositiveInt(req.query.departmentId, null);
      if (departmentId === null) {
        return res.status(400).json({ error: 'departmentId must be a positive integer' });
      }
    }

    const status = String(req.query.status || '').trim();
    if (status && !STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${STATUSES.join(', ')}` });
    }

    const result = await data.students.list({
      page,
      limit,
      search: String(req.query.search || '').trim(),
      departmentId,
      level: String(req.query.level || '').trim(),
      status,
    });

    res.json(result);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/students/:id
router.get('/:id', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id, null);
    if (id === null) {
      return res.status(400).json({ error: 'Student id must be a positive integer' });
    }

    const student = await data.students.get(id);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json(student);
  } catch (err) {
    fail(res, err);
  }
});

// POST /api/students
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    if (!isNonEmptyString(body.FirstName) || !isNonEmptyString(body.LastName)) {
      return res.status(400).json({ error: 'FirstName and LastName are required' });
    }
    if (!isNonEmptyString(body.Email) || !EMAIL_PATTERN.test(body.Email.trim())) {
      return res.status(400).json({ error: 'A valid Email is required' });
    }

    const departmentId = parsePositiveInt(body.DepartmentID, null);
    if (departmentId === null) {
      return res.status(400).json({ error: 'A valid DepartmentID is required' });
    }

    if (body.EnrolmentYear !== undefined && body.EnrolmentYear !== '') {
      const year = Number(body.EnrolmentYear);
      if (!Number.isInteger(year) || year < 1900 || year > 2200) {
        return res.status(400).json({ error: 'EnrolmentYear must be a valid year' });
      }
    }

    if (body.Status !== undefined && !STATUSES.includes(body.Status)) {
      return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const created = await data.students.create({
      ...body,
      DepartmentID: departmentId,
    });

    res.status(201).json({ StudentID: created.StudentID });
  } catch (err) {
    fail(res, err);
  }
});

// PUT /api/students/:id
router.put('/:id', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id, null);
    if (id === null) {
      return res.status(400).json({ error: 'Student id must be a positive integer' });
    }

    const body = req.body || {};

    if (body.FirstName !== undefined && !isNonEmptyString(body.FirstName)) {
      return res.status(400).json({ error: 'FirstName cannot be empty' });
    }
    if (body.LastName !== undefined && !isNonEmptyString(body.LastName)) {
      return res.status(400).json({ error: 'LastName cannot be empty' });
    }
    if (body.Email !== undefined && (!isNonEmptyString(body.Email) || !EMAIL_PATTERN.test(body.Email.trim()))) {
      return res.status(400).json({ error: 'A valid Email is required' });
    }
    if (body.DepartmentID !== undefined && parsePositiveInt(body.DepartmentID, null) === null) {
      return res.status(400).json({ error: 'A valid DepartmentID is required' });
    }
    if (body.Status !== undefined && !STATUSES.includes(body.Status)) {
      return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const updated = await data.students.update(id, body);
    if (!updated) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({ message: 'Student updated' });
  } catch (err) {
    fail(res, err);
  }
});

// PATCH /api/students/:id/status
router.patch('/:id/status', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id, null);
    if (id === null) {
      return res.status(400).json({ error: 'Student id must be a positive integer' });
    }

    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const updated = await data.students.setStatus(id, status);
    if (!updated) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({ message: 'Status updated' });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
