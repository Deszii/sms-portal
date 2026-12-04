/**
 * fees.js — fee balances and payment recording.
 * Depends on the shared globals: api, showToast (api.js/auth.js).
 */

'use strict';

var state = {
  studentId: null,
  studentName: '',
  fees: [],
  payments: []
};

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

function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  return Number(value).toFixed(2);
}

/* ------------------------------------------------------------------ */
/• Rendering                                                               */
/* ------------------------------------------------------------------ */

function renderEmpty(nodeId, message) {
  var el = document.getElementById(nodeId);
  if (!el) return;
  el.style.display = 'block';
  el.innerHTML =
    '<div style="padding: 36px 24px; text-align: center;">' +
      '<div style="font-size: 30px; line-height: 1; margin-bottom: 10px;" aria-hidden="true">📋</div>' +
      '<p style="margin: 0; font-weight: 600; color: #374151;">' + escapeHtml(message) + '</p>' +
    '</div>';
}

function hideElement(nodeId) {
  var el = document.getElementById(nodeId);
  if (el) el.style.display = 'none';
}

/* ------------------------------------------------------------------ */
/• Fee balance row                                                         */
/* ------------------------------------------------------------------ */

function renderFeeBalance(fee) {
  var statusClass = fee.Status === 'Paid' ? 'badge--success' :
                    fee.Status === 'Partial' ? 'badge--warning' : 'badge--danger';
  var statusText = fee.Status === 'Paid' ? 'Paid' :
                   fee.Status === 'Partial' ? 'Partial' : 'Unpaid';

  return (
    '<tr>' +
      '<td>' + escapeHtml(fee.FeeType) + '</td>' +
      '<td style="text-align: right;">' + formatCurrency(fee.FeeDue) + '</td>' +
      '<td><span class="badge ' + statusClass + '">' + escapeHtml(statusText) + '</span></td>' +
      '<td style="text-align: right;">' +
        '<button class="btn btn--ghost btn--sm" onclick="recordPayment(' + fee.FeeID + ')">Record Payment</button>' +
      '</td>' +
    '</tr>'
  );
}

/* ------------------------------------------------------------------ */
/• Render fee balances table                                                 */
/* ------------------------------------------------------------------ */

function renderFeeBalances() {
  var el = document.getElementById('feeBalancesTable');
  if (!el) return;

  if (!state.fees || !state.fees.length) {
    renderEmpty('feeBalances', 'No fee balances for this student');
    hideElement('feeBalances');
    showElement('feeBalancesEmpty');
    hideElement('paymentHistory');
    hideElement('paymentHistoryEmpty');
    return;
  }

  var rows = state.fees.map(renderFeeBalance).join('');
  el.innerHTML = rows;

  showElement('feeBalances');
  hideElement('feeBalancesEmpty');

  // Also show payment history area
  showElement('paymentHistory');
  hideElement('paymentHistoryEmpty');
}

/* ------------------------------------------------------------------ */
/• Payment row                                                               */
/* ------------------------------------------------------------------ */

function renderPaymentRow(payment) {
  var date = payment.PaymentDate ? payment.PaymentDate.substring(0, 10) : '—';
  var method = payment.PaymentMethod || '—';

  return (
    '<tr>' +
      '<td>' + escapeHtml(date) + '</td>' +
      '<td>' + escapeHtml(payment.FeeType || '—') + '</td>' +
      '<td style="text-align: right;">' + formatCurrency(payment.AmountPaid) + '</td>' +
      '<td>' + escapeHtml(method) + '</td>' +
      '<td>' + escapeHtml(payment.Reference || '—') + '</td>' +
    '</tr>'
  );
}

/* ------------------------------------------------------------------ */
/• Render payment history table                                              */
/* ------------------------------------------------------------------ */

function renderPaymentHistory() {
  var el = document.getElementById('paymentHistoryTable');
  if (!el) return;

  if (!state.payments || !state.payments.length) {
    renderEmpty('paymentHistory', 'No payments recorded yet');
    hideElement('paymentHistory');
    showElement('paymentHistoryEmpty');
    return;
  }

  var rows = state.payments.map(renderPaymentRow).join('');
  el.innerHTML = rows;

  showElement('paymentHistory');
  hideElement('paymentHistoryEmpty');
}

