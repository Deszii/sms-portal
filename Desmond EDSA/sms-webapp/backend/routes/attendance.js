'use strict';

const express = require('express');
const data = require('../data');

const router = express.Router();

// GET /api/attendance?studentId=&courseId=
router.get('/', async (req, res) => {
  try {
    const studentId = req.query.studentId ? Number(req.query.studentId) : null;
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;

    const attendance = await data.attendance.list(studentId, courseId);
    res.json(attendance);
  } catch (err) {
    console.error('[attendance]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/attendance — record attendance
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};

    const studentId = body.studentId;
    const courseId = body.courseId;
    const sessionDate = body.sessionDate;
    const status = body.status;

    // Validation: studentId + courseId + sessionDate + status required
    if (studentId === undefined || studentId === null || studentId === '') {
      return res.status(400).json({ error: 'studentId is required' });
    }
    if (courseId === undefined || courseId === null || courseId === '') {
      return res.status(400).json({ error: 'courseId is required' });
    }
    if (!sessionDate) {
      return res.status(400).json({ error: 'sessionDate is required' });
    }
    if (!status) {
      return res.status(400).json({ error: 'status is required' });
    }

    // Call the stored procedure
    const result = await data.attendance.record({
      studentId: Number(studentId),
      courseId: Number(courseId),
      sessionDate: String(sessionDate),
      status: String(status)
    });

    res.json({ success: true, message: result.message, attendanceRecord: result });
  } catch (err) {
    console.error('[attendance POST]', err.message);
    if (err.status && Number.isInteger(err.status)) {
      return res.status(err.status).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;