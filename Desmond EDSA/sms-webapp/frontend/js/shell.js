/* ==========================================================================
   SMS Portal — shell.js
   Injects the shared sidebar + topbar shell for every protected page.
   Contract:
     <body class="app-layout" data-page="courses" data-title="Courses"
           data-breadcrumb="Home / Courses">
     <div id="shell-sidebar"></div>
     <div class="app-container">
       <div id="shell-topbar"></div>
       <main class="main-content" id="mainContent">...</main>
     </div>
   ========================================================================== */
'use strict';

(function () {
  /* ------------------------------------------------------------------------
     Icons (inline SVG — no external dependencies)
     ------------------------------------------------------------------------ */
  const ICON_PATHS = {
    brand:
      '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12.5V17c0 1.9 2.7 3.5 6 3.5s6-1.6 6-3.5v-4.5"/><path d="M22 10v6"/>',
    dashboard:
      '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    students:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    courses:
      '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    grades:
      '<path d="M3 3v18h18"/><path d="m7 15 4-5 3 3 5-7"/>',
    attendance:
      '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
    library:
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2Z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7Z"/>',
    fees:
      '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h3"/>',
    logout:
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  };

  function icon(name) {
    return (
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (ICON_PATHS[name] || '') +
      '</svg>'
    );
  }

  /* ------------------------------------------------------------------------
     Navigation
     ------------------------------------------------------------------------ */
  const NAV_ITEMS = [
    { page: 'dashboard', label: 'Dashboard', href: 'dashboard.html', icon: 'dashboard' },
    { page: 'students', label: 'Students', href: 'students.html', icon: 'students' },
    { page: 'courses', label: 'Courses', href: 'courses.html', icon: 'courses' },
    { page: 'grades', label: 'Grades', href: 'grades.html', icon: 'grades' },
    { page: 'attendance', label: 'Attendance', href: 'attendance.html', icon: 'attendance' },
    { page: 'library', label: 'Library', href: 'library.html', icon: 'library' },
    { page: 'fees', label: 'Fees', href: 'fees.html', icon: 'fees' },
  ];

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[character];
    });
  }

  function readUser() {
    try {
      const raw = localStorage.getItem('sms_user');
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  /* ------------------------------------------------------------------------
     Sidebar drawer toggle (global)
     ------------------------------------------------------------------------ */
  function toggleSidebar(force) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const shouldOpen =
      typeof force === 'boolean' ? force : !sidebar.classList.contains('open');

    sidebar.classList.toggle('open', shouldOpen);
    document.body.classList.toggle('sidebar-open', shouldOpen);

    const toggle = document.querySelector('.topbar__toggle');
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(shouldOpen));
    }
  }

  window.toggleSidebar = toggleSidebar;

  /* ------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */
  function renderSidebar(page, userName) {
    const mount = document.getElementById('shell-sidebar');
    if (!mount) return;

    const links = NAV_ITEMS.map(function (item) {
      const active = item.page === page;
      return (
        '<a class="nav-link' + (active ? ' active' : '') + '" ' +
        'href="' + item.href + '" ' +
        'title="' + escapeHtml(item.label) + '" ' +
        (active ? 'aria-current="page" ' : '') +
        '>' + icon(item.icon) + '<span>' + escapeHtml(item.label) + '</span></a>'
      );
    }).join('');

    mount.innerHTML =
      '<aside class="sidebar" id="sidebar" aria-label="Main navigation">' +
        '<a class="sidebar__brand" href="dashboard.html" aria-label="SMS Portal dashboard">' +
          '<span class="sidebar__brand-icon">' + icon('brand') + '</span>' +
          '<span class="sidebar__brand-text">' +
            '<span class="sidebar__brand-title">SMS Portal</span>' +
            '<span class="sidebar__brand-sub">Student Management</span>' +
          '</span>' +
        '</a>' +
        '<nav class="sidebar__nav" aria-label="Sections">' +
          '<p class="sidebar__nav-label">Main Menu</p>' +
          links +
        '</nav>' +
        '<div class="sidebar__footer">' +
          '<div class="sidebar__user-row">' +
            '<span class="sidebar__avatar" aria-hidden="true">AJ</span>' +
            '<span class="sidebar__user">' +
              '<span id="currentUser" class="user-name">' + escapeHtml(userName) + '</span>' +
              '<span class="user-role">Administrator</span>' +
            '</span>' +
          '</div>' +
          '<button class="sidebar__logout" type="button" onclick="logout()" ' +
            'aria-label="Log out" title="Log out">' +
            icon('logout') + '<span>Logout</span>' +
          '</button>' +
        '</div>' +
      '</aside>';

    // Close the drawer after choosing a link on small screens.
    mount.querySelectorAll('.nav-link').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.matchMedia('(max-width: 768px)').matches) {
          toggleSidebar(false);
        }
      });
    });

    const nameEl = document.getElementById('currentUser');
    if (nameEl) nameEl.textContent = userName;
  }

  function renderTopbar(title, breadcrumb, userName) {
    const mount = document.getElementById('shell-topbar');
    if (!mount) return;

    mount.innerHTML =
      '<header class="topbar">' +
        '<div class="topbar__left">' +
          '<button class="topbar__toggle" type="button" onclick="toggleSidebar()" ' +
            'aria-label="Menu" aria-controls="sidebar" aria-expanded="false">' +
            icon('menu') +
          '</button>' +
          '<div class="topbar__titles">' +
            '<h1 class="topbar__title">' + escapeHtml(title) + '</h1>' +
            '<span class="topbar__breadcrumb">' + escapeHtml(breadcrumb) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="topbar__actions">' +
          '<span class="badge badge--year">2024/2025</span>' +
          '<span class="topbar__avatar" title="' + escapeHtml(userName) + '" ' +
            'aria-label="Signed in as ' + escapeHtml(userName) + '">AJ</span>' +
        '</div>' +
      '</header>';
  }

  function renderBackdrop() {
    if (document.getElementById('shell-backdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'shell-backdrop';
    backdrop.className = 'sidebar-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.addEventListener('click', function () {
      toggleSidebar(false);
    });
    document.body.appendChild(backdrop);
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function initShell() {
    const body = document.body;
    const page = body.dataset.page || '';
    const fallbackTitle = page
      ? page.charAt(0).toUpperCase() + page.slice(1)
      : 'Dashboard';
    const title = body.dataset.title || fallbackTitle;
    const breadcrumb =
      body.dataset.breadcrumb ||
      (page && page !== 'dashboard' ? 'Home / ' + title : 'Home');

    const user = readUser();
    const userName =
      (user && (user.fullName || user.name || user.username)) || 'Administrator';

    renderSidebar(page, userName);
    renderTopbar(title, breadcrumb, userName);

    if (document.getElementById('sidebar')) {
      renderBackdrop();
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        toggleSidebar(false);
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 768) {
        document.body.classList.remove('sidebar-open');
        const sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.classList.remove('open');
        const toggle = document.querySelector('.topbar__toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initShell);
})();
