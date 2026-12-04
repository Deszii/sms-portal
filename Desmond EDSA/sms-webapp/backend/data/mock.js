'use strict';

/**
 * In-memory data layer used when USE_MOCK_DATA=true.
 * All operations are async and mutate the in-memory arrays so the
 * frontend can exercise create/update flows without SQL Server.
 */

const bcrypt = require('bcryptjs');
const seed = require('./seed');

const DEPARTMENTS = seed.departments.map((d) => ({ ...d }));
const COURSES = seed.courses.map((c) => ({ ...c }));
const STUDENTS = seed.students.map((s) => ({ ...s }));

const ASSESSMENTS = [];
const ENROLMENTS = [];
const GRADES = [];

const USERS = seed.users.map((u) => ({
  userId: u.userId,
  username: u.username,
  passwordHash: bcrypt.hashSync(u.password, 10),
  fullName: u.fullName,
  role: u.role,
}));

const STATUSES = ['Active', 'Graduated', 'Suspended', 'Withdrawn'];
const DEPT_BY_ID = new Map(DEPARTMENTS.map((d) => [d.DepartmentID, d]));

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function deptCode(departmentId) {
  const dept = DEPT_BY_ID.get(Number(departmentId));
  return dept ? dept.DeptCode : null;
}

function gradeBand(mark) {
  if (mark >= 75) return 'Distinction';
  if (mark >= 65) return 'Merit';
  if (mark >= 50) return 'Pass';
  return 'Fail';
}

/* ------------------------------------------------------------------ */
/* Build assessments, enrolments and grades deterministically.         */
/* ------------------------------------------------------------------ */

let assessmentSeq = 0;
COURSES.forEach((course) => {
  [
    ['Coursework', 30],
    ['Midterm', 20],
    ['Final Exam', 50],
  ].forEach(([name, weighting]) => {
    assessmentSeq += 1;
    ASSESSMENTS.push({
      AssessmentID: assessmentSeq,
      CourseID: course.CourseID,
      AssessmentName: name,
      Weighting: weighting,
      MaxMarks: 100,
    });
  });
});

const enrolmentStart = Date.UTC(2024, 6, 1);
seed.enrolmentPairs.forEach(([studentId, courseId], index) => {
  const course = COURSES.find((c) => c.CourseID === courseId);
  const enrolledOn = new Date(enrolmentStart + index * 2 * 86400000);
  ENROLMENTS.push({
    EnrolmentID: index + 1,
    StudentID: studentId,
    CourseID: courseId,
    EnrolmentDate: isoDate(enrolledOn),
    Status: 'Active',
    AcademicYear: '2024/2025',
    Semester: String(course ? course.Semester : 1),
  });
});

let gradeSeq = 0;
ENROLMENTS.forEach((enrolment, enrolmentIndex) => {
  const base = seed.performance[enrolment.StudentID] ?? 60;
  const courseAssessments = ASSESSMENTS.filter((a) => a.CourseID === enrolment.CourseID);

  courseAssessments.forEach((assessment, assessmentIndex) => {
    const variation = ((enrolmentIndex * 7 + assessmentIndex * 13) % 11) - 5;
    const mark = Math.max(30, Math.min(100, base + variation));
    gradeSeq += 1;
    GRADES.push({
      GradeID: gradeSeq,
      EnrolmentID: enrolment.EnrolmentID,
      AssessmentID: assessment.AssessmentID,
      MarksObtained: mark,
      GradeBand: gradeBand(mark),
      RecordedDate: '2024-11-20',
    });
  });
});

/* ------------------------------------------------------------------ */
/* Projection / lookup helpers                                         */
/* ------------------------------------------------------------------ */

function studentRow(student) {
  return {
    StudentID: student.StudentID,
    StudentNumber: student.StudentNumber,
    FirstName: student.FirstName,
    LastName: student.LastName,
    DateOfBirth: student.DateOfBirth,
    Gender: student.Gender,
    Email: student.Email,
    Phone: student.Phone,
    Address: student.Address,
    DepartmentID: student.DepartmentID,
    DeptCode: deptCode(student.DepartmentID),
    EnrolmentYear: student.EnrolmentYear,
    ProgrammeLevel: student.ProgrammeLevel,
    Status: student.Status,
  };
}

