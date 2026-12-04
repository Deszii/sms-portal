/**
 * library.js — Library catalogue, loans, and member management.
 * Depends on the shared globals: api, showToast (api.js/auth.js).
 */

'use strict';

var state = {
  books: [],
  members: [],
  loans: [],
  editingBookId: null,
  editingLoanId: null
};

var els = {};
var loadToken = 0;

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
/• Rendering                                                                   */
/* ------------------------------------------------------------------ */

function renderBooks() {
  var table = document.getElementById('booksTable');
  if (!table) return;

  if (!state.books || !state.books.length) {
    table.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 20px; color: #6b7280;">No books found</td></tr>';
    return;
  }

  var rows = state.books.map(function (book) {
    var available = book.AvailableCopies || 0;
    var quantity = book.Quantity || 0;
    return (
      '<tr>' +
        '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;">' + escapeHtml(book.BookID) + '</td>' +
        '<td>' + escapeHtml(book.Title) + '</td>' +
        '<td>' + escapeHtml(book.Author) + '</td>' +
        '<td>' + (book.ISBN ? escapeHtml(book.ISBN) : '—') + '</td>' +
        '<td style="text-align: center;">' + available + ' / ' + quantity + '</td>' +
        '<td>' +
          '<div style="display: flex; gap: 4px; justify-content: flex-end;">' +
            '<button type="button" class="btn btn--ghost btn--xs" onclick="showBookDetails(' + book.BookID + ')">View</button>' +
          '</div>' +
        '</td>' +
      '</tr>'
    );
  }).join('');

  table.innerHTML =
    '<div class="table-wrap">' +
      '<table class="data-table">' +
        '<thead>' +
          '<tr>' +
            '<th>BookID</th>' +
            '<th>Title</th>' +
            '<th>Author</th>' +
            '<th>ISBN</th>' +
            '<th>Available/Qty</th>' +
            '<th style="text-align: right;">Actions</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';
}

function renderMembers() {
  var table = document.getElementById('membersTable');
  if (!table) return;

  var activeMembers = state.members.filter(function (m) { return m.Status === 'Active'; });

  if (!activeMembers || !activeMembers.length) {
    table.innerHTML =
      '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #6b7280;">No members found</td></tr>';
    return;
  }

  var rows = activeMembers.map(function (member) {
    return (
      '<tr>' +
        '<td style="white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;">' + escapeHtml(member.MemberID) + '</td>' +
        '<td>' + escapeHtml((member.FirstName || '') + ' ' + (member.LastName || '')) + '</td>' +
        '<td>' + escapeHtml(member.Email) + '</td>' +
        '<td>' + escapeHtml(member.Phone || '—') + '</td>' +
        '<td><span class="badge ' + (member.Status === 'Active' ? 'badge--success' : member.Status === 'Inactive' ? 'badge--warning' : 'badge--danger') + '">' + escapeHtml(member.Status) + '</span></td>' +
      '</tr>'
    );
  }).join('');

  table.innerHTML =
    '<div class="table-wrap">' +
      '<table class="data-table">' +
        '<thead>' +
          '<tr>' +
            '<th>MemberID</th>' +
            '<th>FullName</th>' +
            '<th>Email</th>' +
            '<th>Phone</th>' +
            '<th>Status</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';
}

