/* ==========================================================================
   SMS Portal — api.js
   Shared API client, token handling and toast notifications.
   Loaded first on every page.
   ========================================================================== */
'use strict';

const API_BASE = window.SMS_API_BASE || 'http://localhost:3000/api';

/* --------------------------------------------------------------------------
   Token helpers
   -------------------------------------------------------------------------- */
function getStoredToken() {
  try {
    return localStorage.getItem('sms_token');
  } catch (error) {
    return null;
  }
}

function clearSession() {
  try {
    localStorage.removeItem('sms_token');
    localStorage.removeItem('sms_user');
  } catch (error) {
    /* Storage may be unavailable (private mode); nothing else to do. */
  }
}

function isLoginLocation() {
  const path = window.location.pathname;
  return path === '/' || path === '' || /index\.html?$/i.test(path);
}

/* --------------------------------------------------------------------------
   apiFetch
   -------------------------------------------------------------------------- */
async function apiFetch(endpoint, options = {}) {
  const path = String(endpoint || '');
  const url = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;

  const headers = Object.assign({}, options.headers || {});
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (!isFormData && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getStoredToken();
  if (token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, Object.assign({}, options, { headers }));
  } catch (error) {
    const message = 'Network error. Please check your connection and try again.';
    showToast(message, 'error');
    throw new Error(message);
  }

  let data = null;
  const raw = await response.text();
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch (error) {
      data = { error: raw };
    }
  }

  if (response.status === 401) {
    clearSession();
    if (!isLoginLocation()) {
      window.location.href = 'index.html';
    }
    throw new Error((data && data.error) || 'Your session has expired. Please sign in again.');
  }

  if (!response.ok) {
    const message = (data && (data.error || data.message)) || `HTTP ${response.status}`;
    showToast(message, 'error');
    throw new Error(message);
  }

  return data;
}

/* --------------------------------------------------------------------------
   Convenience wrappers
   -------------------------------------------------------------------------- */
const api = {
  get(endpoint, options = {}) {
    return apiFetch(endpoint, Object.assign({}, options, { method: 'GET' }));
  },

  post(endpoint, body, options = {}) {
    return apiFetch(
      endpoint,
      Object.assign({}, options, {
        method: 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    );
  },

  put(endpoint, body, options = {}) {
    return apiFetch(
      endpoint,
      Object.assign({}, options, {
        method: 'PUT',
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    );
  },

  patch(endpoint, body, options = {}) {
    return apiFetch(
      endpoint,
      Object.assign({}, options, {
        method: 'PATCH',
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    );
  },

  delete(endpoint, options = {}) {
    return apiFetch(endpoint, Object.assign({}, options, { method: 'DELETE' }));
  },
};

/* --------------------------------------------------------------------------
   Toasts
   -------------------------------------------------------------------------- */
const TOAST_ICONS = {
  success: '\u2713',
  error: '\u2715',
  warning: '\u26A0',
  info: 'i',
};

function getToastContainer() {
  let container = document.getElementById('sms-toasts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'sms-toasts';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
  }
  return container;
}

function showToast(message, type = 'info') {
  const container = getToastContainer();
  const tone = TOAST_ICONS[type] ? type : 'info';

  const toast = document.createElement('div');
  toast.className = `toast toast--${tone}`;
  toast.setAttribute('role', tone === 'error' ? 'alert' : 'status');

  const icon = document.createElement('span');
  icon.className = 'toast__icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = TOAST_ICONS[tone];

  const text = document.createElement('span');
  text.className = 'toast__message';
  text.textContent = String(message);

  toast.appendChild(icon);
  toast.appendChild(text);
  container.appendChild(toast);

  // Keep the stack tidy.
  while (container.children.length > 5) {
    container.removeChild(container.firstElementChild);
  }

  requestAnimationFrame(() => {
    toast.classList.add('toast--show');
  });

  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    toast.classList.remove('toast--show');
    window.setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 220);
  };

  toast.addEventListener('click', remove);
  window.setTimeout(remove, 3500);
}

/* --------------------------------------------------------------------------
   Global exposure
   -------------------------------------------------------------------------- */
window.API_BASE = API_BASE;
window.apiFetch = apiFetch;
window.api = api;
window.showToast = showToast;
window.clearSession = clearSession;
