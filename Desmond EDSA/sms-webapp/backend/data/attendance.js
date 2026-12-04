'use strict';

// Attendance data layer — mock mode (default) or SQL Server fallback.
// The data/index.js selects the right implementation based on USE_MOCK_DATA.

const useMockData = process.env.USE_MOCK_DATA === 'true';

/* --------------------------------------------------------------------------
   Mock mode — in-memory attendance store
   Initialised once per Node process. Used when USE_MOCK_DATA=true.
   -------------------------------------------------------------------------- */

if (useMockData) {
  var attendance = [];

  // --- Exported functions (only this block runs in mock mode) ---
  module.exports = {
    list: function (studentId, courseId) {
      var result = attendance;

      if (studentId !== undefined && studentId !== null) {
        result = result.filter(function (a) { return a.StudentID === Number(studentId); });
      }

      if (courseId !== undefined && courseId !== null) {
        result = result.filter(function (a) { return a.CourseID === Number(courseId); });
      }

      return JSON.parse(JSON.stringify(result)); // return a copy
    },

    record: function (payload) {
      var studentId = Number(payload.studentId);
      var courseId = Number(payload.courseId);
      var sessionDate = String(payload.sessionDate);
      var status = String(payload.status);

      // Validate required fields
      if (!studentId || isNaN(studentId)) {
        throw new Error('studentId is required and must be a valid integer');
      }
      if (!courseId || isNaN(courseId)) {
        throw new Error('courseId is required and must be a valid integer');
      }
      if (!sessionDate) {
        throw new Error('sessionDate is required');
      }
      if (!status) {
        throw new Error('status is required');
      }

      // Check for duplicate: same student/course/date
      var duplicate = attendance.find(function (a) {
        return a.StudentID === studentId && a.CourseID === courseId && a.SessionDate === sessionDate;
      });

      if (duplicate) {
        return {
          status: 'Duplicate',
          message: 'Attendance already recorded for this date'
        };
      }

      // Insert new attendance record
      var newRecord = {
        AttendanceID: attendance.length > 0 ? Math.max(...attendance.map(function (a) { return a.AttendanceID; } ), 0) + 1 : 1,
        StudentID: studentId,
        CourseID: courseId,
        SessionDate: sessionDate,
        Status: status,
        RecordedAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
      };

      attendance.push(newRecord);

      return {
        status: 'Recorded',
        message: 'Attendance recorded successfully.',
        attendanceRecord: newRecord
      };
    }
  };
} else {
  /* --------------------------------------------------------------------------
     SQL Server mode — parameterised implementations
     Only loaded when USE_MOCK_DATA is NOT 'true'.
     -------------------------------------------------------------------------- */

  const sql = require('mssql');

  function formatDate(value) {
    if (!value) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }

  function mapAttendanceRow(row) {
    return {
      AttendanceID: row.AttendanceID,
      StudentID: row.StudentID,
      CourseID: row.CourseID,
      SessionDate: row.SessionDate,
      Status: row.Status || 'Present',
      RecordedAt: row.RecordedAt ? formatDate(row.RecordedAt) : null
    };
  }

  /* exported for use by the route layer (SQL mode only) */
  module.exports = {
    list: async function (studentId, db) {
      var query = `
        SELECT a.AttendanceID, a.StudentID, a.CourseID, a.SessionDate, a.Status, a.RecordedAt
        FROM dbo.Attendance a
      `;
      var params = [];
      var request = db.request();

      if (studentId !== undefined && studentId !== null) {
        query += ' WHERE a.StudentID = @studentId';
        request.input('studentId', sql.Int, studentId);
      }

      if (studentId !== undefined && studentId !== null) {
        var result = await request.query(query);
        return result.recordset.map(mapAttendanceRow);
      } else {
        var result = await db.query(query);
        return result.recordset.map(mapAttendanceRow);
      }
    },

    record: async function (payload, db) {
      var studentId = Number(payload.studentId);
      var courseId = Number(payload.courseId);
      var sessionDate = String(payload.sessionDate);
      var status = String(payload.status);

      // Validate required fields
      if (!studentId || isNaN(studentId)) {
        var err = new Error('studentId is required and must be a valid integer');
        err.status = 400;
        throw err;
      }
      if (!courseId || isNaN(courseId)) {
        var err = new Error('courseId is required and must be a valid integer');
        err.status = 400;
        throw err;
      }
      if (!sessionDate) {
        var err = new Error('sessionDate is required');
        err.status = 400;
        throw err;
      }
      if (!status) {
        var err = new Error('status is required');
        err.status = 400;
        throw err;
      }

      // Check for duplicate: same student/course/date
      var checkResult = await db.request()
        .input('studentId', sql.Int, studentId)
        .input('courseId', sql.Int, courseId)
        .input('sessionDate', sql.Date, sessionDate)
        .query(`
          SELECT COUNT(*) AS CountVal
          FROM dbo.Attendance
          WHERE StudentID = @studentId AND CourseID = @courseId AND SessionDate = @sessionDate
        `);

      var countVal = Number(checkResult.recordset[0].CountVal);
      if (countVal > 0) {
        return {
          status: 'Duplicate',
          message: 'Attendance already recorded for this date'
        };
      }

      // Insert inside a transaction
      var insertResult = await db.request()
        .input('studentId', sql.Int, studentId)
        .input('courseId', sql.Int, courseId)
        .input('sessionDate', sql.Date, sessionDate)
        .input('status', sql.NVarChar(20), status)
        .query(`
          BEGIN TRANSACTION;
          INSERT INTO dbo.Attendance (StudentID, CourseID, SessionDate, Status)
          VALUES (@studentId, @courseId, @sessionDate, @status);
          SELECT 'Recorded' AS Status, 'Attendance recorded successfully.' AS Message;
          COMMIT TRANSACTION;
        `);

      var newRecord = {
        AttendanceID: insertResult.recordset[0] ? insertResult.recordset[0].AttendanceID : null,
        StudentID: studentId,
        CourseID: courseId,
        SessionDate: sessionDate,
        Status: status,
        RecordedAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
      };

      return {
        status: 'Recorded',
        message: 'Attendance recorded successfully.',
        attendanceRecord: newRecord
      };
    }
  };
}