/**
 * courses.js — course list with capacity bars, enrol student modal, CSV export.
 * Depends on the shared globals: api, showToast (api.js).
 */

'use strict';

var state = {
  page: 1,
  limit: 10,
  courses: [],
  total: 0,
  pages: 1,
  departments: [],
  students: []
};

var loadToken = 0;
var els = {};

/* ------------------------------------------------------------------ */
/* Helpers                                                               */
/* ------------------------------------------------------------------ */

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNumber(value) {
  var number = Number(value);
  if (!isFinite(number)) return '0';
  return number.toLocaleString('en-GB');
}

/* ------------------------------------------------------------------ */
/* Departments                                                             */
/* ------------------------------------------------------------------ */

function populateDepartmentOptions() {
  if (!els.filterDept && !els.fieldDept) return;

  var departments = state.departments;

  if (els.filterDept) {
    var filterOptions = '<option value="">All Departments</option>';
    departments.forEach(function (department) {
      var id = department && department.DepartmentID != null ? String(department.DepartmentID) : '';
      var label = department.DeptCode ? String(department.DeptCode) : '';
      var name = department.DeptName ? String(department.DeptName) : '';
      filterOptions += '<option value="' + escapeHtml(id) + '">' +
        (label && name ? escapeHtml(label + ' — ' + name) : escapeHtml(name || label)) + '</option>';
    });
    els.filterDept.innerHTML = filterOptions;
    els.filterDept.value = state.departmentId || '';
  }

  if (els.fieldDept) {
    var current = els.fieldDept.value;
    var modalOptions = '<option value="">Select department</option>';
    departments.forEach(function (department) {
      var id = department && department.DepartmentID != null ? String(department.DepartmentID) : '';
      var label = department.DeptCode ? String(department.DeptCode) : '';
      var name = department.DeptName ? String(department.DeptName) : '';
      modalOptions += '<option value="' + escapeHtml(id) + '">' +
        (label && name ? escapeHtml(label + ' — ' + name) : escapeHtml(name || label)) + '</option>';
    });
    els.fieldDept.innerHTML = modalOptions;
    els.fieldDept.value = current;
  }
}

function loadDepartments() {
  return api.get('/departments').then(function (departments) {
    state.departments = Array.isArray(departments) ? departments : [];
    populateDepartmentOptions();
  }).catch(function () {
    state.departments = [];
    populateDepartmentOptions();
  });
}

/* ------------------------------------------------------------------ */
/* Students (for enrolment modal)                                           */
/* ------------------------------------------------------------------ */

function populateStudentOptions() {
  if (!els.enrolStudentSelect) return;
  var options = '<option value="">Select student</option>';
  state.students.forEach(function (student) {
    var firstName = student.FirstName || '';
    var lastName = student.LastName || '';
    var fullName = (firstName + ' ' + lastName).trim() || 'Unknown';
    options += '<option value="' + (student.StudentID || '') + '">' +
      escapeHtml(fullName) + ' (' + (student.StudentNumber || '') + ')' + '</option>';
  });
  els.enrolStudentSelect.innerHTML = options;
}

function loadStudentsActive() {
  return api.get('/students?status=Active').then(function (students) {
    state.students = Array.isArray(students) ? students : [];
    populateStudentOptions();
  }).catch(function () {
    state.students = [];
    populateStudentOptions();
  });
}

/* ------------------------------------------------------------------ */
/• Courses list rendering                                                   */
/* ------------------------------------------------------------------ */

function renderEmpty(message, hint) {
  if (!els.coursesTable) return;
  els.coursesTable.innerHTML =
    '<div class="empty-state" style="padding: 48px 24px; text-align: center;">' +
    '<div style="font-size: 36px; line-height: 1; margin-bottom: 12px;" aria-hidden="true">📚</div>' +
    '<p style="margin: 0; font-size: 16px; font-weight: 600; color: #374151;">' + escapeHtml(message) + '</p>' +
    (hint ? '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">' + escapeHtml(hint) + '</p>' : '') +
    '</div>';
}

function capacityBar(percent, max, enrolled) {
  var p = Math.max(0, Math.min(100, Number(percent)));
  var colorClass;
  if (p < 70) colorClass = 'capacity--green';
  else if (p <= 85) colorClass = 'capacity--orange';
  else colorClass = 'capacity--red';
  return '<div class="capacity-bar ' + colorClass +
    '" style="width:' + p + '%;" ' +
    'aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + enrolled + '">' +
    '</div> <span style="font-size: 0.875rem; margin-left: 8px;">' + enrolled + '/' + max + '</span>';
}

