/**
 * dashboard.js — KPI cards, charts and recent enrolments.
 * Depends on the shared globals: api, showToast (api.js/auth.js) and Chart.js.
 */
(function () {
  'use strict';

  var GRADE_COLORS = ['#2E7D32', '#1E5FA8', '#F4A261', '#C62828'];
  var chartRefs = { enrolment: null, grade: null };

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

  function setKpi(id, value) {
    var node = byId(id);
    if (node) node.textContent = formatNumber(value);
  }

  function formatDate(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function statusBadge(status) {
    var label = String(status == null || status === '' ? 'Unknown' : status);
    var modifier = label.toLowerCase() === 'active' ? 'badge--success' : 'badge--warning';
    return '<span class="badge ' + modifier + '">' + escapeHtml(label) + '</span>';
  }

  function emptyState(message, hint) {
    return (
      '<div class="empty-state" style="padding: 36px 20px; text-align: center;">' +
        '<div style="font-size: 30px; line-height: 1; margin-bottom: 10px;" aria-hidden="true">📭</div>' +
        '<p style="margin: 0; font-weight: 600; color: #374151;">' + escapeHtml(message) + '</p>' +
        (hint ? '<p style="margin: 6px 0 0; font-size: 13px; color: #6b7280;">' + escapeHtml(hint) + '</p>' : '') +
      '</div>'
    );
  }

  /* ------------------------------------------------------------------ */
  /* KPI cards                                                           */
  /* ------------------------------------------------------------------ */

  function loadStats() {
    return api.get('/students/stats').then(function (stats) {
      setKpi('kpiStudents', stats && stats.totalStudents);
      setKpi('kpiCourses', stats && stats.activeCourses);
      setKpi('kpiEnrolments', stats && stats.totalEnrolments);
      setKpi('kpiAtRisk', stats && stats.atRiskCount);
    }).catch(function () {
      // api.js already surfaced the error; leave the em-dash placeholders.
    });
  }

  /* ------------------------------------------------------------------ */
  /* Charts                                                              */
  /* ------------------------------------------------------------------ */

  function destroyChart(key) {
    if (chartRefs[key]) {
      chartRefs[key].destroy();
      chartRefs[key] = null;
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

  function renderEnrolmentChart(rows) {
    var canvas = byId('enrolmentChart');
    if (!canvas) return;
    if (typeof Chart === 'undefined') {
      showChartFallback(canvas, 'Charts failed to load');
      return;
    }

    var data = Array.isArray(rows) ? rows : [];
    if (data.length === 0) {
      destroyChart('enrolment');
      showChartFallback(canvas, 'No enrolment data available yet');
      return;
    }

    clearChartFallback(canvas);
    destroyChart('enrolment');
    chartRefs.enrolment = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: data.map(function (row) {
          return row && row.DeptCode ? row.DeptCode : '—';
        }),
        datasets: [{
          label: 'Enrolments',
          data: data.map(function (row) {
            return Number(row && row.Count) || 0;
          }),
          backgroundColor: '#1E5FA8',
          hoverBackgroundColor: '#174a82',
          borderRadius: 8,
          maxBarThickness: 52
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111827',
            padding: 12,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: function (context) {
                var value = context.parsed.y || 0;
                return value + (value === 1 ? ' enrolment' : ' enrolments');
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#3b4d61' },
            border: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: '#3b4d61' },
            grid: { color: 'rgba(13, 27, 42, 0.08)' },
            border: { display: false }
          }
        }
      }
    });
  }

  function renderGradeChart(rows) {
    var canvas = byId('gradeChart');
    if (!canvas) return;
    if (typeof Chart === 'undefined') {
      showChartFallback(canvas, 'Charts failed to load');
      return;
    }

    var data = Array.isArray(rows) ? rows : [];
    if (data.length === 0) {
      destroyChart('grade');
      showChartFallback(canvas, 'No grade data available yet');
      return;
    }

    clearChartFallback(canvas);
    destroyChart('grade');
    chartRefs.grade = new Chart(canvas, {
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

  function loadCharts() {
    var enrolmentCanvas = byId('enrolmentChart');
    var gradeCanvas = byId('gradeChart');

    if (typeof Chart === 'undefined') {
      showChartFallback(enrolmentCanvas, 'Charts failed to load');
      showChartFallback(gradeCanvas, 'Charts failed to load');
      return Promise.resolve();
    }

    return Promise.allSettled([
      api.get('/enrolments/by-department'),
      api.get('/grades/distribution')
    ]).then(function (results) {
      if (results[0].status === 'fulfilled') {
        renderEnrolmentChart(results[0].value);
      } else {
        showChartFallback(enrolmentCanvas, 'Unable to load department data');
      }

      if (results[1].status === 'fulfilled') {
        renderGradeChart(results[1].value);
      } else {
        showChartFallback(gradeCanvas, 'Unable to load grade data');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Recent enrolments                                                   */
  /* ------------------------------------------------------------------ */

  function renderRecentEnrolments(enrolments) {
    var container = byId('recentTable');
    if (!container) return;

    if (!Array.isArray(enrolments) || enrolments.length === 0) {
      container.innerHTML = emptyState('No recent enrolments', 'New enrolments will appear here.');
      return;
    }

    var rows = enrolments.map(function (enrolment) {
      var studentName = escapeHtml(enrolment.StudentName || 'Unknown student');
      var studentNumber = escapeHtml(enrolment.StudentNumber || '');
      var courseCode = escapeHtml(enrolment.CourseCode || '—');
      var courseName = escapeHtml(enrolment.CourseName || '');

      return (
        '<tr>' +
          '<td>' +
            '<div style="font-weight: 600;">' + studentName + '</div>' +
            (studentNumber ? '<div style="font-size: 12px; color: #6b7280;">' + studentNumber + '</div>' : '') +
          '</td>' +
          '<td>' +
            '<div style="font-weight: 600;">' + courseCode + '</div>' +
            (courseName ? '<div style="font-size: 12px; color: #6b7280;">' + courseName + '</div>' : '') +
          '</td>' +
          '<td style="white-space: nowrap;">' + escapeHtml(formatDate(enrolment.EnrolmentDate)) + '</td>' +
          '<td>' + statusBadge(enrolment.Status) + '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="table-wrap">' +
        '<table class="data-table">' +
          '<thead>' +
            '<tr>' +
              '<th>Student</th>' +
              '<th>Course</th>' +
              '<th>Enrolled</th>' +
              '<th>Status</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +
      '</div>';
  }

  function loadRecentEnrolments() {
    var container = byId('recentTable');
    return api.get('/enrolments?limit=8&order=desc').then(function (enrolments) {
      renderRecentEnrolments(enrolments);
    }).catch(function () {
      // api.js already surfaced the error; show a friendly placeholder.
      if (container) {
        container.innerHTML = emptyState('Recent enrolments are unavailable', 'Please refresh the page to try again.');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                */
  /* ------------------------------------------------------------------ */

  document.addEventListener('DOMContentLoaded', function () {
    var dateNode = byId('todayDate');
    if (dateNode) {
      dateNode.textContent = new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }

    loadStats();
    loadCharts();
    loadRecentEnrolments();

    // The API does not filter charts by year yet; reloading keeps the
    // selector honest without inventing a query parameter.
    var yearSelect = byId('chartYear');
    if (yearSelect) {
      yearSelect.addEventListener('change', function () {
        loadCharts();
      });
    }
  });
})();
