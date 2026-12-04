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
  console.error('[grades]', err.message);
  return res.status(500).json({ error: 'Internal server error' });
}

// GET /api/grades/distribution
router.get('/distribution', async (req, res) => {
  try {
    const distribution = await data.grades.distribution();
    res.json(distribution);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/grades/assessments/:courseId
router.get('/assessments/:courseId', async (req, res) => {
  try {
    const courseId = parsePositiveInt(req.params.courseId, null);
    if (courseId === null) {
      return res.status(400).json({ error: 'courseId must be a positive integer' });
    }

    const assessments = await data.grades.assessments(courseId);
    res.json(assessments);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/grades?courseId=&assessmentId=
router.get('/', async (req, res) => {
  try {
    const courseId = parsePositiveInt(req.query.courseId, null);
    const assessmentId = parsePositiveInt(req.query.assessmentId, null);

    if (courseId === null || assessmentId === null) {
      return res.status(400).json({ error: 'courseId and assessmentId are required positive integers' });
    }

    const sheet = await data.grades.sheet({ courseId, assessmentId });
    res.json(sheet);
  } catch (err) {
    fail(res, err);
  }
});

// GET /api/grades/student/:studentId
router.get('/student/:studentId', async (req, res) => {
  try {
    const studentId = parsePositiveInt(req.params.studentId, null);
    if (studentId === null) {
      return res.status(400).json({ error: 'Student id must be a positive integer' });
    }

    const grades = await data.grades.byStudent(studentId);
    res.json(grades);
  } catch (err) {
    fail(res, err);
  }
});

// POST /api/grades
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    const enrolmentId = parsePositiveInt(body.enrolmentId, null);
    const assessmentId = parsePositiveInt(body.assessmentId, null);
    if (enrolmentId === null || assessmentId === null) {
      return res.status(400).json({ error: 'enrolmentId and assessmentId are required positive integers' });
    }

    const marksObtained = Number(body.marksObtained);
    if (!Number.isFinite(marksObtained) || marksObtained < 0) {
      return res.status(400).json({ error: 'marksObtained must be a non-negative number' });
    }

    const saved = await data.grades.save({ enrolmentId, assessmentId, marksObtained });
    res.json({ message: 'Grade saved', grade: saved.grade });
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