function activeEnrolmentCount(courseId) {
  return ENROLMENTS.filter((e) => e.CourseID === courseId && e.Status === 'Active').length;
}

function courseRow(course) {
  return {
    CourseID: course.CourseID,
    CourseCode: course.CourseCode,
    CourseName: course.CourseName,
    DepartmentID: course.DepartmentID,
    DeptCode: deptCode(course.DepartmentID),
    LecturerTitle: course.LecturerTitle,
    LecturerName: course.LecturerName,
    Level: course.Level,
    Semester: course.Semester,
    Credits: course.Credits,
    MaxStudents: course.MaxStudents,
    EnrolledCount: activeEnrolmentCount(course.CourseID),
    IsActive: course.IsActive,
  };
}

function enrolmentRow(enrolment) {
  const student = STUDENTS.find((s) => s.StudentID === enrolment.StudentID) || {};
  const course = COURSES.find((c) => c.CourseID === enrolment.CourseID) || {};
  return {
    EnrolmentID: enrolment.EnrolmentID,
    StudentID: enrolment.StudentID,
    StudentName: `${student.FirstName || ''} ${student.LastName || ''}`.trim(),
    StudentNumber: student.StudentNumber || null,
    CourseID: enrolment.CourseID,
    CourseCode: course.CourseCode || null,
    CourseName: course.CourseName || null,
    EnrolmentDate: enrolment.EnrolmentDate,
    Status: enrolment.Status,
  };
}

function assessmentWeight(assessmentId) {
  const assessment = ASSESSMENTS.find((a) => a.AssessmentID === assessmentId);
  return assessment ? assessment.Weighting : 0;
}

function weightedAverage(enrolmentIds) {
  const ids = new Set(enrolmentIds);
  let weightedSum = 0;
  let weightSum = 0;

  GRADES.forEach((grade) => {
    if (!ids.has(grade.EnrolmentID)) return;
    const weight = assessmentWeight(grade.AssessmentID) / 100;
    weightedSum += grade.MarksObtained * weight;
    weightSum += weight;
  });

  return weightSum === 0 ? null : weightedSum / weightSum;
}

function nextStudentNumber() {
  const year = new Date().getFullYear();
  let maxSuffix = 0;

  STUDENTS.forEach((student) => {
    const match = /^STU-\d{4}-(\d+)$/.exec(student.StudentNumber);
    if (match) maxSuffix = Math.max(maxSuffix, Number(match[1]));
  });

  return `STU-${year}-${String(maxSuffix + 1).padStart(3, '0')}`;
}

function nextId(rows, key) {
  return rows.reduce((max, row) => Math.max(max, row[key]), 0) + 1;
}

/* ------------------------------------------------------------------ */
/* Departments                                                         */
/* ------------------------------------------------------------------ */

async function listDepartments() {
  return DEPARTMENTS.map((d) => ({
    DepartmentID: d.DepartmentID,
    DeptCode: d.DeptCode,
    DeptName: d.DeptName,
  }));
}

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */

async function listStudents({ page = 1, limit = 15, search = '', departmentId = null, level = '', status = '' } = {}) {
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 15));
  const term = String(search || '').trim().toLowerCase();
  const department = departmentId ? Number(departmentId) : null;
  const programmeLevel = String(level || '').trim().toLowerCase();
  const studentStatus = String(status || '').trim().toLowerCase();

  let rows = STUDENTS.map(studentRow);

  if (term) {
    rows = rows.filter((student) =>
      [
        student.FirstName,
        student.LastName,
        student.StudentNumber,
        student.Email,
        `${student.FirstName} ${student.LastName}`,
      ].some((value) => String(value).toLowerCase().includes(term))
    );
  }
  if (department) rows = rows.filter((student) => student.DepartmentID === department);
  if (programmeLevel) rows = rows.filter((student) => String(student.ProgrammeLevel).toLowerCase() === programmeLevel);
  if (studentStatus) rows = rows.filter((student) => String(student.Status).toLowerCase() === studentStatus);

  rows.sort((a, b) => a.StudentID - b.StudentID);

  const total = rows.length;
  const pages = total === 0 ? 0 : Math.ceil(total / pageSize);
  const offset = (currentPage - 1) * pageSize;

  return {
    students: rows.slice(offset, offset + pageSize),
    total,
    page: currentPage,
    pages,
  };
}

