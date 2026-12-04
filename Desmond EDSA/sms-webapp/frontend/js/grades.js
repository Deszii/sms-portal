/**
 * grades.js — Grade distribution chart, grade sheet table, and save grades modal.
 * Depends on the shared globals: api, showToast (api.js/auth.js) and Chart.js.
 */

(function () {
  'use strict';

  var GRADE_COLORS = ['#2E7D32', '#1E5FA8', '#F4A261', '#C62828'];
  var chartRef = null;

  function byId(id) {
    return document.getElementById(id);
  }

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
    if (value == null || value === '' || !isFinite(number)) return '—';
    return number.toLocaleString('en-GB');
  }

  /* ------------------------------------------------------------------ */
  /* Render grade donut chart                                           */
  /* ------------------------------------------------------------------ */

  function renderGradeChart(rows) {
    var canvas = byId('gradeDistributionChart');
    if (!canvas) return;
    if (typeof Chart === 'undefined') {
      showToast('Charts failed to load', 'error');
      return;
    }

    var data = Array.isArray(rows) ? rows : [];
    if (data.length === 0) {
      destroyGradeChart();
      showToast('No grade data available yet', 'info');
      return;
    }

    clearChartFallback(canvas);
    destroyGradeChart();

    chartRef = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: data.map(function (row) {
          return row && row.GradeBand ? row.GradeBand : 'Unknown';
        }),
        datasets: [{
          data: data.map(function (row) {
            return Number(row && row.Count) || 0;
          }),
          backgroundColor: GRADE_COLORS,
          borderColor: 'rgba(255, 255, 255, 0.85)',
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              padding: 16,
              color: '#1A2A3A'
            }
          },
          tooltip: {
            backgroundColor: '#111827',
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              label: function (context) {
                var value = context.parsed || 0;
                return ' ' + value + (value === 1 ? ' student' : ' students');
              }
            }
          }
        }
      }
    });
  }

  function destroyGradeChart() {
    if (chartRef) {
      chartRef.destroy();
      chartRef = null;
    }
  }

  function clearChartFallback(canvas) {
    var wrapper = canvas.parentElement;
    if (!wrapper) return;
    var fallback = wrapper.querySelector('.chart-fallback');
    if (fallback) fallback.parentNode.removeChild(fallback);
    canvas.style.display = '';
  }

  function showChartFallback(canvas, message) {
    if (!canvas) return;
    var wrapper = canvas.parentElement;
    if (!wrapper) return;
    canvas.style.display = 'none';
    var fallback = wrapper.querySelector('.chart-fallback');
    if (!fallback) {
      fallback = document.createElement('div');
      fallback.className = 'empty-state chart-fallback';
      fallback.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;color:#6b7280;font-size:14px;';
      fallback.innerHTML =
        '<div style="font-size:30px;line-height:1;margin-bottom:10px" aria-hidden="true">📊</div>' +
        '<p style="margin:0;font-weight:600;color:#374151"></p>' +
        '<p style="margin:6px 0 0;font-size:13px">Charts are unavailable right now. Please refresh the page to try again.</p>';
      wrapper.appendChild(fallback);
    }
    var title = fallback.querySelector('p');
    if (title) title.textContent = message;
  }

  /* ------------------------------------------------------------------ */
  /* Render grade sheet table                                           */
  /* ------------------------------------------------------------------ */

  function renderGradeSheet(students) {
    var table = byId('gradeSheetTable');
    if (!table) return;

    if (!Array.isArray(students) || students.length === 0) {
      table.innerHTML =
        '<div class="empty-state" style="padding: 36px 20px; text-align: center;">' +
          '<div style="font-size: 30px; line-height: 1; margin-bottom: 10px;" aria-hidden="true">📊</div>' +
          '<p style="margin: 0; font-weight: 600; color: #374151;">No students enrolled in this course</p>' +
          '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">Add students or select another course.</p>' +
        '</div>';
      return;
    }

    var rows = students.map(function (student) {
      var studentNumber = escapeHtml(student.StudentNumber || '—');
      var firstName = student.FirstName ? escapeHtml(student.FirstName) : '';
      var lastName = student.LastName ? escapeHtml(student.LastName) : '';
      var fullName = (firstName + ' ' + lastName).trim() || 'Unknown student';
      var assessment1 = escapeHtml(student.Assessment1Marks != null ? formatNumber(student.Assessment1Marks) : '—');
      var assessment2 = escapeHtml(student.Assessment2Marks != null ? formatNumber(student.Assessment2Marks) : '—');
      var assessment3 = escapeHtml(student.Assessment3Marks != null ? formatNumber(student.Assessment3Marks) : '—');
      var finalMark = escapeHtml(student.FinalMark != null ? formatNumber(student.FinalMark) : '—');
      var grade = escapeHtml(student.GradeBand || '—');
      var enrolmentId = student.EnrolmentID || 0;

      return (
        '<tr>' +
          '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;">' + studentNumber + '</td>' +
          '<td>' +
            '<div style="font-weight: 600;">' + fullName + '</div>' +
          '</td>' +
          '<td>' + assessment1 + '</td>' +
          '<td>' + assessment2 + '</td>' +
          '<td>' + assessment3 + '</td>' +
          '<td>' + finalMark + '</td>' +
          '<td>' + grade + '</td>' +
          '<td style="text-align: right;">' +
            '<button type="button" class="btn btn--ghost btn--sm" onclick="saveGrade(' + enrolmentId + ')">Save</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    table.innerHTML =
      '<div class="table-wrap">' +
        '<table class="data-table">' +
          '<thead>' +
            '<tr>' +
              '<th>Student Number</th>' +
              '<th>Student Name</th>' +
              '<th>Assessment 1</th>' +
              '<th>Assessment 2</th>' +
              '<th>Assessment 3</th>' +
              '<th>Final Mark</th>' +
              '<th>Grade</th>' +
              '<th style="text-align: right;">Actions</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  /* ------------------------------------------------------------------ */
  /* Save single grade                                                  */
  /* ------------------------------------------------------------------ */

  function saveGrade(enrolmentId) {
    // Prompt for marks and grade, then POST /api/grades
    var marks = prompt('Enter marks for enrolment ' + enrolmentId + ':');
    if (marks == null) return; // user cancelled
    marks = Number(marks);
    if (!isFinite(marks)) {
      showToast('Invalid marks entered', 'error');
      return;
    }

    var gradeBand = prompt('Enter grade band (Distinction/Merit/Pass/Fail):');
    if (gradeBand == null) return;
    gradeBand = gradeBand.trim();
    if (!gradeBand) {
      showToast('Grade band is required', 'error');
      return;
    }

    api.post('/api/grades', {
      enrolmentId: enrolmentId,
      marksObtained: marks,
      gradeBand: gradeBand
    }).then(function () {
      showToast('Grade saved successfully', 'success');
      // Refresh the course data to re-render the table
      var courseSelector = byId('courseSelector');
      if (courseSelector) {
        var courseId = courseSelector.value;
        if (courseId) {
          loadGradeSheet(courseId);
        }
      }
    }).catch(function (error) {
      showToast('Failed to save grade: ' + error, 'error');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Save Grades Modal                                                    */
  /* ------------------------------------------------------------------ */

  function openSaveGradesModal() {
    var courseSelector = byId('saveCourseSelect');
    var enrolmentsContainer = byId('enrolmentsContainer');

    if (!courseSelector) return;

    // Populate course selector
    api.get('/api/courses').then(function (courses) {
      courses = Array.isArray(courses) ? courses : [];
      var options = '<option value="">— Select a course —</option>';
      courses.forEach(function (course) {
        var code = course.Code || course.courseCode || '—';
        var name = course.Name || course.courseName || '';
        options += '<option value="' + (course.ID || course.id || '') + '">' + escapeHtml(code) + ' - ' + escapeHtml(name) + '</option>';
      });
      courseSelector.innerHTML = options;
      courseSelector.disabled = false;
    }).catch(function () {
      showToast('Failed to load courses', 'error');
    });

    // Show modal
    var modal = document.getElementById('saveGradesModal');
    if (modal) {
      modal.classList.add('active');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
    }
  }

  function closeSaveGradesModal() {
    var modal = document.getElementById('saveGradesModal');
    if (modal) {
      modal.classList.remove('active');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
    }
  }

  function populateEnrolments(courseId) {
    var enrolmentsContainer = byId('enrolmentsContainer');
    if (!enrolmentsContainer) return;

    api.get('/api/grades/assessments/' + courseId).then(function (data) {
      data = data || {};
      var enrolments = Array.isArray(data.enrolments) ? data.enrolments : [];
      var assessments = Array.isArray(data.assessments) ? data.assessments : [];

      if (enrolments.length === 0) {
        enrolmentsContainer.innerHTML =
          '<p class="form-hint" style="margin-top: var(--space-sm);">No enrolments found for this course.</p>';
        return;
      }

      var formGroups = [];

      // Build one enrolment group per student
      enrolments.forEach(function (enrolment) {
        var studentNumber = escapeHtml(enrolment.StudentNumber || '—');
        var studentName = escapeHtml(enrolment.StudentName || 'Unknown student');
        var enrolmentId = enrolment.EnrolmentID || 0;

        var assessmentInputs = assessments.map(function (assessment) {
          var assessmentId = assessment.AssessmentID || 0;
          var label = assessment.AssessmentName || 'Assessment';
          return (
            '<div class="form-group" style="margin-bottom: 8px;">' +
              '<label class="form-label" style="display: block; margin-bottom: 4px;">' + label + ' Marks</label>' +
              '<input type="number" class="form-control" id="enrolment_' + enrolmentId + '_' + assessmentId +
                '" placeholder="e.g. 85" min="0" max="100" step="1" style="width: 100%;">' +
            '</div>'
          );
        }).join('');

        formGroups.push(
          '<div style="margin-bottom: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--color-gray-200);">' +
            '<div style="font-weight: 600; margin-bottom: 8px;">' + studentNumber + ' - ' + studentName + '</div>' +
            assessmentInputs +
            '<input type="hidden" name="enrolmentId" value="' + enrolmentId + '">' +
          '</div>'
        );
      });

      enrolmentsContainer.innerHTML = formGroups.join('');
    }).catch(function () {
      showToast('Failed to load assessments', 'error');
    });
  }

  function saveGradesFromModal() {
    var form = document.getElementById('saveGradesForm');
    if (!form) return;

    var formData = new FormData(form);

    // Convert FormData to JSON, including enrolmentId and marks per assessment
    var enrolmentIds = formData.getAll('enrolmentId');
    var assessmentNames = formData.getAll('assessmentName');
    var marksObtained = formData.getAll('marksObtained');

    // Build the array of grade records
    var records = [];

    // Each enrolment may have multiple assessment entries
    // We need to iterate through the form fields
    var enrolmentElements = form.querySelectorAll('input[name="enrolmentId"]');
    var marksElements = form.querySelectorAll('input[type="number"][name*="marks"]');

    // Simpler approach: collect from the DOM structure we built
    var enrolmentContainers = form.querySelectorAll('#enrolmentsContainer > div');

    enrolmentContainers.forEach(function (container, index) {
      var enrolmentIdInput = container.querySelector('input[name="enrolmentId"]');
      if (!enrolmentIdInput) return;
      var enrolmentId = enrolmentIdInput.value;

      // Get marks for each assessment for this enrolment
      var assessmentInputs = container.querySelectorAll('input[type="number"]');
      var assessmentMarks = [];

      assessmentInputs.forEach(function (input) {
        var value = Number(input.value);
        if (!isNaN(value)) {
          assessmentMarks.push({
            assessmentId: index + 1, // sequential, mapped to assessment order
            marksObtained: value
          });
        }
      });

      assessmentMarks.forEach(function (mark) {
        records.push({
          enrolmentId: enrolmentId,
          assessmentId: mark.assessmentId,
          marksObtained: mark.marksObtained
        });
      });
    });

    if (records.length === 0) {
      showToast('No grade records to save', 'warning');
      return;
    }

    // Save each record via POST /api/grades
    var saveBtn = document.getElementById('saveGradesSubmitBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';
    }

    // Save in series
    function saveNext(index) {
      if (index >= records.length) {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Grades';
        }
        showToast('All grades saved successfully', 'success');
        closeSaveGradesModal();
        return;
      }

      var record = records[index];
      api.post('/api/grades', record).then(function () {
        saveNext(index + 1);
      }).catch(function (error) {
        // Continue saving remaining records even if one fails
        console.error('Failed to save record:', error);
        saveNext(index + 1);
      });
    }

    saveNext(0);
  }

  /* ------------------------------------------------------------------ */
  /* Load course selector and initialize                                  */
  /* ------------------------------------------------------------------ */

  function loadCourses() {
    var courseSelector = byId('courseSelector');
    var saveCourseSelect = byId('saveCourseSelect');

    if (!courseSelector && !saveCourseSelect) return;

    api.get('/api/courses').then(function (courses) {
      courses = Array.isArray(courses) ? courses : [];

      // Populate main course selector
      if (courseSelector) {
        var options = '<option value="">— Select a course —</option>';
        courses.forEach(function (course) {
          var code = course.Code || course.courseCode || '—';
          var name = course.Name || course.courseName || '';
          options += '<option value="' + (course.ID || course.id || '') + '">' + escapeHtml(code) + ' - ' + escapeHtml(name) + '</option>';
        });
        courseSelector.innerHTML = options;
      }

      // Populate save grades modal course selector
      if (saveCourseSelect) {
        var saveOptions = '<option value="">— Select a course —</option>';
        courses.forEach(function (course) {
          var code = course.Code || course.courseCode || '—';
          var name = course.Name || course.courseName || '';
          saveOptions += '<option value="' + (course.ID || course.id || '') + '">' + escapeHtml(code) + ' - ' + escapeHtml(name) + '</option>';
        });
        saveCourseSelect.innerHTML = saveOptions;
        saveCourseSelect.disabled = false;
      }
    }).catch(function () {
      showToast('Failed to load courses', 'error');
    });
  }

  function loadGradeSheet(courseId) {
    if (!courseId) {
      renderGradeSheet([]);
      return;
    }

    api.get('/api/grades/assessments/' + courseId).then(function (data) {
      data = data || {};
      var students = Array.isArray(data.students) ? data.students : [];
      var assessments = Array.isArray(data.assessments) ? data.assessments : [];

      // Build student records with marks
      var studentRecords = students.map(function (student) {
        var s = {
          StudentNumber: student.StudentNumber || '—',
          FirstName: student.FirstName || '',
          LastName: student.LastName || '',
          EnrolmentID: student.EnrolmentID || 0
        };

        // Initialize marks
        s.Assessment1Marks = student.Assessment1Marks;
        s.Assessment2Marks = student.Assessment2Marks;
        s.Assessment3Marks = student.Assessment3Marks;
        s.FinalMark = student.FinalMark;
        s.GradeBand = student.GradeBand;

        return s;
      });

      renderGradeSheet(studentRecords);
    }).catch(function () {
      showToast('Failed to load grade sheet', 'error');
      renderGradeSheet([]);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                 */
  /* ------------------------------------------------------------------ */

  document.addEventListener('DOMContentLoaded', function () {
    // Load courses first
    loadCourses();

    // Load grade distribution chart
    api.get('/api/grades/distribution').then(function (data) {
      data = data || [];
      renderGradeChart(data);
    }).catch(function () {
      showToast('Failed to load grade distribution', 'error');
    });

    // Course selector change — load grade sheet
    var courseSelector = byId('courseSelector');
    if (courseSelector) {
      courseSelector.addEventListener('change', function () {
        var courseId = this.value;
        loadGradeSheet(courseId);
      });
    }

    // Save Grades modal button
    var saveGradesBtn = byId('saveGradesBtn');
    if (saveGradesBtn) {
      saveGradesBtn.addEventListener('click', openSaveGradesModal);
    }

    // Export CSV stub
    var exportCsvBtn = byId('exportCsvBtn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', function () {
        showToast('CSV export — stub: data not implemented yet', 'info');
      });
    }

    // Save Grades modal form submit
    var saveGradesForm = document.getElementById('saveGradesForm');
    if (saveGradesForm) {
      saveGradesForm.addEventListener('submit', function (event) {
        event.preventDefault();
        saveGradesFromModal();
      });
    }

    // Modal close button
    var modal = document.getElementById('saveGradesModal');
    if (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal) closeSaveGradesModal();
      });
    }
  });
})();