/* ------------------------------------------------------------------ */
/• API Calls                                                                   */
/* ------------------------------------------------------------------ */

function loadStudentFees(studentId) {
  state.studentId = studentId;
  document.getElementById('feeStudentId').value = studentId || '';

  return api.get('/fees?studentId=' + (studentId || '')).then(function (data) {
    state.fees = data || [];
    state.payments = data && Array.isArray(data) ? [] : (data && data.payments ? data.payments : []);

    renderFeeBalances();
    renderPaymentHistory();
  }).catch(function (err) {
    showToast('Unable to load fees: ' + (err.message || 'Unknown error'), 'error');
    renderEmpty('feeBalances', 'Unable to load fees');
    renderEmpty('paymentHistory', 'Unable to load payments');
  });
}

/* ------------------------------------------------------------------ */
/• Record a payment                                                             */
/* ------------------------------------------------------------------ */

function recordPayment(feeId) {
  var fee = state.fees.find(function (f) { return f.FeeID === feeId; });
  if (!fee) {
    showToast('Fee not found', 'error');
    return;
  }

  // Pre-fill the form
  document.getElementById('paymentFeeId').value = fee.FeeID;
  document.getElementById('paymentAmount').value = '';
  document.getElementById('paymentMethod').value = 'Cash';
  document.getElementById('paymentReference').value = 'Auto-' + Date.now();

  // Show the form
  var form = document.getElementById('paymentForm');
  form.style.display = 'block';
  document.getElementById('paymentAmount').focus();
}

/* ------------------------------------------------------------------ */
/• Save payment                                                                  */
/* ------------------------------------------------------------------ */

function savePayment(event) {
  if (event) event.preventDefault();

  var amount = document.getElementById('paymentAmount').value.trim();
  var method = document.getElementById('paymentMethod').value;
  var reference = document.getElementById('paymentReference').value;
  var feeId = document.getElementById('paymentFeeId').value;

  if (!amount || Number(amount) <= 0) {
    showToast('Amount paid must be greater than 0', 'error');
    return;
  }

  api.post('/feepayments', {
    FeeID: Number(feeId),
    AmountPaid: Number(amount),
    PaymentMethod: method,
    Reference: reference
  }).then(function (data) {
    showToast('Payment recorded successfully', 'success');
    closePaymentForm();
    loadStudentFees(state.studentId);
  }).catch(function (err) {
    showToast('Payment failed: ' + (err.message || 'Unknown error'), 'error');
  });
}

/* ------------------------------------------------------------------ */
/• Close payment form                                            */
/* ------------------------------------------------------------------ */

function closePaymentForm() {
  var form = document.getElementById('paymentForm');
  if (form) form.style.display = 'none';
}

/* ------------------------------------------------------------------ */
/• Init                                                                       */
/* ------------------------------------------------------------------ */

document.addEventListener('DOMContentLoaded', function () {
  els = {
    feeStudentSearch: document.getElementById('feeStudentSearch'),
    feeStudentId: document.getElementById('feeStudentId')
  };

  // Student search debounce
  if (els.feeStudentSearch) {
    els.feeStudentSearch.addEventListener('input', debounce(function () {
      var value = els.feeStudentSearch.value.trim();
      // Simple client-side filter - in production would call API
      if (value) {
        // Could implement search here
      }
      // Load fees for all students or first student
      loadStudentFees('');
    }, 300));
  }

  // If a student ID is pre-set (e.g. from URL or session), load their fees
  var presetId = els.feeStudentId.value;
  if (presetId) {
    loadStudentFees(Number(presetId));
  }
});

/* ------------------------------------------------------------------ */
/• Global debounce                                                              */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/• Expose savePayment globally (inline onclick handler)                        */
/* ------------------------------------------------------------------ */

window.savePayment = savePayment;
