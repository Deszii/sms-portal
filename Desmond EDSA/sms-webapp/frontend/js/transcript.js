/**
 * transcript.js — Transcript & CSV Exports module for SMS Portal.
 * Depends on the shared globals: api, showToast (api.js).
 */

'use strict';

// --- Configuration ---
const GRADE_POINT_MAP = {
  Distinction: 4.0,
  Merit: 3.0,
  Pass: 2.0,
  Fail: 0.0
};

/**
 * Mapping of grade band to display label for the "Grade" column.
 */
function gradeDisplay(gradeBand) {
  if (!gradeBand) return '—';
  return String(gradeBand);
}

/**
 * Mapping of grade band to numeric grade point (4.0 scale).
 */
function gradePoint(gradeBand) {
  return GRADE_POINT_MAP[gradeBand] || 0.0;
}

/* ------------------------------------------------------------------ */
/* State                                                               */

/* ------------------------------------------------------------------ */

var state = {
  studentId: null,
  student: null,
  enrolments: [],   // { EnrolmentID, CourseID, CourseCode, CourseName, Credits, Semester, Status }
  grades: [],       // { AssessmentID, AssessmentName, MarksObtained, GradeBand, CourseCode }
  gpa: 0.0,
  totalCredits: 0,
  weightedSum: 0.0
};

/* ------------------------------------------------------------------ */
/* Element references                                                   */

/* ------------------------------------------------------------------ */

var els = {};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */

/* ------------------------------------------------------------------ */

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ------------------------------------------------------------------ */
/* API calls                                                            */

/* ------------------------------------------------------------------ */

function fetchStudent(id) {
  return api.get(`/api/students/${id}`).then(function (data) {
    state.student = data || {};
    return state.student;
  }).catch(function (err) {
    showToast('Error fetching student: ' + (err.message || 'Unknown error'), 'error');
    throw err;
  });
}

function fetchEnrolments(studentId) {
  return api.get('/api/enrolments?studentId=' + studentId).then(function (data) {
    // Normalise response: expect an array of enrolment objects
    state.enrolments = Array.isArray(data) ? data : (data && data.enrolments ? data.enrolments : []);
    return state.enrolments;
  }).catch(function (err) {
    showToast('Error fetching enrolments: ' + (err.message || 'Unknown error'), 'error');
    throw err;
  });
}

function fetchStudentGrades(studentId) {
  return api.get('/api/grades/student/' + studentId).then(function (data) {
    // Normalise: expect array of grade objects with course/assessment info
    state.grades = Array.isArray(data) ? data : (data && data.grades ? data.grades : []);
    return state.grades;
  }).catch(function (err) {
    showToast('Error fetching grades: ' + (err.message || 'Unknown error'), 'error');
    throw err;
  });
}

/* ------------------------------------------------------------------ */
/* Rendering                                                             */

/* ------------------------------------------------------------------ */

function renderStudentHeader() {
  if (!state.student) return;

  const s = state.student;
  const name = `${s.FirstName || ''} ${s.LastName || ''}`.trim() || '—';
  const studentNumber = s.StudentNumber || '—';
  const programmeLevel = s.ProgrammeLevel || '—';
  const department = s.DeptCode ? String(s.DeptCode) + ' — ' + (s.DeptName || '') : '—';
  const enrolmentYear = s.EnrolmentYear || '—';

  document.getElementById('studentName').textContent = name;
  document.getElementById('studentNum').textContent = studentNumber;
  document.getElementById('programmeLevel').textContent = programmeLevel;
  document.getElementById('department').textContent = department;
  document.getElementById('enrolmentYear').textContent = enrolmentYear;
}

