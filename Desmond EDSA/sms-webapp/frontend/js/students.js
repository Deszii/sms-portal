/**
 * students.js — student list, filters, pagination, add/edit modal and CSV export.
 * Depends on the shared globals: api, showToast (api.js/auth.js).
 */

var state = {
  page: 1,
  limit: 15,
  search: '',
  departmentId: '',
  level: '',
  status: 'Active',
  total: 0,
  pages: 1,
  students: [],
  departments: [],
  editingId: null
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

function debounce(fn, delay) {
  var timer = null;
  return function () {
    var args = arguments;
    var context = this;
    clearTimeout(timer);
    timer = setTimeout(function () {
      fn.apply(context, args);
    }, delay);
  };
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function todayISO() {
  var now = new Date();
  return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
}

function toDateInput(value) {
  if (!value) return '';
  var text = String(value);
  var match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  var date = new Date(value);
  if (isNaN(date.getTime())) return '';
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

function formatNumber(value) {
  var number = Number(value);
  if (!isFinite(number)) return '0';
  return number.toLocaleString('en-GB');
}

function setText(id, text) {
  var node = document.getElementById(id);
  if (node) node.textContent = text;
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

function programmeBadge(level) {
  var value = level == null || level === '' ? '—' : String(level);
  var modifiers = {
    BSc: 'badge--info',
    MSc: 'badge--purple',
    PhD: 'badge--warning',
    Foundation: 'badge--success'
  };
  var modifier = modifiers[value] || 'badge--info';
  return '<span class="badge ' + modifier + '">' + escapeHtml(value) + '</span>';
}

function statusBadge(status) {
  var value = status == null || status === '' ? 'Unknown' : String(status);
  var modifiers = {
    Active: 'badge--success',
    Graduated: 'badge--info',
    Suspended: 'badge--danger',
    Withdrawn: 'badge--warning'
  };
  var modifier = modifiers[value] || 'badge--warning';
  return '<span class="badge ' + modifier + '">' + escapeHtml(value) + '</span>';
}

/* ------------------------------------------------------------------ */
/* Departments                                                         */
/* ------------------------------------------------------------------ */

function departmentLabel(department) {
  if (!department) return '';
  var code = department.DeptCode ? String(department.DeptCode) : '';
  var name = department.DeptName ? String(department.DeptName) : '';
  if (code && name) return code + ' — ' + name;
  return name || code;
}

function populateDepartmentOptions() {
  if (els.filterDept) {
    var filterOptions = '<option value="">All Departments</option>';
    state.departments.forEach(function (department) {
      var id = department && department.DepartmentID != null ? String(department.DepartmentID) : '';
      filterOptions += '<option value="' + escapeHtml(id) + '">' + escapeHtml(departmentLabel(department)) + '</option>';
    });
    els.filterDept.innerHTML = filterOptions;
    els.filterDept.value = state.departmentId;
  }

  if (els.fieldDept) {
    var current = els.fieldDept.value;
    var modalOptions = '<option value="">Select department</option>';
    state.departments.forEach(function (department) {
      var id = department && department.DepartmentID != null ? String(department.DepartmentID) : '';
      modalOptions += '<option value="' + escapeHtml(id) + '">' + escapeHtml(departmentLabel(department)) + '</option>';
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
    // api.js already surfaced the error; keep the placeholder options.
    state.departments = [];
    populateDepartmentOptions();
  });
}

/* ------------------------------------------------------------------ */
/* Students list                                                       */
/* ------------------------------------------------------------------ */

function renderLoading() {
  if (!els.studentsTable) return;
  var rows = '';
  for (var i = 0; i < 7; i++) {
    rows +=
      '<div style="display: flex; gap: 16px; align-items: center; padding: 15px 20px; border-bottom: 1px solid #f1f5f9;">' +
        '<div class="skeleton-loader" style="height: 14px; width: 80px; flex: 0 0 80px;"></div>' +
        '<div class="skeleton-loader" style="height: 14px; flex: 2;"></div>' +
        '<div class="skeleton-loader" style="height: 14px; width: 70px; flex: 0 0 70px;"></div>' +
        '<div class="skeleton-loader" style="height: 14px; width: 60px; flex: 0 0 60px;"></div>' +
        '<div class="skeleton-loader" style="height: 14px; width: 70px; flex: 0 0 70px;"></div>' +
        '<div class="skeleton-loader" style="height: 14px; width: 130px; flex: 0 0 130px;"></div>' +
      '</div>';
  }
  els.studentsTable.innerHTML = '<div style="padding: 8px 0;" aria-busy="true">' + rows + '</div>';
}

function renderEmpty(message, hint, showAdd) {
  if (!els.studentsTable) return;
  els.studentsTable.innerHTML =
    '<div class="empty-state" style="padding: 48px 24px; text-align: center;">' +
      '<div style="font-size: 36px; line-height: 1; margin-bottom: 12px;" aria-hidden="true">🎓</div>' +
      '<p style="margin: 0; font-size: 16px; font-weight: 600; color: #374151;">' + escapeHtml(message) + '</p>' +
      (hint ? '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">' + escapeHtml(hint) + '</p>' : '') +
      (showAdd
        ? '<button type="button" class="btn btn--primary" style="margin-top: 18px;" onclick="openAddStudentModal()">+ Add Student</button>'
        : '') +
    '</div>';
}

function renderStudents() {
  if (!els.studentsTable) return;

  if (!state.students.length) {
    renderEmpty('No students found', 'Try adjusting your filters or add a new student.', true);
    return;
  }

  var rows = state.students.map(function (student) {
    var firstName = student.FirstName ? escapeHtml(student.FirstName) : '';
    var lastName = student.LastName ? escapeHtml(student.LastName) : '';
    var fullName = (firstName + ' ' + lastName).trim() || 'Unknown student';
    var email = student.Email
      ? '<div style="font-size: 12px; color: #6b7280;">' + escapeHtml(student.Email) + '</div>'
      : '';
    var studentNumber = escapeHtml(student.StudentNumber || '—');
    var department = escapeHtml(student.DeptCode || '—');
    var id = Number(student.StudentID);
    var actionId = Number.isFinite(id) && id > 0 ? id : 0;

    return (
      '<tr>' +
        '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;">' + studentNumber + '</td>' +
        '<td>' +
          '<div style="font-weight: 600;">' + fullName + '</div>' +
          email +
        '</td>' +
        '<td>' + programmeBadge(student.ProgrammeLevel) + '</td>' +
        '<td>' + department + '</td>' +
        '<td>' + statusBadge(student.Status) + '</td>' +
        '<td>' +
          '<div style="display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;">' +
            '<button type="button" class="btn btn--ghost btn--sm" onclick="openEditStudent(' + actionId + ')">Edit</button>' +
            '<button type="button" class="btn btn--ghost btn--sm" onclick="viewTranscript(' + actionId + ')">Transcript</button>' +
          '</div>' +
        '</td>' +
      '</tr>'
    );
  }).join('');

  els.studentsTable.innerHTML =
    '<div class="table-wrap">' +
      '<table class="data-table">' +
        '<thead>' +
          '<tr>' +
            '<th>Student #</th>' +
            '<th>Name</th>' +
            '<th>Programme</th>' +
            '<th>Department</th>' +
            '<th>Status</th>' +
            '<th style="text-align: right;">Actions</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';
}

function renderCount() {
  if (!els.studentCount) return;
  if (state.total === 0) {
    els.studentCount.textContent = 'No students';
    return;
  }
  var start = (state.page - 1) * state.limit + 1;
  var end = Math.min(state.page * state.limit, state.total);
  els.studentCount.textContent =
    'Showing ' + formatNumber(start) + '–' + formatNumber(end) + ' of ' + formatNumber(state.total) +
    (state.total === 1 ? ' student' : ' students');
}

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

function loadStudents() {
  var token = ++loadToken;
  renderLoading();
  if (els.studentCount) els.studentCount.textContent = 'Loading students…';
  if (els.pagination) els.pagination.innerHTML = '';

  var params = new URLSearchParams();
  params.set('page', String(state.page));
  params.set('limit', String(state.limit));
  if (state.search) params.set('search', state.search);
  if (state.departmentId) params.set('departmentId', state.departmentId);
  if (state.level) params.set('level', state.level);
  if (state.status) params.set('status', state.status);

  return api.get('/students?' + params.toString()).then(function (data) {
    if (token !== loadToken) return;

    var students = data && Array.isArray(data.students) ? data.students : [];
    state.students = students;
    state.total = data && Number.isFinite(Number(data.total)) ? Number(data.total) : students.length;
    state.pages = data && Number.isFinite(Number(data.pages)) ? Math.max(1, Number(data.pages)) : 1;
    if (data && Number.isFinite(Number(data.page))) {
      state.page = Math.min(Math.max(1, Number(data.page)), state.pages);
    }

    renderStudents();
    renderCount();
    renderPagination();
  }).catch(function () {
    if (token !== loadToken) return;
    state.students = [];
    state.total = 0;
    state.pages = 1;
    if (els.studentCount) els.studentCount.textContent = 'Unable to load students';
    if (els.pagination) els.pagination.innerHTML = '';
    if (els.studentsTable) {
      els.studentsTable.innerHTML =
        '<div class="empty-state" style="padding: 40px 24px; text-align: center;">' +
          '<p style="margin: 0; font-weight: 600; color: #374151;">Unable to load students</p>' +
          '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">Check your connection and try again.</p>' +
          '<button type="button" class="btn btn--ghost" style="margin-top: 16px;" onclick="loadStudents()">Retry</button>' +
        '</div>';
    }
  });
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

function openModal() {
  var modal = document.getElementById('studentModal');
  if (!modal) return;
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  var firstField = document.getElementById('fieldFirstName');
  if (firstField && typeof firstField.focus === 'function') {
    window.requestAnimationFrame(function () { firstField.focus(); });
  }
}

function closeModal() {
  var modal = document.getElementById('studentModal');
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}

function setFieldValue(id, value) {
  var field = document.getElementById(id);
  if (!field) return;
  field.value = value == null ? '' : String(value);
}

function clearFormError() {
  var box = document.getElementById('formError');
  if (!box) return;
  box.textContent = '';
  box.style.display = 'none';
}

function showFormError(message) {
  var box = document.getElementById('formError');
  if (!box) return;
  box.textContent = message;
  box.style.display = 'block';
  var invalid = document.querySelector('#studentForm .form-control:invalid');
  if (invalid && typeof invalid.focus === 'function') invalid.focus();
}

function resetSaveButton() {
  var saveBtn = document.getElementById('saveBtn');
  if (!saveBtn) return;
  saveBtn.disabled = false;
  saveBtn.textContent = state.editingId ? 'Save Changes' : 'Save Student';
}

function openAddStudentModal() {
  var form = document.getElementById('studentForm');
  state.editingId = null;
  if (form) form.reset();
  clearFormError();
  setText('modalTitle', 'Add New Student');
  setFieldValue('fieldYear', new Date().getFullYear());
  setFieldValue('fieldDept', '');
  setFieldValue('fieldLevel', '');
  setFieldValue('fieldGender', '');
  resetSaveButton();
  openModal();
}

function openEditStudent(id) {
  var studentId = Number(id);
  if (!Number.isInteger(studentId) || studentId <= 0) return;

  state.editingId = studentId;
  var form = document.getElementById('studentForm');
  if (form) form.reset();
  clearFormError();
  setText('modalTitle', 'Edit Student');

  var saveBtn = document.getElementById('saveBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Loading…';
  }
  openModal();

  api.get('/students/' + studentId).then(function (student) {
    if (state.editingId !== studentId) return;
    student = student || {};
    setFieldValue('fieldFirstName', student.FirstName);
    setFieldValue('fieldLastName', student.LastName);
    setFieldValue('fieldStudentNumber', student.StudentNumber);
    setFieldValue('fieldDateOfBirth', toDateInput(student.DateOfBirth));
    setFieldValue('fieldGender', student.Gender || '');
    setFieldValue('fieldEmail', student.Email);
    setFieldValue('fieldPhone', student.Phone);
    setFieldValue('fieldDept', student.DepartmentID != null ? String(student.DepartmentID) : '');
    setFieldValue('fieldLevel', student.ProgrammeLevel || '');
    setFieldValue('fieldYear', student.EnrolmentYear != null ? String(student.EnrolmentYear) : new Date().getFullYear());
    setFieldValue('fieldAddress', student.Address);

    var saveButton = document.getElementById('saveBtn');
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = 'Save Changes';
    }
  }).catch(function () {
    // api.js already surfaced the error.
    if (state.editingId === studentId) closeStudentModal();
  });
}

function closeStudentModal() {
  closeModal();
  state.editingId = null;
  var form = document.getElementById('studentForm');
  if (form) form.reset();
  clearFormError();
  resetSaveButton();
}

function collectStudent() {
  function value(id) {
    var field = document.getElementById(id);
    return field ? field.value.trim() : '';
  }

  var departmentId = Number(value('fieldDept'));
  var enrolmentYear = Number(value('fieldYear'));

  return {
    StudentNumber: value('fieldStudentNumber'),
    FirstName: value('fieldFirstName'),
    LastName: value('fieldLastName'),
    DateOfBirth: value('fieldDateOfBirth'),
    Gender: value('fieldGender'),
    Email: value('fieldEmail'),
    Phone: value('fieldPhone'),
    DepartmentID: isFinite(departmentId) && departmentId > 0 ? departmentId : null,
    ProgrammeLevel: value('fieldLevel'),
    EnrolmentYear: isFinite(enrolmentYear) && enrolmentYear > 0 ? enrolmentYear : null,
    Address: value('fieldAddress')
  };
}

function validateStudent(student) {
  if (!student.FirstName) return 'First name is required.';
  if (!student.LastName) return 'Last name is required.';
  if (!student.StudentNumber) return 'Student number is required.';
  if (!student.DateOfBirth) return 'Date of birth is required.';
  if (!student.Gender) return 'Please select a gender.';
  if (!student.Email) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.Email)) return 'Enter a valid email address.';
  if (!student.DepartmentID) return 'Please select a department.';
  if (!student.ProgrammeLevel) return 'Please select a programme.';
  if (!student.EnrolmentYear || student.EnrolmentYear < 2000 || student.EnrolmentYear > 2100) {
    return 'Enter a valid enrolment year.';
  }
  return '';
}

function saveStudent(event) {
  if (event) event.preventDefault();
  clearFormError();

  var student = collectStudent();
  var error = validateStudent(student);
  if (error) {
    showFormError(error);
    return;
  }

  var editingId = state.editingId;
  var saveBtn = document.getElementById('saveBtn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
  }

  var request = editingId
    ? api.put('/students/' + editingId, student)
    : api.post('/students', student);

  request.then(function () {
    closeStudentModal();
    showToast(editingId ? 'Student updated successfully' : 'Student added successfully', 'success');
    if (!editingId) state.page = 1;
    return loadStudents();
  }).catch(function () {
    // api.js already surfaced the error; let the user fix the form and retry.
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = editingId ? 'Save Changes' : 'Save Student';
    }
  });
}

/* ------------------------------------------------------------------ */
/* Pagination, export, transcript                                      */
/* ------------------------------------------------------------------ */

function goToPage(page) {
  var next = Number(page);
  if (!Number.isInteger(next) || next < 1 || next > state.pages || next === state.page) return;
  state.page = next;
  loadStudents();
  if (els.studentsTable && typeof els.studentsTable.scrollIntoView === 'function') {
    els.studentsTable.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function csvCell(value) {
  var text = value == null ? '' : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

function exportStudents() {
  if (!state.students.length) {
    showToast('No students to export', 'info');
    return;
  }

  var headers = [
    'Student Number', 'First Name', 'Last Name', 'Date of Birth', 'Gender',
    'Email', 'Phone', 'Department', 'Programme', 'Enrolment Year', 'Status', 'Address'
  ];

  var lines = state.students.map(function (student) {
    return [
      student.StudentNumber,
      student.FirstName,
      student.LastName,
      toDateInput(student.DateOfBirth),
      student.Gender,
      student.Email,
      student.Phone,
      student.DeptCode,
      student.ProgrammeLevel,
      student.EnrolmentYear,
      student.Status,
      student.Address
    ].map(csvCell).join(',');
  });

  var csv = '\uFEFF' + [headers.map(csvCell).join(',')].concat(lines).join('\r\n');
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = 'students.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(function () { URL.revokeObjectURL(url); }, 0);

  showToast('Exported ' + state.students.length + (state.students.length === 1 ? ' student' : ' students'), 'success');
}

function viewTranscript() {
  showToast('Transcript view will be available with the Grades module', 'info');
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */

function bindEvents() {
  if (els.searchInput) {
    els.searchInput.addEventListener('input', debounce(function () {
      state.search = els.searchInput.value.trim();
      state.page = 1;
      loadStudents();
    }, 350));
  }

  if (els.filterDept) {
    els.filterDept.addEventListener('change', function () {
      state.departmentId = els.filterDept.value;
      state.page = 1;
      loadStudents();
    });
  }

  if (els.filterLevel) {
    els.filterLevel.addEventListener('change', function () {
      state.level = els.filterLevel.value;
      state.page = 1;
      loadStudents();
    });
  }

  if (els.filterStatus) {
    els.filterStatus.addEventListener('change', function () {
      state.status = els.filterStatus.value;
      state.page = 1;
      loadStudents();
    });
  }

  if (els.pagination) {
    els.pagination.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('button[data-page]') : null;
      if (!button || button.disabled) return;
      goToPage(Number(button.getAttribute('data-page')));
    });
  }

  var modal = document.getElementById('studentModal');
  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeStudentModal();
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var dialog = document.getElementById('studentModal');
    if (dialog && dialog.classList.contains('active')) closeStudentModal();
  });
}

function init() {
  els.searchInput = document.getElementById('searchInput');
  els.filterDept = document.getElementById('filterDept');
  els.filterLevel = document.getElementById('filterLevel');
  els.filterStatus = document.getElementById('filterStatus');
  els.studentsTable = document.getElementById('studentsTable');
  els.studentCount = document.getElementById('studentCount');
  els.pagination = document.getElementById('pagination');
  els.fieldDept = document.getElementById('fieldDept');

  state.status = els.filterStatus ? els.filterStatus.value : 'Active';

  var dobField = document.getElementById('fieldDateOfBirth');
  if (dobField) dobField.max = todayISO();

  var yearField = document.getElementById('fieldYear');
  if (yearField) {
    yearField.max = String(new Date().getFullYear() + 1);
  }

  bindEvents();
  loadDepartments();
  loadStudents();
}

document.addEventListener('DOMContentLoaded', init);