async function studentStats() {
  const activeStudents = STUDENTS.filter((s) => s.Status === 'Active');
  const activeStudentIds = new Set(activeStudents.map((s) => s.StudentID));
  const activeEnrolments = ENROLMENTS.filter((e) => e.Status === 'Active' && activeStudentIds.has(e.StudentID));

  let atRiskCount = 0;
  activeStudents.forEach((student) => {
    const enrolmentIds = activeEnrolments
      .filter((e) => e.StudentID === student.StudentID)
      .map((e) => e.EnrolmentID);
    if (enrolmentIds.length === 0) return;

    const average = weightedAverage(enrolmentIds);
    if (average !== null && average < 50) atRiskCount += 1;
  });

  return {
    totalStudents: activeStudents.length,
    activeCourses: COURSES.filter((c) => c.IsActive).length,
    totalEnrolments: ENROLMENTS.filter((e) => e.Status === 'Active').length,
    atRiskCount,
  };
}

async function getStudent(id) {
  const student = STUDENTS.find((s) => s.StudentID === Number(id));
  return student ? studentRow(student) : null;
}

async function createStudent(payload = {}) {
  const studentNumber = String(payload.StudentNumber || '').trim() || nextStudentNumber();
  const firstName = String(payload.FirstName || '').trim();
  const lastName = String(payload.LastName || '').trim();
  const email = String(payload.Email || '').trim();
  const departmentId = Number(payload.DepartmentID);

  if (!firstName || !lastName) throw badRequest('First name and last name are required');
  if (!email) throw badRequest('Email is required');
  if (!DEPT_BY_ID.has(departmentId)) throw badRequest('A valid department is required');
  if (STUDENTS.some((s) => s.StudentNumber.toLowerCase() === studentNumber.toLowerCase())) {
    throw badRequest(`Student number ${studentNumber} already exists`);
  }
  if (STUDENTS.some((s) => s.Email.toLowerCase() === email.toLowerCase())) {
    throw badRequest(`Email ${email} is already in use`);
  }

  const status = payload.Status || 'Active';
  if (!STATUSES.includes(status)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);

  const student = {
    StudentID: nextId(STUDENTS, 'StudentID'),
    StudentNumber: studentNumber,
    FirstName: firstName,
    LastName: lastName,
    DateOfBirth: payload.DateOfBirth || null,
    Gender: payload.Gender || null,
    Email: email,
    Phone: payload.Phone || null,
    Address: payload.Address || null,
    DepartmentID: departmentId,
    EnrolmentYear: Number(payload.EnrolmentYear) || new Date().getFullYear(),
    ProgrammeLevel: payload.ProgrammeLevel || 'BSc',
    Status: status,
  };

  STUDENTS.push(student);
  return { StudentID: student.StudentID };
}

