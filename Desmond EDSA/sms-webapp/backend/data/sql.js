'use strict';

/**
 * SQL Server data layer (used when USE_MOCK_DATA is not 'true').
 * Every user-supplied value is passed as an mssql parameter — no string
 * interpolation of request data is performed anywhere in this module.
 */

const bcrypt = require('bcryptjs');
const { sql, poolPromise } = require('../db');

const STATUSES = ['Active', 'Graduated', 'Suspended', 'Withdrawn'];

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function gradeBand(mark) {
  if (mark >= 70) return 'Distinction';
  if (mark >= 60) return 'Merit';
  if (mark >= 50) return 'Pass';
  return 'Fail';
}

function formatDate(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function mapStudent(row) {
  return {
    StudentID: row.StudentID,
    StudentNumber: row.StudentNumber,
    FirstName: row.FirstName,
    LastName: row.LastName,
    DateOfBirth: formatDate(row.DateOfBirth),
    Gender: row.Gender,
    Email: row.Email,
    Phone: row.Phone,
    Address: row.Address,
    DepartmentID: row.DepartmentID,
    DeptCode: row.DeptCode,
    EnrolmentYear: row.EnrolmentYear,
    ProgrammeLevel: row.ProgrammeLevel,
    Status: row.Status,
  };
}

function isUniqueViolation(err) {
  return err && (err.number === 2627 || err.number === 2601);
}

/* ------------------------------------------------------------------ */
/* Departments                                                         */
/* ------------------------------------------------------------------ */

async function listDepartments() {
  const db = await poolPromise;
  const result = await db
    .request()
    .query('SELECT DepartmentID, DeptCode, DeptName FROM Departments ORDER BY DeptCode');
  return result.recordset;
}

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */

function bindStudentFilters(request, { term, departmentId, level, status }) {
  if (term) request.input('search', sql.NVarChar(255), `%${term}%`);
  if (departmentId) request.input('departmentId', sql.Int, departmentId);
  if (level) request.input('level', sql.NVarChar(30), level);
  if (status) request.input('status', sql.NVarChar(20), status);
}

async function listStudents({ page = 1, limit = 15, search = '', departmentId = null, level = '', status = '' } = {}) {
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 15));
  const offset = (currentPage - 1) * pageSize;

  const filters = {
    term: String(search || '').trim(),
    departmentId: departmentId ? Number(departmentId) : null,
    level: String(level || '').trim(),
    status: String(status || '').trim(),
  };

  const conditions = [];
  if (filters.term) {
    conditions.push(
      '(s.FirstName LIKE @search OR s.LastName LIKE @search OR s.StudentNumber LIKE @search OR s.Email LIKE @search)'
    );
  }
  if (filters.departmentId) conditions.push('s.DepartmentID = @departmentId');
  if (filters.level) conditions.push('s.ProgrammeLevel = @level');
  if (filters.status) conditions.push('s.Status = @status');

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const db = await poolPromise;

  const countRequest = db.request();
  bindStudentFilters(countRequest, filters);
  const countResult = await countRequest.query(
    `SELECT COUNT(*) AS total FROM Students s ${where}`
  );
  const total = countResult.recordset[0].total;

  const listRequest = db.request();
  bindStudentFilters(listRequest, filters);
  listRequest.input('offset', sql.Int, offset);
  listRequest.input('limit', sql.Int, pageSize);

  const listResult = await listRequest.query(`
    SELECT s.StudentID, s.StudentNumber, s.FirstName, s.LastName, s.DateOfBirth,
           s.Gender, s.Email, s.Phone, s.Address, s.DepartmentID, d.DeptCode,
           s.EnrolmentYear, s.ProgrammeLevel, s.Status
    FROM Students s
    LEFT JOIN Departments d ON d.DepartmentID = s.DepartmentID
    ${where}
    ORDER BY s.StudentID
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return {
    students: listResult.recordset.map(mapStudent),
    total,
    page: currentPage,
    pages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

async function studentStats() {
  const db = await poolPromise;
  const result = await db.request().query(`
    SELECT
      (SELECT COUNT(*) FROM Students WHERE Status = 'Active') AS totalStudents,
      (SELECT COUNT(*) FROM Courses WHERE IsActive = 1) AS activeCourses,
      (SELECT COUNT(*) FROM Enrolments WHERE Status = 'Active') AS totalEnrolments,
      (
        SELECT COUNT(*)
        FROM (
          SELECT s.StudentID
          FROM Students s
          JOIN Enrolments e ON e.StudentID = s.StudentID AND e.Status = 'Active'
          JOIN Grades g ON g.EnrolmentID = e.EnrolmentID
          JOIN Assessments a ON a.AssessmentID = g.AssessmentID
          WHERE s.Status = 'Active'
          GROUP BY s.StudentID
          HAVING SUM(g.MarksObtained * a.Weighting / 100.0)
                 / NULLIF(SUM(a.Weighting / 100.0), 0) < 50
        ) AS atRisk
      ) AS atRiskCount
  `);

  const row = result.recordset[0] || {};
  return {
    totalStudents: row.totalStudents || 0,
    activeCourses: row.activeCourses || 0,
    totalEnrolments: row.totalEnrolments || 0,
    atRiskCount: row.atRiskCount || 0,
  };
}

async function getStudent(id) {
  const db = await poolPromise;
  const result = await db.request()
    .input('id', sql.Int, Number(id))
    .query(`
      SELECT s.StudentID, s.StudentNumber, s.FirstName, s.LastName, s.DateOfBirth,
             s.Gender, s.Email, s.Phone, s.Address, s.DepartmentID, d.DeptCode,
             s.EnrolmentYear, s.ProgrammeLevel, s.Status
      FROM Students s
      LEFT JOIN Departments d ON d.DepartmentID = s.DepartmentID
      WHERE s.StudentID = @id
    `);

  return result.recordset.length ? mapStudent(result.recordset[0]) : null;
}

async function nextStudentNumber(db) {
  const year = new Date().getFullYear();
  const prefix = `STU-${year}-%`;
  const result = await db.request()
    .input('prefix', sql.NVarChar(30), prefix)
    .query('SELECT COUNT(*) AS total FROM Students WHERE StudentNumber LIKE @prefix');
  return `STU-${year}-${String(result.recordset[0].total + 1).padStart(3, '0')}`;
}

async function createStudent(payload = {}) {
  const db = await poolPromise;

  const firstName = String(payload.FirstName || '').trim();
  const lastName = String(payload.LastName || '').trim();
  const email = String(payload.Email || '').trim();
  const departmentId = Number(payload.DepartmentID);

  if (!firstName || !lastName) throw badRequest('First name and last name are required');
  if (!email) throw badRequest('Email is required');
  if (!departmentId) throw badRequest('A valid department is required');

  const deptResult = await db.request()
    .input('departmentId', sql.Int, departmentId)
    .query('SELECT DepartmentID FROM Departments WHERE DepartmentID = @departmentId');
  if (!deptResult.recordset.length) throw badRequest('A valid department is required');

  const studentNumber = String(payload.StudentNumber || '').trim() || (await nextStudentNumber(db));
  const status = payload.Status || 'Active';
  if (!STATUSES.includes(status)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);

  const duplicate = await db.request()
    .input('studentNumber', sql.NVarChar(30), studentNumber)
    .input('email', sql.NVarChar(255), email)
    .query(`
      SELECT TOP 1 StudentID, StudentNumber, Email
      FROM Students
      WHERE StudentNumber = @studentNumber OR Email = @email
    `);

  if (duplicate.recordset.length) {
    const row = duplicate.recordset[0];
    if (String(row.StudentNumber).toLowerCase() === studentNumber.toLowerCase()) {
      throw badRequest(`Student number ${studentNumber} already exists`);
    }
    throw badRequest(`Email ${email} is already in use`);
  }

  try {
    const result = await db.request()
      .input('studentNumber', sql.NVarChar(30), studentNumber)
      .input('firstName', sql.NVarChar(100), firstName)
      .input('lastName', sql.NVarChar(100), lastName)
      .input('dateOfBirth', sql.Date, payload.DateOfBirth ? new Date(payload.DateOfBirth) : null)
      .input('gender', sql.NVarChar(20), payload.Gender || null)
      .input('email', sql.NVarChar(255), email)
      .input('phone', sql.NVarChar(30), payload.Phone || null)
      .input('address', sql.NVarChar(255), payload.Address || null)
      .input('departmentId', sql.Int, departmentId)
      .input('enrolmentYear', sql.Int, Number(payload.EnrolmentYear) || new Date().getFullYear())
      .input('programmeLevel', sql.NVarChar(30), payload.ProgrammeLevel || 'BSc')
      .input('status', sql.NVarChar(20), status)
      .query(`
        INSERT INTO Students
          (StudentNumber, FirstName, LastName, DateOfBirth, Gender, Email, Phone, Address,
           DepartmentID, EnrolmentYear, ProgrammeLevel, Status)
        OUTPUT INSERTED.StudentID
        VALUES
          (@studentNumber, @firstName, @lastName, @dateOfBirth, @gender, @email, @phone, @address,
           @departmentId, @enrolmentYear, @programmeLevel, @status)
      `);

    return { StudentID: result.recordset[0].StudentID };
  } catch (err) {
    if (isUniqueViolation(err)) throw badRequest('Student number or email already exists');
    throw err;
  }
}

async function updateStudent(id, payload = {}) {
  const db = await poolPromise;
  const studentId = Number(id);

  const exists = await db.request()
    .input('id', sql.Int, studentId)
    .query('SELECT 1 AS found FROM Students WHERE StudentID = @id');
  if (!exists.recordset.length) return null;

  const fieldMap = {
    StudentNumber: { column: 'StudentNumber', type: sql.NVarChar(30) },
    FirstName: { column: 'FirstName', type: sql.NVarChar(100) },
    LastName: { column: 'LastName', type: sql.NVarChar(100) },
    DateOfBirth: { column: 'DateOfBirth', type: sql.Date, transform: (v) => (v ? new Date(v) : null) },
    Gender: { column: 'Gender', type: sql.NVarChar(20) },
    Email: { column: 'Email', type: sql.NVarChar(255) },
    Phone: { column: 'Phone', type: sql.NVarChar(30) },
    Address: { column: 'Address', type: sql.NVarChar(255) },
    DepartmentID: { column: 'DepartmentID', type: sql.Int },
    EnrolmentYear: { column: 'EnrolmentYear', type: sql.Int },
    ProgrammeLevel: { column: 'ProgrammeLevel', type: sql.NVarChar(30) },
    Status: { column: 'Status', type: sql.NVarChar(20) },
  };

  if (payload.DepartmentID !== undefined) {
    const departmentId = Number(payload.DepartmentID);
    const deptResult = await db.request()
      .input('departmentId', sql.Int, departmentId)
      .query('SELECT DepartmentID FROM Departments WHERE DepartmentID = @departmentId');
    if (!deptResult.recordset.length) throw badRequest('A valid department is required');
  }

  if (payload.Status !== undefined && !STATUSES.includes(payload.Status)) {
    throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  const uniqueness = [];
  const duplicateRequest = db.request().input('id', sql.Int, studentId);
  if (payload.StudentNumber !== undefined) {
    const value = String(payload.StudentNumber).trim();
    if (!value) throw badRequest('Student number cannot be empty');
    uniqueness.push('StudentNumber = @studentNumber');
    duplicateRequest.input('studentNumber', sql.NVarChar(30), value);
  }
  if (payload.Email !== undefined) {
    const value = String(payload.Email).trim();
    if (!value) throw badRequest('Email cannot be empty');
    uniqueness.push('Email = @email');
    duplicateRequest.input('email', sql.NVarChar(255), value);
  }

  if (uniqueness.length) {
    const duplicate = await duplicateRequest.query(
      `SELECT TOP 1 StudentID FROM Students WHERE StudentID <> @id AND (${uniqueness.join(' OR ')})`
    );
    if (duplicate.recordset.length) {
      throw badRequest('Student number or email is already in use');
    }
  }

  const updates = [];
  const updateRequest = db.request().input('id', sql.Int, studentId);

  Object.keys(fieldMap).forEach((field) => {
    if (payload[field] === undefined) return;
    const config = fieldMap[field];
    const value = config.transform ? config.transform(payload[field]) : payload[field];
    updates.push(`${config.column} = @${field}`);
    updateRequest.input(field, config.type, value);
  });

  if (!updates.length) return true;

  await updateRequest.query(`UPDATE Students SET ${updates.join(', ')} WHERE StudentID = @id`);
  return true;
}

async function setStudentStatus(id, status) {
  if (!STATUSES.includes(status)) {
    throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  const db = await poolPromise;
  const result = await db.request()
    .input('id', sql.Int, Number(id))
    .input('status', sql.NVarChar(20), status)
    .query('UPDATE Students SET Status = @status WHERE StudentID = @id');

  return result.rowsAffected[0] ? true : null;
}

/* ------------------------------------------------------------------ */
/* Courses                                                             */
/* ------------------------------------------------------------------ */

async function findStaffIdByName(db, name, departmentId) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;

  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ');
  const result = await db.request()
    .input('firstName', sql.NVarChar(100), firstName)
    .input('lastName', sql.NVarChar(100), lastName)
    .input('departmentId', sql.Int, departmentId)
    .query(`
      SELECT TOP 1 StaffID
      FROM Staff
      WHERE FirstName = @firstName AND LastName = @lastName AND DepartmentID = @departmentId
    `);

  return result.recordset.length ? result.recordset[0].StaffID : null;
}

async function listCourses() {
  const db = await poolPromise;
  const result = await db.request().query(`
    SELECT c.CourseID, c.CourseCode, c.CourseName, c.DepartmentID, d.DeptCode,
           s.Title AS LecturerTitle,
           LTRIM(RTRIM(ISNULL(s.FirstName, '') + ' ' + ISNULL(s.LastName, ''))) AS LecturerName,
           c.Level, c.Semester, c.Credits, c.MaxStudents,
           COUNT(e.EnrolmentID) AS EnrolledCount, c.IsActive
    FROM Courses c
    INNER JOIN Departments d ON d.DepartmentID = c.DepartmentID
    LEFT JOIN Staff s ON s.StaffID = c.LecturerID
    LEFT JOIN Enrolments e ON e.CourseID = c.CourseID AND e.Status = 'Active'
    GROUP BY c.CourseID, c.CourseCode, c.CourseName, c.DepartmentID, d.DeptCode,
             s.Title, s.FirstName, s.LastName, c.Level, c.Semester, c.Credits,
             c.MaxStudents, c.IsActive
    ORDER BY c.CourseCode
  `);
  return result.recordset;
}

async function createCourse(payload = {}) {
  const db = await poolPromise;

  const courseCode = String(payload.CourseCode || '').trim().toUpperCase();
  const courseName = String(payload.CourseName || '').trim();
  const departmentId = Number(payload.DepartmentID);

  if (!courseCode) throw badRequest('Course code is required');
  if (!courseName) throw badRequest('Course name is required');
  if (!departmentId) throw badRequest('A valid department is required');

  const deptResult = await db.request()
    .input('departmentId', sql.Int, departmentId)
    .query('SELECT DepartmentID FROM Departments WHERE DepartmentID = @departmentId');
  if (!deptResult.recordset.length) throw badRequest('A valid department is required');

  const duplicate = await db.request()
    .input('courseCode', sql.NVarChar(20), courseCode)
    .query('SELECT TOP 1 CourseID FROM Courses WHERE CourseCode = @courseCode');
  if (duplicate.recordset.length) throw badRequest(`Course code ${courseCode} already exists`);

  let lecturerStaffId = null;
  if (payload.LecturerStaffID !== undefined && payload.LecturerStaffID !== null) {
    lecturerStaffId = Number(payload.LecturerStaffID);
  } else if (payload.LecturerName) {
    lecturerStaffId = await findStaffIdByName(db, payload.LecturerName, departmentId);
  }

  try {
    const result = await db.request()
      .input('courseCode', sql.NVarChar(20), courseCode)
      .input('courseName', sql.NVarChar(200), courseName)
      .input('departmentId', sql.Int, departmentId)
      .input('lecturerStaffId', sql.Int, lecturerStaffId)
      .input('level', sql.NVarChar(20), String(payload.Level || 'BSc'))
      .input('semester', sql.TinyInt, Number(payload.Semester) || 1)
      .input('credits', sql.Int, Number(payload.Credits) || 12)
      .input('maxStudents', sql.Int, Number(payload.MaxStudents) || 50)
      .input('isActive', sql.Bit, payload.IsActive === undefined ? true : Boolean(payload.IsActive))
      .query(`
        INSERT INTO Courses
          (CourseCode, CourseName, DepartmentID, LecturerID, Level, Semester,
           Credits, MaxStudents, IsActive)
        OUTPUT INSERTED.CourseID
        VALUES
          (@courseCode, @courseName, @departmentId, @lecturerStaffId, @level, @semester,
           @credits, @maxStudents, @isActive)
      `);

    return { CourseID: result.recordset[0].CourseID };
  } catch (err) {
    if (isUniqueViolation(err)) throw badRequest(`Course code ${courseCode} already exists`);
    throw err;
  }
}

async function updateCourse(id, payload = {}) {
  const db = await poolPromise;
  const courseId = Number(id);

  const exists = await db.request()
    .input('id', sql.Int, courseId)
    .query('SELECT CourseID, DepartmentID FROM Courses WHERE CourseID = @id');
  if (!exists.recordset.length) return null;

  const current = exists.recordset[0];
  const updates = [];
  const request = db.request().input('id', sql.Int, courseId);

  if (payload.CourseCode !== undefined) {
    const value = String(payload.CourseCode).trim().toUpperCase();
    if (!value) throw badRequest('Course code cannot be empty');
    const duplicate = await db.request()
      .input('courseCode', sql.NVarChar(20), value)
      .input('id', sql.Int, courseId)
      .query('SELECT TOP 1 CourseID FROM Courses WHERE CourseCode = @courseCode AND CourseID <> @id');
    if (duplicate.recordset.length) throw badRequest(`Course code ${value} already exists`);
    updates.push('CourseCode = @courseCode');
    request.input('courseCode', sql.NVarChar(20), value);
  }

  if (payload.CourseName !== undefined) {
    const value = String(payload.CourseName).trim();
    if (!value) throw badRequest('Course name cannot be empty');
    updates.push('CourseName = @courseName');
    request.input('courseName', sql.NVarChar(200), value);
  }

  let departmentId = current.DepartmentID;
  if (payload.DepartmentID !== undefined) {
    departmentId = Number(payload.DepartmentID);
    const deptResult = await db.request()
      .input('departmentId', sql.Int, departmentId)
      .query('SELECT DepartmentID FROM Departments WHERE DepartmentID = @departmentId');
    if (!deptResult.recordset.length) throw badRequest('A valid department is required');
    updates.push('DepartmentID = @departmentId');
    request.input('departmentId', sql.Int, departmentId);
  }

  if (payload.LecturerStaffID !== undefined) {
    updates.push('LecturerID = @lecturerStaffId');
    request.input('lecturerStaffId', sql.Int, payload.LecturerStaffID === null ? null : Number(payload.LecturerStaffID));
  } else if (payload.LecturerName !== undefined) {
    const staffId = await findStaffIdByName(db, payload.LecturerName, departmentId);
    updates.push('LecturerID = @lecturerStaffId');
    request.input('lecturerStaffId', sql.Int, staffId);
  }

  if (payload.Level !== undefined) {
    updates.push('Level = @level');
    request.input('level', sql.NVarChar(20), String(payload.Level));
  }

  ['Credits', 'MaxStudents'].forEach((field) => {
    if (payload[field] === undefined) return;
    updates.push(`${field} = @${field}`);
    request.input(field, sql.Int, Number(payload[field]));
  });

  if (payload.Semester !== undefined) {
    updates.push('Semester = @semester');
    request.input('semester', sql.TinyInt, Number(payload.Semester));
  }

  if (payload.IsActive !== undefined) {
    updates.push('IsActive = @isActive');
    request.input('isActive', sql.Bit, Boolean(payload.IsActive));
  }

  if (!updates.length) return true;

  await request.query(`UPDATE Courses SET ${updates.join(', ')} WHERE CourseID = @id`);
  return true;
}

/* ------------------------------------------------------------------ */
/* Enrolments                                                          */
/* ------------------------------------------------------------------ */

async function listEnrolments({ limit = 8, order = 'desc', studentId } = {}) {
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 8));
  const direction = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const db = await poolPromise;

  const conditions = ['e.EnrolmentID IS NOT NULL'];
  const params = [];

  if (studentId !== null && studentId !== undefined) {
    conditions.push('e.StudentID = @studentId');
    params.push({ name: 'studentId', value: Number(studentId), type: sql.Int });
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const request = db.request();
  params.forEach(function (p) {
    request.input(p.name, p.type, p.value);
  });

  const result = await request.query(`
    SELECT TOP (@limit)
           e.EnrolmentID, e.StudentID,
           (s.FirstName + ' ' + s.LastName) AS StudentName,
           s.StudentNumber, e.CourseID, c.CourseCode, c.CourseName,
           e.EnrolmentDate, e.Status
    FROM Enrolments e
    INNER JOIN Students s ON s.StudentID = e.StudentID
    INNER JOIN Courses c ON c.CourseID = e.CourseID
    ${where}
    ORDER BY e.EnrolmentDate ${direction}
  `);

  return result.recordset;
}

async function enrolmentsByDepartment() {
  const db = await poolPromise;
  const result = await db.request().query(`
    SELECT d.DeptCode, COUNT(e.EnrolmentID) AS [Count]
    FROM Departments d
    LEFT JOIN Courses c ON c.DepartmentID = d.DepartmentID
    LEFT JOIN Enrolments e ON e.CourseID = c.CourseID AND e.Status = 'Active'
    GROUP BY d.DeptCode
    ORDER BY d.DeptCode
  `);
  return result.recordset;
}

async function createEnrolment({ studentNumber, courseId, academicYear, semester } = {}) {
  const number = String(studentNumber || '').trim();
  if (!number) throw badRequest('Student number is required');

  const db = await poolPromise;

  const studentResult = await db.request()
    .input('studentNumber', sql.NVarChar(30), number)
    .query('SELECT StudentID, StudentNumber, Status FROM Students WHERE StudentNumber = @studentNumber');
  if (!studentResult.recordset.length) throw badRequest(`Student ${number} was not found`);

  const student = studentResult.recordset[0];
  if (student.Status !== 'Active') throw badRequest('Student is not active and cannot be enrolled');

  const cid = Number(courseId);
  const courseResult = await db.request()
    .input('courseId', sql.Int, cid)
    .query('SELECT CourseID, CourseCode, MaxStudents, IsActive, Semester FROM Courses WHERE CourseID = @courseId');
  if (!courseResult.recordset.length) throw badRequest('Course not found');

  const course = courseResult.recordset[0];
  if (!course.IsActive) throw badRequest('Course is not active');

  const countResult = await db.request()
    .input('courseId', sql.Int, cid)
    .query("SELECT COUNT(*) AS enrolled FROM Enrolments WHERE CourseID = @courseId AND Status = 'Active'");
  if (countResult.recordset[0].enrolled >= course.MaxStudents) {
    throw badRequest(`Course ${course.CourseCode} is full`);
  }

  const duplicate = await db.request()
    .input('studentId', sql.Int, student.StudentID)
    .input('courseId', sql.Int, cid)
    .query(`
      SELECT TOP 1 EnrolmentID
      FROM Enrolments
      WHERE StudentID = @studentId AND CourseID = @courseId AND Status = 'Active'
    `);
  if (duplicate.recordset.length) throw badRequest('Student is already enrolled in this course');

  try {
    const result = await db.request()
      .input('studentId', sql.Int, student.StudentID)
      .input('courseId', sql.Int, cid)
      .input('academicYear', sql.Char(9), String(academicYear || '2024/2025'))
      .input('semester', sql.TinyInt, Number(semester || course.Semester || 1))
      .query(`
        INSERT INTO Enrolments (StudentID, CourseID, EnrolmentDate, Status, AcademicYear, Semester)
        OUTPUT INSERTED.EnrolmentID, INSERTED.EnrolmentDate, INSERTED.Status
        VALUES (@studentId, @courseId, GETDATE(), 'Active', @academicYear, @semester)
      `);

    const inserted = result.recordset[0];
    return {
      EnrolmentID: inserted.EnrolmentID,
      StudentID: student.StudentID,
      StudentNumber: student.StudentNumber,
      CourseID: cid,
      CourseCode: course.CourseCode,
      AcademicYear: String(academicYear || '2024/2025'),
      Semester: Number(semester || course.Semester || 1),
      EnrolmentDate: inserted.EnrolmentDate,
      Status: inserted.Status,
    };
  } catch (err) {
    if (isUniqueViolation(err)) throw badRequest('Student is already enrolled in this course');
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Grades                                                              */
/* ------------------------------------------------------------------ */

async function gradeDistribution() {
  const db = await poolPromise;
  const result = await db.request().query(`
    SELECT b.GradeBand, COUNT(g.GradeID) AS [Count]
    FROM (VALUES ('Distinction'), ('Merit'), ('Pass'), ('Fail')) AS b(GradeBand)
    LEFT JOIN Grades g ON g.GradeBand = b.GradeBand
    GROUP BY b.GradeBand
    ORDER BY CASE b.GradeBand
               WHEN 'Distinction' THEN 1
               WHEN 'Merit' THEN 2
               WHEN 'Pass' THEN 3
               ELSE 4
             END
  `);
  return result.recordset;
}

async function gradesByStudent(studentId) {
  const db = await poolPromise;
  const result = await db.request()
    .input('studentId', sql.Int, Number(studentId))
    .query(`
      SELECT g.GradeID, g.EnrolmentID, g.AssessmentID, g.MarksObtained, g.GradeBand,
             e.CourseID, c.CourseCode, c.CourseName, c.Credits, c.Semester,
             a.AssessmentName, a.Weighting
      FROM Grades g
      INNER JOIN Enrolments e ON g.EnrolmentID = e.EnrolmentID
      INNER JOIN Courses c ON e.CourseID = c.CourseID
      LEFT JOIN Assessments a ON g.AssessmentID = a.AssessmentID
      WHERE e.StudentID = @studentId AND e.Status = 'Active'
      ORDER BY c.CourseCode, a.AssessmentID
    `);
  return result.recordset;
}

async function courseAssessments(courseId) {
  const db = await poolPromise;
  const result = await db.request()
    .input('courseId', sql.Int, Number(courseId))
    .query(`
      SELECT AssessmentID, AssessmentName, Weighting, MaxMarks
      FROM Assessments
      WHERE CourseID = @courseId
      ORDER BY AssessmentID
    `);
  return result.recordset;
}

async function gradeSheet({ courseId, assessmentId } = {}) {
  const cid = Number(courseId);
  const aid = Number(assessmentId);
  const db = await poolPromise;

  const assessmentResult = await db.request()
    .input('courseId', sql.Int, cid)
    .input('assessmentId', sql.Int, aid)
    .query(`
      SELECT AssessmentID, AssessmentName, MaxMarks
      FROM Assessments
      WHERE AssessmentID = @assessmentId AND CourseID = @courseId
    `);
  if (!assessmentResult.recordset.length) throw badRequest('Assessment not found for this course');

  const assessment = assessmentResult.recordset[0];

  const result = await db.request()
    .input('courseId', sql.Int, cid)
    .input('assessmentId', sql.Int, aid)
    .query(`
      SELECT e.EnrolmentID, s.StudentID, s.FirstName, s.LastName, s.StudentNumber,
             g.MarksObtained, g.GradeBand
      FROM Enrolments e
      INNER JOIN Students s ON s.StudentID = e.StudentID
      LEFT JOIN Grades g ON g.EnrolmentID = e.EnrolmentID AND g.AssessmentID = @assessmentId
      WHERE e.CourseID = @courseId AND e.Status = 'Active'
      ORDER BY s.LastName, s.FirstName
    `);

  return { students: result.recordset, maxMarks: assessment.MaxMarks };
}

async function saveGrade({ enrolmentId, assessmentId, marksObtained } = {}) {
  const eid = Number(enrolmentId);
  const aid = Number(assessmentId);
  const db = await poolPromise;

  const enrolmentResult = await db.request()
    .input('enrolmentId', sql.Int, eid)
    .query('SELECT EnrolmentID, CourseID FROM Enrolments WHERE EnrolmentID = @enrolmentId');
  if (!enrolmentResult.recordset.length) throw badRequest('Enrolment not found');
  const enrolment = enrolmentResult.recordset[0];

  const assessmentResult = await db.request()
    .input('assessmentId', sql.Int, aid)
    .query('SELECT AssessmentID, CourseID, MaxMarks FROM Assessments WHERE AssessmentID = @assessmentId');
  if (!assessmentResult.recordset.length) throw badRequest('Assessment not found');
  const assessment = assessmentResult.recordset[0];

  if (assessment.CourseID !== enrolment.CourseID) {
    throw badRequest('Assessment does not belong to the enrolled course');
  }

  const marks = Number(marksObtained);
  if (!Number.isFinite(marks) || marks < 0 || marks > assessment.MaxMarks) {
    throw badRequest(`Marks must be between 0 and ${assessment.MaxMarks}`);
  }

  const band = gradeBand(marks);

  const result = await db.request()
    .input('enrolmentId', sql.Int, eid)
    .input('assessmentId', sql.Int, aid)
    .input('marksObtained', sql.Decimal(5, 2), marks)
    .input('gradeBand', sql.NVarChar(20), band)
    .query(`
      MERGE Grades AS target
      USING (SELECT @enrolmentId AS EnrolmentID, @assessmentId AS AssessmentID) AS source
        ON target.EnrolmentID = source.EnrolmentID AND target.AssessmentID = source.AssessmentID
      WHEN MATCHED THEN
        UPDATE SET MarksObtained = @marksObtained, GradeBand = @gradeBand, RecordedAt = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (EnrolmentID, AssessmentID, MarksObtained, GradeBand, RecordedAt)
        VALUES (@enrolmentId, @assessmentId, @marksObtained, @gradeBand, SYSUTCDATETIME())
      OUTPUT INSERTED.GradeID, INSERTED.EnrolmentID, INSERTED.AssessmentID,
             INSERTED.MarksObtained, INSERTED.GradeBand;
    `);

  return { grade: result.recordset[0] };
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

async function login(username, password) {
  const db = await poolPromise;
  const result = await db.request()
    .input('username', sql.NVarChar(100), String(username || '').trim())
    .query(`
      SELECT *
      FROM SystemUsers
      WHERE Username = @username AND IsActive = 1
    `);

  if (!result.recordset.length) return null;
  const user = result.recordset[0];
  const passwordHash = user.PasswordHash || user.Password;
  if (!passwordHash) return null;

  const valid = await bcrypt.compare(String(password || ''), passwordHash);
  if (!valid) return null;

  return {
    userId: user.UserID || user.UserId,
    username: user.Username,
    fullName: user.FullName,
    role: user.Role,
  };
}

module.exports = {
  auth: { login },
  departments: { list: listDepartments },
  students: {
    list: listStudents,
    stats: studentStats,
    get: getStudent,
    create: createStudent,
    update: updateStudent,
    setStatus: setStudentStatus,
  },
  courses: {
    list: listCourses,
    create: createCourse,
    update: updateCourse,
  },
  enrolments: {
    list: listEnrolments,
    byDepartment: enrolmentsByDepartment,
    create: createEnrolment,
  },
  grades: {
    distribution: gradeDistribution,
    assessments: courseAssessments,
    sheet: gradeSheet,
    save: saveGrade,
    byStudent: gradesByStudent,
  },
};