function renderTranscriptTable() {
  const tbody = document.getElementById('transcriptTable');
  if (!tbody) return;

  if (!state.enrolments || !state.enrolments.length) {
    tbody.innerHTML =
      '<tr><td colspan="7" style="text-align: center; padding: 20px; color: #6b7280;">' +
      'No courses found for this student' + '</td></tr>';
    return;
  }

  // Build a map of enrolmentId -> grades for quick lookup
  const gradeMap = new Map();
  state.grades.forEach(function (g) {
    gradeMap.set(String(g.EnrolmentID), g);
  });

  // Build a map of CourseID -> Credits/Semester from enrolments
  const courseInfo = new Map();
  state.enrolments.forEach(function (e) {
    if (!courseInfo.has(e.CourseID)) {
      courseInfo.set(e.CourseID, {
        CourseCode: e.CourseCode || '—',
        CourseName: e.CourseName || '—',
        Credits: e.Credits || 0,
        Semester: e.Semester || '—'
      });
    }
  });

  let rows = '';
  let gpaNumerator = 0;
  let gpaDenominator = 0;

  state.enrolments.forEach(function (enrolment) {
    const course = courseInfo.get(enrolment.CourseID) || {};
    const grade = gradeMap.get(String(enrolment.EnrolmentID)) || {};

    const marksObtained = grade.MarksObtained !== undefined ? grade.MarksObtained : null;
    const gradeBand = grade.GradeBand || null;
    const gradePointValue = gradePoint(gradeBand);

    // GPA calculation: weighted average of grade points × credits
    gpaNumerator += gradePointValue * Number(course.Credits || 0);
    gpaDenominator += Number(course.Credits || 0);

    const status = enrolment.Status === 'Active' ? 'In Progress' : (enrolment.Status || '—');

    rows += (
      '<tr>' +
        '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;">' + escapeHtml(course.CourseCode) + '</td>' +
        '<td>' + escapeHtml(course.CourseName) + '</td>' +
        '<td style="text-align: right;">' + (Number(course.Credits || 0) || '—') + '</td>' +
        '<td style="text-align: center;">' + escapeHtml(course.Semester) + '</td>' +
        '<td>' + escapeHtml(gradeDisplay(gradeBand)) + '</td>' +
        '<td style="text-align: center;">' + (marksObtained !== null ? marksObtained : '—') + '</td>' +
        '<td style="text-align: center;">' + (gradePointValue.toFixed(2) || '—') + '</td>' +
        '<td>' + escapeHtml(status) + '</td>' +
      '</tr>'
    );
  });

  tbody.innerHTML = rows;

  // Render GPA
  renderGPA(gpaNumerator, gpaDenominator);
}

function renderGPA(numerator, denominator) {
  const gpaDisplay = document.getElementById('cumulativeGPA');
  const gpaScale = document.getElementById('gpaScale');

  if (denominator > 0) {
    const gpa = (numerator / denominator).toFixed(2);
    gpaDisplay.textContent = gpa;
    gpaScale.textContent = '/ 4.0';
  } else {
    gpaDisplay.textContent = '—';
    gpaScale.textContent = '/ 4.0';
  }
}

function renderNoStudent() {
  document.getElementById('transcriptArea').style.display = 'none';
  document.getElementById('noStudentMsg').style.display = 'block';
  document.getElementById('studentSelector').value = '';
}

function renderTranscript() {
  if (!state.student) return;

  document.getElementById('transcriptArea').style.display = 'block';
  document.getElementById('noStudentMsg').style.display = 'none';

  renderStudentHeader();
  renderTranscriptTable();
}

/* ------------------------------------------------------------------ */
/* GPA computation                                                        */

/* ------------------------------------------------------------------ */

function computeGPA() {
  let totalQualityPoints = 0;
  let totalCredits = 0;

  state.enrolments.forEach(function (enrolment) {
    const grade = state.grades.find(function (g) { return String(g.EnrolmentID) === String(enrolment.EnrolmentID); });
    const gp = gradePoint(grade ? grade.GradeBand : null);
    const credits = Number(enrolment.Credits || 0);

    if (credits > 0) {
      totalQualityPoints += gp * credits;
      totalCredits += credits;
    }
  });

  state.gpa = totalCredits > 0 ? (totalQualityPoints / totalCredits).toFixed(2) : '—';
  state.totalCredits = totalCredits;
}

/* ------------------------------------------------------------------ */
/* CSV Export                                                             */

/* ------------------------------------------------------------------ */