async function updateStudent(id, payload = {}) {
  const student = STUDENTS.find((s) => s.StudentID === Number(id));
  if (!student) return null;

  const next = { ...student };

  if (payload.StudentNumber !== undefined) {
    const value = String(payload.StudentNumber).trim();
    if (!value) throw badRequest('Student number cannot be empty');
    if (STUDENTS.some((s) => s.StudentID !== student.StudentID && s.StudentNumber.toLowerCase() === value.toLowerCase())) {
      throw badRequest(`Student number ${value} already exists`);
    }
    next.StudentNumber = value;
  }

  if (payload.Email !== undefined) {
    const value = String(payload.Email).trim();
    if (!value) throw badRequest('Email cannot be empty');
    if (STUDENTS.some((s) => s.StudentID !== student.StudentID && s.Email.toLowerCase() === value.toLowerCase())) {
      throw badRequest(`Email ${value} is already in use`);
    }
    next.Email = value;
  }

  if (payload.DepartmentID !== undefined) {
    const value = Number(payload.DepartmentID);
    if (!DEPT_BY_ID.has(value)) throw badRequest('A valid department is required');
    next.DepartmentID = value;
  }

  if (payload.Status !== undefined && !STATUSES.includes(payload.Status)) {
    throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  const simpleFields = ['FirstName', 'LastName', 'DateOfBirth', 'Gender', 'Phone', 'Address', 'ProgrammeLevel', 'Status'];
  simpleFields.forEach((field) => {
    if (payload[field] !== undefined) next[field] = payload[field];
  });

  if (payload.EnrolmentYear !== undefined) {
    next.EnrolmentYear = Number(payload.EnrolmentYear) || next.EnrolmentYear;
  }

  Object.assign(student, next);
  return studentRow(student);
}

async function setStudentStatus(id, status) {
  const student = STUDENTS.find((s) => s.StudentID === Number(id));
  if (!student) return null;
  if (!STATUSES.includes(status)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  student.Status = status;
  return true;
}

/* ------------------------------------------------------------------ */
/* Courses                                                             */
/* ------------------------------------------------------------------ */

async function listCourses() {
  return COURSES.slice()
    .sort((a, b) => a.CourseCode.localeCompare(b.CourseCode))
    .map(courseRow);
}

async function createCourse(payload = {}) {
  const courseCode = String(payload.CourseCode || '').trim().toUpperCase();
  const courseName = String(payload.CourseName || '').trim();
  const departmentId = Number(payload.DepartmentID);

  if (!courseCode) throw badRequest('Course code is required');
  if (!courseName) throw badRequest('Course name is required');
  if (!DEPT_BY_ID.has(departmentId)) throw badRequest('A valid department is required');
  if (COURSES.some((c) => c.CourseCode.toLowerCase() === courseCode.toLowerCase())) {
    throw badRequest(`Course code ${courseCode} already exists`);
  }

  const course = {
    CourseID: nextId(COURSES, 'CourseID'),
    CourseCode: courseCode,
    CourseName: courseName,
    DepartmentID: departmentId,
    LecturerTitle: payload.LecturerTitle || '',
    LecturerName: payload.LecturerName || '',
    Level: Number(payload.Level) || 4,
    Semester: Number(payload.Semester) || 1,
    Credits: Number(payload.Credits) || 12,
    MaxStudents: Number(payload.MaxStudents) || 50,
    IsActive: payload.IsActive === undefined ? true : Boolean(payload.IsActive),
  };

  COURSES.push(course);
  return { CourseID: course.CourseID };
}

async function updateCourse(id, payload = {}) {
  const course = COURSES.find((c) => c.CourseID === Number(id));
  if (!course) return null;

  if (payload.CourseCode !== undefined) {
    const value = String(payload.CourseCode).trim().toUpperCase();
    if (!value) throw badRequest('Course code cannot be empty');
    if (COURSES.some((c) => c.CourseID !== course.CourseID && c.CourseCode.toLowerCase() === value.toLowerCase())) {
      throw badRequest(`Course code ${value} already exists`);
    }
    course.CourseCode = value;
  }

  if (payload.CourseName !== undefined) {
    const value = String(payload.CourseName).trim();
    if (!value) throw badRequest('Course name cannot be empty');
    course.CourseName = value;
  }

  if (payload.DepartmentID !== undefined) {
    const value = Number(payload.DepartmentID);
    if (!DEPT_BY_ID.has(value)) throw badRequest('A valid department is required');
    course.DepartmentID = value;
  }

  ['LecturerTitle', 'LecturerName'].forEach((field) => {
    if (payload[field] !== undefined) course[field] = payload[field];
  });

  ['Level', 'Semester', 'Credits', 'MaxStudents'].forEach((field) => {
    if (payload[field] !== undefined) course[field] = Number(payload[field]);
  });

  if (payload.IsActive !== undefined) course.IsActive = Boolean(payload.IsActive);

  return true;
}

/* ------------------------------------------------------------------ */
/* Enrolments                                                          */
/* ------------------------------------------------------------------ */

async function listEnrolments({ limit = 8, order = 'desc' } = {}) {
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 8));
  const ascending = String(order).toLowerCase() === 'asc';

  const sorted = ENROLMENTS.slice().sort((a, b) => {
    const comparison = String(a.EnrolmentDate).localeCompare(String(b.EnrolmentDate)) || a.EnrolmentID - b.EnrolmentID;
    return ascending ? comparison : -comparison;
  });

  return sorted.slice(0, pageSize).map(enrolmentRow);
}

