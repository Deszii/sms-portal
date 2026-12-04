/* ==========================================================================
   SMS Portal — auth.js
   Login handling, route guard and logout.
   ========================================================================== */
'use strict';

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
function readStoredUser() {
  try {
    const raw = localStorage.getItem('sms_user');
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function isLoginPage() {
  const path = window.location.pathname.split('/').pop().toLowerCase();
  return (
    path === '' ||
    path === 'index.html' ||
    path === 'index.htm' ||
    document.body.classList.contains('login-page')
  );
}

function setLoginError(message) {
  const errorEl = document.getElementById('loginError');
  if (errorEl) {
    errorEl.textContent = message || '';
    errorEl.classList.toggle('is-visible', Boolean(message));
  } else if (message && typeof showToast === 'function') {
    showToast(message, 'error');
  }
}

/* --------------------------------------------------------------------------
   Login
   -------------------------------------------------------------------------- */
async function handleLogin(event) {
  if (event && typeof event.preventDefault === 'function') {
    event.preventDefault();
  }

  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const loginBtn = document.getElementById('loginBtn');

  const username = usernameInput ? usernameInput.value.trim() : '';
  const password = passwordInput ? passwordInput.value : '';

  setLoginError('');

  if (!username || !password) {
    setLoginError('Please enter both your username and password.');
    if (!username && usernameInput) {
      usernameInput.focus();
    } else if (passwordInput) {
      passwordInput.focus();
    }
    return false;
  }

  const originalLabel = loginBtn ? loginBtn.innerHTML : '';

  if (loginBtn) {
    loginBtn.disabled = true;
    loginBtn.classList.add('is-loading');
    loginBtn.textContent = 'Signing in\u2026';
  }

  try {
    const response = await fetch(`${API_BASE.replace(/\/$/, '')}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    let data = null;
    const raw = await response.text();
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (error) {
        data = { error: raw };
      }
    }

    if (!response.ok) {
      throw new Error((data && (data.error || data.message)) || 'Invalid username or password.');
    }

    const payload = data && data.data ? data.data : data;
    const token = payload && (payload.token || payload.accessToken || payload.jwt);

    if (!token) {
      throw new Error('Login succeeded but no session token was returned.');
    }

    const user =
      (payload && (payload.user || payload.userData)) || {
        username,
        fullName: username,
      };

    try {
      localStorage.setItem('sms_token', token);
      localStorage.setItem('sms_user', JSON.stringify(user));

      const remember = document.getElementById('rememberMe');
      if (remember && remember.checked) {
        localStorage.setItem('sms_remember_user', username);
      } else {
        localStorage.removeItem('sms_remember_user');
      }
    } catch (error) {
      throw new Error('Unable to save your session. Please check your browser storage settings.');
    }

    window.location.href = 'dashboard.html';
    return true;
  } catch (error) {
    let message = error && error.message ? error.message : 'Unable to sign in. Please try again.';
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      message = 'Cannot reach the server. Make sure the API is running and try again.';
    }
    setLoginError(message);
    if (passwordInput) {
      passwordInput.select();
    }
    return false;
  } finally {
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.classList.remove('is-loading');
      loginBtn.innerHTML = originalLabel;
    }
  }
}

/* --------------------------------------------------------------------------
   Route guard
   -------------------------------------------------------------------------- */
function requireAuth() {
  let token = null;
  try {
    token = localStorage.getItem('sms_token');
  } catch (error) {
    token = null;
  }

  if (!token) {
    window.location.href = 'index.html';
    return false;
  }

  const user = readStoredUser();
  const name = (user && (user.fullName || user.name || user.username)) || '';

  const userEl = document.getElementById('currentUser');
  if (userEl && name) {
    userEl.textContent = name;
  }

  return true;
}

/* --------------------------------------------------------------------------
   Logout
   -------------------------------------------------------------------------- */
function logout() {
  try {
    localStorage.removeItem('sms_token');
    localStorage.removeItem('sms_user');
  } catch (error) {
    /* Ignore storage failures and continue to the login page. */
  }
  window.location.href = 'index.html';
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', function () {
  if (isLoginPage()) {
    const usernameInput = document.getElementById('username');
    const remember = document.getElementById('rememberMe');

    try {
      const remembered = localStorage.getItem('sms_remember_user');
      if (remembered && usernameInput) {
        usernameInput.value = remembered;
        if (remember) remember.checked = true;
        const passwordInput = document.getElementById('password');
        if (passwordInput) passwordInput.focus();
      }
    } catch (error) {
      /* Ignore unavailable storage. */
    }

    // Clear a stale inline error as soon as the user starts typing.
    const form = document.getElementById('loginForm');
    if (form) {
      form.addEventListener('input', function () {
        setLoginError('');
      });
    }
    return;
  }

  requireAuth();
});

/* --------------------------------------------------------------------------
   Global exposure
   -------------------------------------------------------------------------- */
window.handleLogin = handleLogin;
window.requireAuth = requireAuth;
window.logout = logout;