function renderLoans() {
  var table = document.getElementById('loansTable');
  if (!table) return;

  // Compute stats
  var totalBooks = state.books.length || 0;
  var totalAvailable = (state.books.reduce(function (sum, b) { return sum + (b.AvailableCopies || 0); }, 0) || 0);
  var totalMembers = state.members.length || 0;
  var activeLoans = state.loans.filter(function (l) { return l.Status === 'borrowed'; });
  var activeLoanCount = activeLoans.length;

  document.getElementById('statTotalBooks').textContent = totalBooks;
  document.getElementById('statAvailableCopies').textContent = totalAvailable;
  document.getElementById('statTotalMembers').textContent = totalMembers;
  document.getElementById('statActiveLoans').textContent = activeLoanCount;
  document.getElementById('activeLoansCount').textContent = activeLoanCount;

  if (!activeLoans || !activeLoans.length) {
    table.innerHTML =
      '<tr><td colspan="6" style="text-align: center; padding: 20px; color: #6b7280;">No active loans</td></tr>';
    return;
  }

  // Helper to compute days overdue
  function daysOverdue(dueDateStr) {
    if (!dueDateStr) return '—';
    var due = new Date(dueDateStr);
    var now = new Date();
    if (now <= due) return '0';
    var diff = Math.floor((now - due) / (1000 * 60 * 60 * 24));
    return diff + (diff === 1 ? ' day' : ' days');
  }

  var rows = [];
  state.loans.forEach(function (loan) {
    if (loan.Status !== 'borrowed') return;
    var member = state.members.find(function (m) { return m.MemberID === loan.MemberID; });
    var book = state.books.find(function (b) { return b.BookID === loan.BookID; });

    var memberName = member ? (member.FirstName + ' ' + member.LastName).trim() : '—';
    var bookTitle = book ? escapeHtml(book.Title) : '—';
    var dateOut = loan.DateOut ? loan.DateOut.substring(0, 10) : '—';
    var dueDate = loan.DueDate ? loan.DueDate.substring(0, 10) : '—';
    var overdue = daysOverdue(loan.DueDate);

    rows.push(
      '<tr>' +
        '<td>' + escapeHtml(memberName) + '</td>' +
        '<td>' + bookTitle + '</td>' +
        '<td>' + dateOut + '</td>' +
        '<td>' + dueDate + '</td>' +
        '<td style="text-align: center;">' + overdue + '</td>' +
        '<td>' +
          '<div style="display: flex; gap: 4px; justify-content: flex-end;">' +
            '<button type="button" class="btn btn--ghost btn--xs" onclick="returnBook(' + loan.LoanID + ')">Return</button>' +
          '</div>' +
        '</td>' +
      '</tr>'
    );
  });

  table.innerHTML =
    '<div class="table-wrap">' +
      '<table class="data-table">' +
        '<thead>' +
          '<tr>' +
            '<th>Member</th>' +
            '<th>Book Title</th>' +
            '<th>Date Out</th>' +
            '<th>Due Date</th>' +
            '<th>Days Overdue</th>' +
            '<th style="text-align: right;">Actions</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' + rows.join('') + '</tbody>' +
      '</table>' +
    '</div>';
}

/* ------------------------------------------------------------------ */
/* API Calls                                                                   */
/* ------------------------------------------------------------------ */

function loadBooks() {
  var token = ++loadToken;
  renderLoadingBooks();
  api.get('/library/books').then(function (data) {
    if (token !== loadToken) return;
    state.books = Array.isArray(data) ? data : [];
    renderBooks();
    renderLoans();
  }).catch(function () {
    if (token !== loadToken) return;
    state.books = [];
    renderBooks();
    showToast('Unable to load books', 'error');
  });
}

function loadMembers() {
  api.get('/library/members').then(function (data) {
    state.members = Array.isArray(data) ? data : [];
    renderMembers();
  }).catch(function () {
    state.members = [];
    renderMembers();
    showToast('Unable to load members', 'error');
  });
}

function loadLoans() {
  var token = ++loadToken;
  api.get('/library/loans').then(function (data) {
    if (token !== loadToken) return;
    state.loans = Array.isArray(data) ? data : [];
    renderLoans();
  }).catch(function () {
    state.loans = [];
    renderLoans();
  });
}

// FIX: Actually render with data that comes from API calls
// The init function will load everything

// Helper: show book details (stub)
function showBookDetails(bookId) {
  showToast('Book details view coming soon', 'info');
}