function renderCourses() {
  if (!els.coursesTable) return;

  if (!state.courses.length) {
    renderEmpty('No courses found', 'Click "Add Course" to create one.');
    if (els.pagination) els.pagination.innerHTML = '';
    return;
  }

  var rows = state.courses.map(function (course) {
    var code = course.CourseCode || '—';
    var name = course.CourseName || '—';
    var dept = course.DeptCode || '—';
    if (course.DeptName) dept += ' — ' + escapeHtml(course.DeptName);
    var max = course.MaxStudents || 0;
    var enrolled = course.EnrolledCount || 0;
    var percent = max > 0 ? (enrolled / max * 100).toFixed(1) : 0;
    var capHtml = capacityBar(percent, max, enrolled);

    var isActive = course.IsActive !== false;
    var statusClass = isActive ? 'badge--success' : 'badge--danger';
    var statusText = isActive ? 'Active' : 'Inactive';

    var actionsBtn = '';
    if (isActive && max > enrolled) {
      actionsBtn = '<button type="button" class="btn btn--ghost btn--sm" onclick="openEnrolmentModal(' + course.CourseID + ')">Enrol Student</button>';
    }

    return (
      '<tr>' +
      '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;">' + code + '</td>' +
      '<td>' + name + '</td>' +
      '<td>' + dept + '</td>' +
      '<td>' + capHtml + '</td>' +
      '<td><span class="badge ' + statusClass + '">' + statusText + '</span></td>' +
      '<td style="text-align: right;">' + actionsBtn + '</td>' +
      '</tr>'
    );
  }).join('');

  els.coursesTable.innerHTML =
    '<div class="table-wrap">' +
    '<table class="data-table">' +
    '<thead>' +
    '<tr>' +
    '<th>Course Code</th>' +
    '<th>Course Name</th>' +
    '<th>Department</th>' +
    '<th>Capacity/Enrolment</th>' +
    '<th>Status</th>' +
    '<th style="text-align: right;">Actions</th>' +
    '</tr>' +
    '</thead>' +
    '<tbody>' + rows + '</tbody>' +
    '</table>' +
    '</div>';

  if (els.pagination && state.pages > 1) {
    renderPagination();
  }
}

/* ------------------------------------------------------------------ */
/* Modal                                                                     */
/* ------------------------------------------------------------------ */

function openEnrolmentModal(courseId) {
  // Populate course info
  if (els.enrolCourseSelect) {
    var course = state.courses.find(function (c) { return c.CourseID === courseId; });
    if (course) {
      els.enrolCourseSelect.value = course.CourseID;
      els.enrolCourseSelect.disabled = false;
      var max = course.MaxStudents || 0;
      var enrolled = course.EnrolledCount || 0;
      if (els.enrolCapacity) {
        els.enrolCapacity.innerHTML = '<option value="' + max + '">' + max + '</option>';
      }
    }
  }

  // Load active students
  loadStudentsActive().then(function () {
    if (els.enrolStudentSelect) {
      var firstOption = els.enrolStudentSelect.options[0];
      if (firstOption) firstOption.selected = true;
    }
  });

  var modal = document.getElementById('enrolmentModal');
  if (!modal) return;
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}

function closeEnrolmentModal() {
  var modal = document.getElementById('enrolmentModal');
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  if (document.getElementById('enrolmentForm')) document.getElementById('enrolmentForm').reset();
}

function saveEnrolment(event) {
  if (event) event.preventDefault();

  var studentId = els.enrolStudentSelect ? Number(els.enrolStudentSelect.value) : null;
  var courseId = els.enrolCourseSelect ? Number(els.enrolCourseSelect.value) : null;
  var academicYear = (els.enrolAcademicYear || {}).value || '2024/2025';
  var semester = Number(els.enrolSemester || 1);

  if (!studentId || !courseId) {
    showToast('Please select a student and a course', 'error');
    return;
  }

  var saveBtn = document.getElementById('enrolSubmitBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Enrolling…';
  }

  api.post('/api/enrolments', {
    StudentID: studentId,
    CourseID: courseId,
    AcademicYear: academicYear,
    Semester: semester
  }).then(function () {
    showToast('Student enrolled successfully', 'success');
    closeEnrolmentModal();
    loadCourses();
  }).catch(function (error) {
    showToast(error || 'Enrolment failed', 'error');
  }).finally(function () {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Enrol Student';
    }
  });
}

