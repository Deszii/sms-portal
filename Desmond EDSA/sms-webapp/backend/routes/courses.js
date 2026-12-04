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

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function fail(res, err) {
  if (err.status && Number.isInteger(err.status)) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[courses]', err.message);
  return res.status(500).json({ error: 'Internal server error' });
}

// GET /api/courses
router.get('/', async (req, res) => {
  try {
    const courses = await data.courses.list();
    res.json(courses);
  } catch (err) {
    fail(res, err);
  }
});

// POST /api/courses
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    if (!isNonEmptyString(body.CourseCode)) {
      return res.status(400).json({ error: 'CourseCode is required' });
    }
    if (!isNonEmptyString(body.CourseName)) {
      return res.status(400).json({ error: 'CourseName is required' });
    }

    const departmentId = parsePositiveInt(body.DepartmentID, null);
    if (departmentId === null) {
      return res.status(400).json({ error: 'A valid DepartmentID is required' });
    }

    for (const field of ['Level', 'Semester', 'Credits', 'MaxStudents']) {
      if (body[field] !== undefined && body[field] !== '') {
        const value = Number(body[field]);
        if (!Number.isInteger(value) || value < 1) {
          return res.status(400).json({ error: `${field} must be a positive integer` });
        }
      }
    }

    const created = await data.courses.create({
      ...body,
      DepartmentID: departmentId,
    });

    res.status(201).json({ CourseID: created.CourseID });
  } catch (err) {
    fail(res, err);
  }
});

// PUT /api/courses/:id
router.put('/:id', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id, null);
    if (id === null) {
      return res.status(400).json({ error: 'Course id must be a positive integer' });
    }

    const body = req.body || {};

    if (body.CourseCode !== undefined && !isNonEmptyString(body.CourseCode)) {
      return res.status(400).json({ error: 'CourseCode cannot be empty' });
    }
    if (body.CourseName !== undefined && !isNonEmptyString(body.CourseName)) {
      return res.status(400).json({ error: 'CourseName cannot be empty' });
    }
    if (body.DepartmentID !== undefined && parsePositiveInt(body.DepartmentID, null) === null) {
      return res.status(400).json({ error: 'A valid DepartmentID is required' });
    }

    for (const field of ['Level', 'Semester', 'Credits', 'MaxStudents']) {
      if (body[field] !== undefined && body[field] !== '') {
        const value = Number(body[field]);
        if (!Number.isInteger(value) || value < 1) {
          return res.status(400).json({ error: `${field} must be a positive integer` });
        }
      }
    }

    const updated = await data.courses.update(id, body);
    if (!updated) {
      return res.status(404).json({ error: 'Course not found' });
    }

    res.json({ message: 'Course updated' });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