async function enrolmentsByDepartment() {
  return DEPARTMENTS.map((dept) => {
    const studentIds = new Set(
      STUDENTS.filter((s) => s.DepartmentID === dept.DepartmentID).map((s) => s.StudentID)
    );
    const count = ENROLMENTS.filter((e) => e.Status === 'Active' && studentIds.has(e.StudentID)).length;
    return { DeptCode: dept.DeptCode, Count: count };
  });
}

async function createEnrolment({ studentNumber, courseId, academicYear, semester } = {}) {
  const number = String(studentNumber || '').trim();
  if (!number) throw badRequest('Student number is required');

  const student = STUDENTS.find((s) => s.StudentNumber.toLowerCase() === number.toLowerCase());
  if (!student) throw badRequest(`Student ${number} was not found`);
  if (student.Status !== 'Active') throw badRequest('Student is not active and cannot be enrolled');

  const cid = Number(courseId);
  const course = COURSES.find((c) => c.CourseID === cid);
  if (!course) throw badRequest('Course not found');
  if (!course.IsActive) throw badRequest('Course is not active');

  const enrolled = ENROLMENTS.filter((e) => e.CourseID === cid && e.Status === 'Active').length;
  if (enrolled >= course.MaxStudents) throw badRequest(`Course ${course.CourseCode} is full`);

  const duplicate = ENROLMENTS.some(
    (e) => e.StudentID === student.StudentID && e.CourseID === cid && e.Status === 'Active'
  );
  if (duplicate) throw badRequest('Student is already enrolled in this course');

  const enrolment = {
    EnrolmentID: nextId(ENROLMENTS, 'EnrolmentID'),
    StudentID: student.StudentID,
    CourseID: cid,
    EnrolmentDate: isoDate(new Date()),
    Status: 'Active',
    AcademicYear: String(academicYear || '2024/2025'),
    Semester: String(semester || course.Semester),
  };

  ENROLMENTS.push(enrolment);

  return {
    EnrolmentID: enrolment.EnrolmentID,
    StudentID: student.StudentID,
    StudentNumber: student.StudentNumber,
    CourseID: cid,
    CourseCode: course.CourseCode,
    AcademicYear: enrolment.AcademicYear,
    Semester: enrolment.Semester,
    EnrolmentDate: enrolment.EnrolmentDate,
    Status: enrolment.Status,
  };
}

/* ------------------------------------------------------------------ */
/* Grades                                                              */
/* ------------------------------------------------------------------ */

async function gradeDistribution() {
  const bands = ['Distinction', 'Merit', 'Pass', 'Fail'];
  return bands.map((band) => ({
    GradeBand: band,
    Count: GRADES.filter((g) => g.GradeBand === band).length,
  }));
}

async function gradesByStudent(studentId) {
  const student = STUDENTS.find((s) => s.StudentID === Number(studentId));
  if (!student) return [];

  const studentEnrolmentIds = ENROLMENTS
    .filter((e) => e.StudentID === Number(studentId) && e.Status === 'Active')
    .map((e) => e.EnrolmentID);

  return GRADES.filter((g) => studentEnrolmentIds.includes(g.EnrolmentID));
}

async function courseAssessments(courseId) {
  const cid = Number(courseId);
  return ASSESSMENTS.filter((a) => a.CourseID === cid).map((a) => ({
    AssessmentID: a.AssessmentID,
    AssessmentName: a.AssessmentName,
    Weighting: a.Weighting,
    MaxMarks: a.MaxMarks,
  }));
}

