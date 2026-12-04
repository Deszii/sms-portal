/**
 * attendance.js — Attendance tracker for SMS Portal.
 * Depends on the shared globals: api, showToast (api.js).
 */

'use strict';

var state = {
  courses: [],
  attendance: [],
  filteredAttendance: [],
  studentNames: {}
};

var els = {};
var loadToken = 0;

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

function pad2(value) {
  return String(value).padStart(2, '0');
}

function todayISO() {
  var now = new Date();
  return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
}

/* ------------------------------------------------------------------ */
/• Courses                                                               */
/* ------------------------------------------------------------------ */

function populateCourseSelector() {
  if (!els.attendanceCourse) return;

  var options = '<option value="">Select a course</option>';
  state.courses.forEach(function (course) {
    var code = course.CourseCode || '—';
    var name = course.CourseName || '—';
    options += '<option value="' + course.CourseID + '">' + escapeHtml(code + ' — ' + name) + '</option>';
  });
  els.attendanceCourse.innerHTML = options;
}

/* ------------------------------------------------------------------ */
/• Attendance Rendering                                                   */
/* ------------------------------------------------------------------ */

function renderAttendanceHistory() {
  if (!els.attendanceHistory) return;

  if (!state.filteredAttendance || !state.filteredAttendance.length) {
    if (els.attendanceEmpty) {
      els.attendanceEmpty.style.display = 'block';
    }
    return;
  }

  if (els.attendanceEmpty) {
    els.attendanceEmpty.style.display = 'none';
  }

  var rows = state.filteredAttendance.map(function (record) {
    var studentName = state.studentNames[record.StudentID] || 'Unknown';
    var statusClass = 'badge--' + (record.Status === 'Present' ? 'success' : record.Status === 'Late' ? 'warning' : record.Status === 'Absent' ? 'danger' : 'info');
    var statusText = record.Status;

    return (
      '<div style="display: grid grid-template-columns: auto 1fr auto; gap: 12px; padding: 8px 0; border-bottom: 1px solid #f1f5f9;">' +
        '<div style="font-size: 13px; color: #374151;">' + escapeHtml(studentName) + '</div>' +
        '<div style="font-size: 13px; color: #64748b;">' + escapeHtml(record.SessionDate) + '</div>' +
        '<span class="badge ' + statusClass + '" style="font-size: 12px; padding: 4px 8px;">' + escapeHtml(statusText) + '</span>' +
      '</div>'
    );
  }).join('');

  els.attendanceHistory.innerHTML =
    '<div class="table-wrap">' +
    '<table class="data-table" style="min-width: 420px;">' +
    '<thead>' +
    '<tr>' +
    '<th style="width: 60%;">Student</th>' +
    '<th style="width: 25%;">Session Date</th>' +
    '<th style="width: 15%;">Status</th>' +
    '</tr>' +
    '</thead>' +
    '<tbody>' + rows + '</tbody>' +
    '</table>' +
    '</div>';
}

/* ------------------------------------------------------------------ */
/• API: fetch courses                                                     */
/* ------------------------------------------------------------------ */

function loadCourses() {
  var token = ++loadToken;
  if (els.attendanceCourse) els.attendanceCourse.innerHTML = '<option value="">Loading courses…</option>';

  return api.get('/api/courses').then(function (data) {
    if (token !== loadToken) return;

    state.courses = data && Array.isArray(data.courses) ? data.courses : [];
    populateCourseSelector();

    // Also populate the bulk record student selector
    if (els.attendanceStudentSelect) {
      var studentOptions = '';
      // We'll load students when a course is selected
      studentOptions = '<option value="">Select student</option>';
      els.attendanceStudentSelect.innerHTML = studentOptions;
    }

    // Load attendance history after courses are loaded
    filterAttendanceTable();

  }).catch(function () {
    if (token !== loadToken) return;
    state.courses = [];
    if (els.attendanceCourse) {
      els.attendanceCourse.innerHTML = '<option value="">Error loading courses</option>';
    }
    showToast('Unable to load courses', 'error');
  });
}

/* ------------------------------------------------------------------ */
/• API: fetch attendance history                                          */
/* ------------------------------------------------------------------ */