// Issue book: validate and call API
function submitIssueBook() {
  var memberId = document.getElementById('issueMemberSelector').value;
  var bookId = document.getElementById('issueBookSelector').value;
  var dateOut = document.getElementById('issueDateOut').value;

  if (!memberId) {
    showToast('Please select a member', 'error');
    return;
  }
  if (!bookId) {
    showToast('Please select a book', 'error');
    return;
  }
  if (!dateOut) {
    showToast('Please enter a date out', 'error');
    return;
  }

  api.post('/library/issue', {
    MemberID: Number(memberId),
    BookID: Number(bookId),
    DateOut: dateOut
  }).then(function (result) {
    showToast(result.Message || 'Book issued successfully', 'success');
    closeIssueBookModal();
    // Update state.loans locally for immediate UI update
    var newLoan = {
      LoanID: result.LoanID || Date.now(),
      MemberID: Number(memberId),
      BookID: Number(bookId),
      DateOut: dateOut,
      DueDate: new Date(new Date(dateOut).setDate(new Date(dateOut).getDate() + 14)).toISOString().split('T')[0],
      Status: 'borrowed'
    };
    // Add to state.loans if not already there
    var exists = state.loans.some(function (l) { return l.LoanID === newLoan.LoanID; });
    if (!exists) {
      state.loans.push(newLoan);
    }
    loadBooks();
    renderLoans();
  }).catch(function (err) {
    showToast('Issue failed: ' + (err.message || 'Unknown error'), 'error');
  });
}

// Return book
function submitReturnBook() {
  var loanId = document.getElementById('returnLoanID').value;

  if (!loanId) {
    showToast('Please select a loan', 'error');
    return;
  }

  api.post('/library/return', {
    LoanID: Number(loanId)
  }).then(function (result) {
    showToast(result.Message || 'Book returned successfully', 'success');
    closeReturnBookModal();
    // Update state.loans: mark the returned loan as 'returned'
    var loan = state.loans.find(function (l) { return l.LoanID === Number(loanId); });
    if (loan) {
      loan.Status = 'returned';
      // Also increment AvailableCopies in the book
      var book = state.books.find(function (b) { return b.BookID === loan.BookID; });
      if (book && book.AvailableCopies !== undefined) {
        book.AvailableCopies = Number(book.AvailableCopies) + 1;
      }
    }
    loadBooks();
    renderLoans();
  }).catch(function (err) {
    showToast('Return failed: ' + (err.message || 'Unknown error'), 'error');
  });
}

// Load member and book selectors for modals
function loadSelectors() {
  // Load members into issue selector
  api.get('/library/members').then(function (data) {
    var memberSelect = document.getElementById('issueMemberSelector');
    // var returnSelect = document.getElementById('returnLoanSelector'); // not used directly

    if (memberSelect) {
      memberSelect.innerHTML = '<option value="">Select a member</option>';
      var members = Array.isArray(data) ? data : [];
      members.forEach(function (m) {
        var option = document.createElement('option');
        option.value = m.MemberID;
        option.textContent = m.FirstName + ' ' + m.LastName;
        memberSelect.appendChild(option);
      });
    }

    // Render return loan selector from current state
    renderReturnLoanSelector();
  }).catch(function () {
    if (document.getElementById('issueMemberSelector')) {
      document.getElementById('issueMemberSelector').innerHTML = '<option value="">Error loading members</option>';
    }
  });
}

function renderReturnLoanSelector() {
  var select = document.getElementById('returnLoanSelector');
  if (!select) return;

  var activeLoans = state.loans.filter(function (l) { return l.Status === 'borrowed'; });

  select.innerHTML = '<option value="">Select a loan to return</option>';

  if (!activeLoans || !activeLoans.length) {
    select.disabled = true;
    return;
  }

  select.disabled = false;
  activeLoans.forEach(function (loan) {
    var member = state.members.find(function (m) { return m.MemberID === loan.MemberID; });
    var book = state.books.find(function (b) { return b.BookID === loan.BookID; });

    var memberName = member ? (member.FirstName + ' ' + member.LastName).trim() : '—';
    var bookTitle = book ? escapeHtml(book.Title) : '—';
    var label = memberName + ' — ' + bookTitle + ' (Due: ' + (loan.DueDate ? loan.DueDate.substring(0, 10) : '—') + ')';

    var option = document.createElement('option');
    option.value = loan.LoanID;
    option.textContent = label;
    select.appendChild(option);
  });
}

/* ------------------------------------------------------------------ */
/* Modal controls                                                               */
/* ------------------------------------------------------------------ */

function openModal(modalId) {
  var modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  var firstField = modal.querySelector('.form-control');
  if (firstField && typeof firstField.focus === 'function') {
    window.requestAnimationFrame(function () { firstField.focus(); });
  }
}

function closeModal(modalId) {
  var modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
}