/* ------------------------------------------------------------------ */
/• CSV Export (stub)                                         */
/* ------------------------------------------------------------------ */

function exportCoursesCSV() {
  showToast('CSV export coming soon', 'info');
}

/* ------------------------------------------------------------------ */
/* Pagination                                                               */
/* ------------------------------------------------------------------ */

function paginationItems(current, total) {
  if (total <= 7) {
    var all = [];
    for (var i = 1; i <= total; i++) all.push(i);
    return all;
  }

  var pages = {};
  [1, total, current - 1, current, current + 1].forEach(function (page) {
    if (page >= 1 && page <= total) pages[page] = true;
  });
  if (current <= 3) {
    [2, 3, 4].forEach(function (page) { pages[page] = true; });
  }
  if (current >= total - 2) {
    [total - 1, total - 2, total - 3].forEach(function (page) { pages[page] = true; });
  }

  var sorted = Object.keys(pages).map(Number).sort(function (a, b) { return a - b; });
  var items = [];
  for (var index = 0; index < sorted.length; index++) {
    if (index > 0 && sorted[index] - sorted[index - 1] > 1) items.push('…');
    items.push(sorted[index]);
  }
  return items;
}

function renderPagination() {
  if (!els.pagination) return;
  if (state.total === 0 || state.pages <= 1) {
    els.pagination.innerHTML = '';
    return;
  }

  var pageButtons = paginationItems(state.page, state.pages).map(function (item) {
    if (item === '…') {
      return '<span style="padding: 0 6px; color: #6b7280;" aria-hidden="true">…</span>';
    }
    var active = item === state.page;
    return '<button type="button" class="btn ' + (active ? 'btn--primary' : 'btn--ghost') + ' btn--sm" ' +
      'data-page="' + item + '"' + (active ? ' aria-current="page"' : '') + '>' + item + '</button>';
  }).join('');

  els.pagination.innerHTML =
    '<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">' +
    '<span style="font-size: 13px; color: #6b7280;">Page ' + state.page + ' of ' + state.pages + '</span>' +
    '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">' +
    '<button type="button" class="btn btn--ghost btn--sm" data-page="' + (state.page - 1) + '"' +
      (state.page <= 1 ? ' disabled' : '') + '>Previous</button>' +
    pageButtons +
    '<button type="button" class="btn btn--ghost btn--sm" data-page="' + (state.page + 1) + '"' +
      (state.page >= state.pages ? ' disabled' : '') + '>Next</button>' +
    '</div>' +
    '</div>';
}