async function gradeSheet({ courseId, assessmentId } = {}) {
  const cid = Number(courseId);
  const aid = Number(assessmentId);
  const assessment = ASSESSMENTS.find((a) => a.AssessmentID === aid && a.CourseID === cid);
  if (!assessment) throw badRequest('Assessment not found for this course');

  const students = ENROLMENTS
    .filter((e) => e.CourseID === cid && e.Status === 'Active')
    .map((enrolment) => {
      const student = STUDENTS.find((s) => s.StudentID === enrolment.StudentID) || {};
      const grade = GRADES.find((g) => g.EnrolmentID === enrolment.EnrolmentID && g.AssessmentID === aid);
      return {
        EnrolmentID: enrolment.EnrolmentID,
        StudentID: enrolment.StudentID,
        FirstName: student.FirstName || '',
        LastName: student.LastName || '',
        StudentNumber: student.StudentNumber || '',
        MarksObtained: grade ? grade.MarksObtained : null,
        GradeBand: grade ? grade.GradeBand : null,
      };
    })
    .sort((a, b) => a.LastName.localeCompare(b.LastName) || a.FirstName.localeCompare(b.FirstName));

  return { students, maxMarks: assessment.MaxMarks };
}

async function saveGrade({ enrolmentId, assessmentId, marksObtained } = {}) {
  const eid = Number(enrolmentId);
  const aid = Number(assessmentId);

  const enrolment = ENROLMENTS.find((e) => e.EnrolmentID === eid);
  if (!enrolment) throw badRequest('Enrolment not found');

  const assessment = ASSESSMENTS.find((a) => a.AssessmentID === aid);
  if (!assessment) throw badRequest('Assessment not found');
  if (assessment.CourseID !== enrolment.CourseID) {
    throw badRequest('Assessment does not belong to the enrolled course');
  }

  const marks = Number(marksObtained);
  if (!Number.isFinite(marks) || marks < 0 || marks > assessment.MaxMarks) {
    throw badRequest(`Marks must be between 0 and ${assessment.MaxMarks}`);
  }

  const band = gradeBand(marks);
  let grade = GRADES.find((g) => g.EnrolmentID === eid && g.AssessmentID === aid);

  if (grade) {
    grade.MarksObtained = marks;
    grade.GradeBand = band;
    grade.RecordedDate = isoDate(new Date());
  } else {
    grade = {
      GradeID: nextId(GRADES, 'GradeID'),
      EnrolmentID: eid,
      AssessmentID: aid,
      MarksObtained: marks,
      GradeBand: band,
      RecordedDate: isoDate(new Date()),
    };
    GRADES.push(grade);
  }

  return {
    grade: {
      GradeID: grade.GradeID,
      EnrolmentID: eid,
      AssessmentID: aid,
      MarksObtained: marks,
      GradeBand: band,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

async function login(username, password) {
  const name = String(username || '').trim().toLowerCase();
  const user = USERS.find((u) => u.username.toLowerCase() === name);
  if (!user) return null;

  const valid = await bcrypt.compare(String(password || ''), user.passwordHash);
  if (!valid) return null;

  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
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
  attendance: {
    list: async () => AttendanceTracker || [],
    record: async (attendanceData) => { AttendanceTracker = AttendanceTracker || []; AttendanceTracker.push(attendanceData); return { success: true }; },
  },
  library: {
    issueBook: async (data) => { return { Message: 'Book issued successfully', LoanID: Date.now() }; },
    returnBook: async (data) => { return { Message: 'Book returned successfully' }; },
    addBook: async (data) => { return { Message: 'Book added successfully', BookID: Date.now() }; },
    addMember: async (data) => { return { Message: 'Member added successfully', MemberID: Date.now() }; },
    getBooks: async () => AttendanceTracker || [],
    getMembers: async () => [],
    getLoans: async () => [],
  },
  fees: {
    list: async (studentId) => [],
    create: async (feeData) => { return { Message: 'Payment recorded successfully' }; },
  },
};