function openAddBookModal() {
  var form = document.getElementById('addBookForm');
  if (form) form.reset();
  openModal('addBookModal');
  document.getElementById('addBookQuantity').value = '1';
}

function closeAddBookModal() {
  closeModal('addBookModal');
}

function submitAddBook() {
  var form = document.getElementById('addBookForm');
  if (!form) return;

  var title = form.elements['addBookTitle'].value.trim();
  var author = form.elements['addBookAuthor'].value.trim();
  var isbn = form.elements['addBookISBN'].value.trim();
  var quantity = form.elements['addBookQuantity'].value.trim();

  if (!title) {
    showToast('Title is required', 'error');
    return;
  }
  if (!author) {
    showToast('Author is required', 'error');
    return;
  }

  api.post('/library/addbook', {
    Title: title,
    Author: author,
    ISBN: isbn || null,
    Quantity: quantity || 1
  }).then(function (result) {
    showToast(result.Message || 'Book added successfully', 'success');
    closeAddBookModal();
    loadBooks();
    renderLoans();
  }).catch(function (err) {
    showToast('Add book failed: ' + (err.message || 'Unknown error'), 'error');
  }
  );
}

function openAddMemberModal() {
  var form = document.getElementById('addMemberForm');
  if (form) form.reset();
  openModal('addMemberModal');
}

function closeAddMemberModal() {
  closeModal('addMemberModal');
}

function submitAddMember() {
  var form = document.getElementById('addMemberForm');
  if (!form) return;

  var firstName = form.elements['addMemberFirstName'].value.trim();
  var lastName = form.elements['addMemberLastName'].value.trim();
  var email = form.elements['addMemberEmail'].value.trim();
  var phone = form.elements['addMemberPhone'].value.trim() || null;
  var status = form.elements['addMemberStatus'].value || 'Active';

  if (!firstName) {
    showToast('First name is required', 'error');
    return;
  }
  if (!lastName) {
    showToast('Last name is required', 'error');
    return;
  }
  if (!email) {
    showToast('Email is required', 'error');
    return;
  }

  api.post('/library/addmember', {
    FirstName: firstName,
    LastName: lastName,
    Email: email,
    Phone: phone,
    Status: status
  }).then(function (result) {
    showToast(result.Message || 'Member added successfully', 'success');
    closeAddMemberModal();
    loadMembers();
    renderLoans();
  }).catch(function (err) {
    showToast('Add member failed: ' + (err.message || 'Unknown error'), 'error');
  }
  );
}

function openIssueBookModal() {
  // Load selectors first
  loadSelectors();

  // Enable selects and set date out
  setTimeout(function () {
    var memberSelect = document.getElementById('issueMemberSelector');
    var bookSelect = document.getElementById('issueBookSelector');
    var dateOutInput = document.getElementById('issueDateOut');

    if (memberSelect) memberSelect.disabled = false;
    if (bookSelect) bookSelect.disabled = false;
    if (dateOutInput) {
      dateOutInput.value = new Date().toISOString().split('T')[0];
      dateOutInput.disabled = false;
    }
  }, 100);

  openModal('issueBookModal');
}

function closeIssueBookModal() {
  closeModal('issueBookModal');
  // Reset form
  var form = document.getElementById('issueBookForm');
  if (form) form.reset();
}

function openReturnBookModal() {
  // Load the return loan selector
  renderReturnLoanSelector();
  openModal('returnBookModal');
}

function closeReturnBookModal() {
  closeModal('returnBookModal');
  var form = document.getElementById('returnBookForm');
  if (form) form.reset();
}

/* ------------------------------------------------------------------ */
/* Init                                                                       */
/* ------------------------------------------------------------------ */

function init() {
  els = {
    // Elements will be referenced as needed
  };

  // Set token-aware API base
  // api.js already handles this via window.SMS_API_BASE

  // Initial data load
  loadBooks();
  loadMembers();
  loadLoans();

  // Bind modals
  var modals = document.querySelectorAll('.modal');
  modals.forEach(function (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target === modal) closeModal(modal.id);
    });
  });

  // Debounced search/reset
  var searchDebounce = debounce(function () {
    loadBooks();
    renderLoans();
  }, 300);

  // Listen for any search input if present
  var searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', searchDebounce);
  }
}

document.addEventListener('DOMContentLoaded', init);