function goToPage(page) {
  var next = Number(page);
  if (!Number.isInteger(next) || next < 1 || next > state.pages || next === state.page) return;
  state.page = next;
  loadCourses();
  if (els.coursesTable && typeof els.coursesTable.scrollIntoView === 'function') {
    els.coursesTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/* ------------------------------------------------------------------ */
/* API: load courses                                                       */
/* ------------------------------------------------------------------ */

function loadCourses() {
  var token = ++loadToken;
  if (els.coursesTable) els.coursesTable.innerHTML = '<div style="padding: 20px; text-align: center;">Loading courses…</div>';

  var params = new URLSearchParams();
  params.set('page', String(state.page));
  params.set('limit', String(state.limit));

  return api.get('/api/courses?' + params.toString()).then(function (data) {
    if (token !== loadToken) return;

    state.courses = data && Array.isArray(data.courses) ? data.courses : [];
    state.total = data && Number.isFinite(Number(data.total)) ? Number(data.total) : state.courses.length;
    state.pages = data && Number.isFinite(Number(data.pages)) ? Math.max(1, Number(data.pages)) : 1;
    if (data && Number.isFinite(Number(data.page))) {
      state.page = Math.min(Math.max(1, Number(data.page)), state.pages);
    }

    renderCourses();

    // Re-build enrolment modal capacity after course data loads
    if (els.enrolCapacity) {
      var course = state.courses.find(function (c) { return c.CourseID !== undefined; });
      if (course && els.enrolCourseSelect && els.enrolCourseSelect.value) {
        var max = course.MaxStudents || 0;
        var enrolled = course.EnrolledCount || 0;
        els.enrolCapacity.innerHTML = '<option value="' + max + '">' + max + '</option>';
      }
    }

  }).catch(function () {
    if (token !== loadToken) return;
    state.courses = [];
    state.total = 0;
    state.pages = 1;
    if (els.coursesTable) {
      els.coursesTable.innerHTML =
        '<div class="empty-state" style="padding: 40px 24px; text-align: center;">' +
        '<p style="margin: 0; font-weight: 600; color: #374151;">Unable to load courses</p>' +
        '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">Check your connection and try again.</p>' +
        '<button type="button" class="btn btn--ghost" style="margin-top: 16px;" onclick="loadCourses()">Retry</button>' +
        '</div>';
    }
  });
}

/* ------------------------------------------------------------------ */
/* Init                                                                     */
/* ------------------------------------------------------------------ */

function bindEvents() {
  // Pagination
  if (els.pagination) {
    els.pagination.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('button[data-page]') : null;
      if (!button || button.disabled) return;
      goToPage(Number(button.getAttribute('data-page')));
    });
  }

  // Add Course button
  if (els.addCourseBtn) {
    els.addCourseBtn.addEventListener('click', function () {
      openAddCourseModal();
    });
  }

  // Export CSV
  if (els.exportCsvBtn) {
    els.exportCsvBtn.addEventListener('click', function () {
      exportCoursesCSV();
    });
  }

  // Enrolment modal
  var modal = document.getElementById('enrolmentModal');
  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeEnrolmentModal();
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var dialog = document.getElementById('enrolmentModal');
    if (dialog && dialog.classList.contains('active')) closeEnrolmentModal();
  });
}

// Add Course Modal
function openAddCourseModal() {
  // Fetch departments for the modal
  loadDepartments().then(function () {
    // Populate department select
    var deptSelect = document.getElementById('addDepartment');
    if (els.departments && els.departments.length > 0) {
      els.departments.forEach(function (dept) {
        var option = document.createElement('option');
        option.value = dept.DepartmentID;
        option.textContent = dept.DeptCode + ' - ' + dept.DeptName;
        deptSelect.appendChild(option);
      });
    }
    // Show modal
    var modal = document.getElementById('addCourseModal');
    if (modal) {
      modal.classList.add('active');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
    }
  });
}

function closeAddCourseModal() {
  var modal = document.getElementById('addCourseModal');
  if (modal) {
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }
}

function submitAddCourse() {
  var courseCode = document.getElementById('addCourseCode').value.trim();
  var courseName = document.getElementById('addCourseName').value.trim();
  var departmentId = document.getElementById('addDepartment').value;
  var level = document.getElementById('addLevel').value;
  var semester = document.getElementById('addSemester').value;
  var maxStudents = document.getElementById('addMaxStudents').value;

  if (!courseCode || !courseName || !departmentId) {
    showToast('Please fill in all required fields', 'error');
    return;
  }

  api.post('/api/courses', {
    CourseCode: courseCode,
    CourseName: courseName,
    DepartmentID: Number(departmentId),
    Level: level ? Number(level) : 1,
    Semester: semester || '1',
    MaxStudents: Number(maxStudents) || 50
  }).then(function (result) {
    showToast('Course added successfully (CourseID: ' + result.CourseID + ')', 'success');
    closeAddCourseModal();
    loadCourses();
  }).catch(function (err) {
    showToast('Failed to add course: ' + (err.message || 'Unknown error'), 'error');
  });
}

// 
function init() {
  els.coursesTable = document.getElementById('coursesTable');
  els.pagination = document.getElementById('pagination');
  els.addCourseBtn = document.getElementById('addCourseBtn');
  els.exportCsvBtn = document.getElementById('exportCsvBtn');
  els.enrolStudentSelect = document.getElementById('enrolStudentSelect');
  els.enrolCourseSelect = document.getElementById('enrolCourseSelect');
  els.enrolAcademicYear = document.getElementById('enrolAcademicYear');
  els.enrolSemester = document.getElementById('enrolSemester');
  els.enrolStatus = document.getElementById('enrolStatus');
  els.enrolCapacity = document.getElementById('enrolCapacity');
  els.enrolSubmitBtn = document.getElementById('enrolSubmitBtn');

  bindEvents();
  loadDepartments();
  loadStudentsActive();
  loadCourses();
}

document.addEventListener('DOMContentLoaded', init);