function exportCSV() {
  if (!state.student || !state.enrolments || !state.enrolments.length) {
    showToast('No transcript data to export', 'info');
    return;
  }

  // Build CSV headers
  const headers = ['StudentNumber', 'CourseCode', 'CourseName', 'Credits', 'Semester', 'Mark', 'GradePoint', 'Status'];

  // Build CSV rows
  const lines = [];

  // Header row
  lines.push(headers.map(function (h) {
    // Escape CSV: quote if contains comma, newline, or double-quote; double any double-quotes
    const text = String(h == null ? '' : h);
    return '"' + text.replace(/"/g, '""') + '"';
  }).join(','));

  // Data rows
  state.enrolments.forEach(function (enrolment) {
    const course = enrolment.CourseID ? state.enrolments.find(function (e) { return e.CourseID === enrolment.CourseID; }) : enrolment;
    const grade = state.grades.find(function (g) { return String(g.EnrolmentID) === String(enrolment.EnrolmentID); });

    const courseInfo = course || {};
    const marksObtained = grade ? (grade.MarksObtained !== undefined ? grade.MarksObtained : '') : '';
    const gradeBand = grade ? (grade.GradeBand || '') : '';
    const gradePointValue = gradePoint(gradeBand);

    const row = [
      escapeHtml(state.student.StudentNumber || ''),
      escapeHtml(courseInfo.CourseCode || ''),
      escapeHtml(courseInfo.CourseName || ''),
      escapeHtml(courseInfo.Credits || ''),
      escapeHtml(courseInfo.Semester || ''),
      escapeHtml(marksObtained),
      escapeHtml(gradePointValue.toFixed(2)),
      escapeHtml(enrolment.Status || '')
    ];

    lines.push(row.join(','));
  });

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'transcript.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () { URL.revokeObjectURL(url); }, 0);

  showToast('Transcript exported successfully', 'success');
}

/* ------------------------------------------------------------------ */
/* Print                                                                 */

/* ------------------------------------------------------------------ */

function printTranscript() {
  window.print();
}

/* ------------------------------------------------------------------ */
/* Student selector change                                                */

/* ------------------------------------------------------------------ */

function onStudentSelectorChange() {
  const selectedValue = document.getElementById('studentSelector').value;
  if (!selectedValue) {
    renderNoStudent();
    return;
  }
  state.studentId = Number(selectedValue);
  loadStudentTranscript(state.studentId);
}

/* ------------------------------------------------------------------ */
/* Load student transcript                                                */

/* ------------------------------------------------------------------ */

function loadStudentTranscript(studentId) {
  // Reset state
  state = {
    studentId: studentId,
    student: null,
    enrolments: [],
    grades: [],
    gpa: 0.0,
    totalCredits: 0,
    weightedSum: 0.0
  };

  // Show loading indication
  const transcriptArea = document.getElementById('transcriptArea');
  const noStudentMsg = document.getElementById('noStudentMsg');
  if (transcriptArea) transcriptArea.style.display = 'none';
  if (noStudentMsg) noStudentMsg.style.display = 'none';

  // Fetch student, enrolments, and grades in parallel
  Promise.allSettled([
    fetchStudent(studentId),
    fetchEnrolments(studentId),
    fetchStudentGrades(studentId)
  ]).then(function (results) {
    const [studentResult, enrolmentsResult, gradesResult] = results;

    if (studentResult.status === 'rejected') return;
    if (enrolmentsResult.status === 'rejected') return;
    if (gradesResult.status === 'rejected') return;

    // Student info should always succeed if we have the ID
    if (studentResult.value && studentResult.value !== '') {
      // Already stored in state by fetchStudent
    }

    // Enrolments
    if (enrolmentsResult.value) {
      // state.enrolments already populated by fetchEnrolments
    }

    // Grades
    if (gradesResult.value) {
      // state.grades already populated by fetchStudentGrades
    }

    // Compute GPA
    computeGPA();

    // Render
    renderTranscript();
  }).catch(function () {
    // Errors already surfaced via showToast in individual fetch functions
  });
}

/* ------------------------------------------------------------------ */
/* Init / DOMContentLoaded                                                */

/* ------------------------------------------------------------------ */

function init() {
  els = {
    studentSelector: document.getElementById('studentSelector')
  };

  // Check for studentId in the query string
  const urlParams = new URLSearchParams(window.location.search);
  const savedStudentId = urlParams.get('studentId');

  // If a studentId query param is provided, load that student directly
  if (savedStudentId && Number.isInteger(Number(savedStudentId)) && Number(savedStudentId) > 0) {
    state.studentId = Number(savedStudentId);
    loadStudentTranscript(state.studentId);
  } else {
    // Otherwise, fetch the student list and populate the selector
    loadStudentList();
  }

  // Student selector change handler
  if (els.studentSelector) {
    els.studentSelector.addEventListener('change', onStudentSelectorChange);
  }

  // Print button
  const printBtn = document.getElementById('printTranscriptBtn');
  if (printBtn) {
    printBtn.addEventListener('click', printTranscript);
  }

  // Export CSV button
  const exportBtn = document.getElementById('exportCSVBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportCSV);
  }
}

function loadStudentList() {
  return api.get('/api/students?status=Active').then(function (data) {
    const students = Array.isArray(data) ? data : (data && data.students ? data.students : []);

    const selector = document.getElementById('studentSelector');
    if (!selector) return;

    // Clear existing options (keep the first placeholder)
    selector.innerHTML = '<option value="">-- Select a student --</option>';

    students.forEach(function (student) {
      const option = document.createElement('option');
      option.value = student.StudentID || student.StudentId || '';
      option.textContent = `${student.StudentNumber || ''} ${student.FirstName || ''} ${student.LastName || ''}`.trim() || `Student ${option.value}`;
      selector.appendChild(option);
    });

    if (students.length === 0) {
      showToast('No active students found', 'warning');
    }
  }).catch(function (err) {
    showToast('Error loading student list: ' + (err.message || 'Unknown error'), 'error');
  });
}

/* ------------------------------------------------------------------ */
/* Expose init on window for DOMContentLoaded                            */

/* ------------------------------------------------------------------ */

window.initTranscript = init;