function loadAttendance(courseId, sessionDate) {
  var token = ++loadToken;
  var params = new URLSearchParams();
  if (courseId) params.set('courseId', courseId);
  if (sessionDate) params.set('sessionDate', sessionDate);

  if (els.attendanceHistory) {
    els.attendanceHistory.innerHTML = '<div style="padding: 20px; text-align: center;">Loading attendance…</div>';
  }

  return api.get('/api/attendance?' + params.toString()).then(function (data) {
    if (token !== loadToken) return;

    state.attendance = data && Array.isArray(data) ? data : [];
    // Build student name lookup
    state.studentNames = {};
    state.attendance.forEach(function (rec) {
      state.studentNames[rec.StudentID] = rec.StudentName || 'Student ID ' + rec.StudentID;
    });

    // Render the history table
    filterAttendanceTable();

  }).catch(function () {
    if (token !== loadToken) return;
    state.attendance = [];
    state.studentNames = {};
    if (els.attendanceHistory) {
      els.attendanceHistory.innerHTML =
        '<div class="empty-state" style="padding: 40px 24px; text-align: center;">' +
        '<p style="margin: 0; font-weight: 600; color: #374151;">Unable to load attendance</p>' +
        '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">Check your connection and try again.</p>' +
        '</div>';
    }
  });
}

/* ------------------------------------------------------------------ */
/• Filter / refresh attendance table                                      */
/* ------------------------------------------------------------------ */

function filterAttendanceTable() {
  var courseId = els.attendanceCourse ? Number(els.attendanceCourse.value) : null;
  var sessionDate = els.attendanceDate ? els.attendanceDate.value : null;

  state.filteredAttendance = state.attendance.filter(function (record) {
    var matchesCourse = !courseId || record.CourseID === courseId;
    var matchesDate = !sessionDate || record.SessionDate === sessionDate;
    return matchesCourse && matchesDate;
  });

  renderAttendanceHistory();
}

/* ------------------------------------------------------------------ */
/• Record attendance (open modal)                                          */
/* ------------------------------------------------------------------ */

function recordAttendance() {
  var courseId = els.attendanceCourse ? Number(els.attendanceCourse.value) : null;
  var studentId = els.attendanceStudentSelect ? Number(els.attendanceStudentSelect.value) : null;

  if (!courseId) {
    showToast('Please select a course first', 'error');
    return;
  }
  if (!studentId) {
    showToast('Please select a student', 'error');
    return;
  }

  // Get session date from the date input or use today
  var sessionDate = els.attendanceDate ? els.attendanceDate.value : todayISO();

  // Populate the modal form
  if (els.attendanceSessionDate2) els.attendanceSessionDate2.value = sessionDate;

  // Fetch student name for the modal
  api.get('/api/attendance?studentId=' + studentId + '&courseId=' + courseId).then(function (data) {
    // Just load to verify student exists
  }).catch(function () {
    // Ignore errors for name lookup
  });

  // Set modal title and show
  if (attendanceModalTitle) attendanceModalTitle.textContent = 'Record Attendance';
  if (attendanceSaveBtn) attendanceSaveBtn.textContent = 'Record Attendance';

  var modal = document.getElementById('attendanceModal');
  if (modal) {
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
}

/* ------------------------------------------------------------------ */
/• Save attendance (POST)                                                  */
/* ------------------------------------------------------------------ */

function saveAttendance(event) {
  if (event) event.preventDefault();

  clear attendanceFormError();

  var studentId = attendanceStudentSelect ? Number(attendanceStudentSelect.value) : null;
  var sessionDate = attendanceSessionDate2 ? attendanceSessionDate2.value : null;
  var status = attendanceStatusSelect ? attendanceStatusSelect.value : null;

  if (!studentId) {
    showFormError('Please select a student');
    return;
  }
  if (!sessionDate) {
    showFormError('Please select a session date');
    return;
  }
  if (!status) {
    showFormError('Please select a status');
    return;
  }

  api.post('/api/attendance', {
    studentId: studentId,
    courseId: els.attendanceCourse ? Number(els.attendanceCourse.value) : null,
    sessionDate: sessionDate,
    status: status
  }).then(function (data) {
    var message = data.message || 'Attendance recorded successfully';
    showToast(message, 'success');

    // Close modal
    closeAttendanceModal();

    // Refresh attendance history
    filterAttendanceTable();

  }).catch(function (err) {
    showToast('Failed to record attendance: ' + (err.message || 'Unknown error'), 'error');
  });
}

/* ------------------------------------------------------------------ */
/• Bulk Record Attendance                                                   */
/* ------------------------------------------------------------------ */

function bulkRecordAttendance() {
  var studentId = Number(bulkStudentId.value || '0');
  var status = bulkStatus.value;
  var sessionDate = bulkSessionDate.value || todayISO();

  if (!studentId) {
    showToast('Please enter a student ID', 'error');
    return;
  }
  if (!status) {
    showToast('Please select a status', 'error');
    return;
  }

  // If studentId is valid, try to record
  api.post('/api/attendance', {
    studentId: studentId,
    courseId: els.attendanceCourse ? Number(els.attendanceCourse.value) : null,
    sessionDate: sessionDate,
    status: status
  }).then(function (data) {
    var message = data.message || 'Attendance recorded successfully';
    showToast(message, 'success');

    closeAttendanceModal();
    filterAttendanceTable();
  }).catch(function (err) {
    showToast('Bulk record failed: ' + (err.message || 'Unknown error'), 'error');
  });
}

/* ------------------------------------------------------------------ */
/• CSV Export                                                              */
/* ------------------------------------------------------------------ */

function exportAttendanceCSV() {
  if (!state.attendance || !state.attendance.length) {
    showToast('No attendance records to export', 'info');
    return;
  }

  var headers = ['Student ID', 'Student Name', 'Course ID', 'Course Code', 'Session Date', 'Status'];

  var lines = state.attendance.map(function (record) {
    var studentName = state.studentNames[record.StudentID] || '—';
    var courseCode = '—';
    // Try to find course code
    var course = state.courses.find(function (c) { return c.CourseID === record.CourseID; });
    if (course) courseCode = course.CourseCode || '—';

    return [
      record.StudentID,
      studentName,
      record.CourseID,
      courseCode,
      record.SessionDate,
      record.Status
    ].map(csvCell).join(',');
  });

  var csv = '\uFEFF' + [headers.map(csvCell).join(',')].concat(lines).join('\r\n');
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = 'attendance.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () { URL.revokeObjectURL(url); }, 0);

  showToast('Exported ' + state.attendance.length + ' attendance record' + (state.attendance.length !== 1 ? 's' : ''), 'success');
}

/* ------------------------------------------------------------------ */
/• Init                                                                     */
/* ------------------------------------------------------------------ */

function bindEvents() {
  // Course selector change - reload attendance for selected course
  if (els.attendanceCourse) {
    els.attendanceCourse.addEventListener('change', function () {
      var courseId = Number(this.value);
      filterAttendanceTable();
      // When course changes, reload student selector for bulk record
      if (els.bulkStudentId) {
        // Student list would be populated from the course enrolments
      }
    });
  }

  // Date picker change
  if (els.attendanceDate) {
    els.attendanceDate.addEventListener('change', filterAttendanceTable);
  }

  // Status filter change
  if (els.attendanceStatus) {
    els.attendanceStatus.addEventListener('change', filterAttendanceTable);
  }
}

function init() {
  els = {
    attendanceCourse: document.getElementById('attendanceCourse'),
    attendanceDate: document.getElementById('attendanceDate'),
    attendanceStatus: document.getElementById('attendanceStatus'),
    bulkStudentId: document.getElementById('bulkStudentId'),
    bulkStatus: document.getElementById('bulkStatus'),
    bulkSessionDate: document.getElementById('bulkSessionDate'),
    attendanceHistory: document.getElementById('attendanceHistory'),
  };

  bindEvents();

  // Initial load
  loadCourses();
}

/* ------------------------------------------------------------------ */
/* Global exposure                                                            */
/* ------------------------------------------------------------------ */

window.recordAttendance = recordAttendance;
window.saveAttendance = saveAttendance;
window.bulkRecordAttendance = bulkRecordAttendance;
window.exportAttendanceCSV = exportAttendanceCSV;
document.addEventListener('DOMContentLoaded', init);