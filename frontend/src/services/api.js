const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

export const SESSION_EXPIRED_EVENT = 'learnspace:session-expired';

export function getAccessToken() {
  return localStorage.getItem('access_token') || localStorage.getItem('token');
}

export function getRefreshToken() {
  return localStorage.getItem('refresh_token') || localStorage.getItem('refreshToken');
}

export function storeTokens({ access_token, refresh_token }) {
  if (access_token) {
    localStorage.setItem('access_token', access_token);
    localStorage.setItem('token', access_token);
  }
  if (refresh_token) {
    localStorage.setItem('refresh_token', refresh_token);
    localStorage.setItem('refreshToken', refresh_token);
  }
}

export function clearTokens() {
  ['access_token', 'token', 'refresh_token', 'refreshToken', 'user'].forEach((key) => localStorage.removeItem(key));
}

/** Builds an absolute URL for a backend path (used for file downloads like certificate PDFs). */
export function apiUrl(endpoint) {
  return `${BASE_URL}${endpoint}`;
}

function buildUrl(endpoint, params) {
  let url = `${BASE_URL}${endpoint}`;
  if (params && typeof params === 'object') {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, String(val));
      }
    });
    const query = searchParams.toString();
    if (query) url += (url.includes('?') ? '&' : '?') + query;
  }
  return url;
}

/** Turns a FastAPI error body into one readable sentence. */
function extractMessage(errorData, status) {
  if (typeof errorData?.message === 'string' && errorData.message.trim()) {
    return errorData.message.trim();
  }
  const detail = errorData?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length) {
    // Pydantic validation errors: [{ loc: ['body', 'email'], msg: '...' }]
    return detail
      .map((item) => {
        const field = Array.isArray(item?.loc) ? item.loc.filter((p) => p !== 'body').join('.') : '';
        const msg = String(item?.msg || 'Invalid value').replace(/^Value error, /, '');
        return field ? `${field}: ${msg}` : msg;
      })
      .join('; ');
  }
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'The requested item was not found.';
  if (status >= 500) return 'The server ran into a problem. Please try again in a moment.';
  return `Request failed (${status})`;
}

// One refresh request shared by every call that hits a 401 at the same time.
let refreshPromise = null;

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (!data?.access_token) return false;
        storeTokens(data);
        return true;
      } catch {
        return false;
      } finally {
        // Let the next 401 (after this round) start a fresh refresh.
        setTimeout(() => {
          refreshPromise = null;
        }, 0);
      }
    })();
  }
  return refreshPromise;
}

const NO_REFRESH_PATHS = ['/auth/login', '/auth/token', '/auth/refresh', '/auth/register', '/auth/logout'];

export async function apiClient(endpoint, { body, params, headers: extraHeaders, _retried, ...customConfig } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = isFormData ? {} : { 'Content-Type': 'application/json' };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const config = {
    method: body ? 'POST' : 'GET',
    ...customConfig,
    headers: { ...headers, ...extraHeaders },
  };
  if (body !== undefined && body !== null) {
    config.body = isFormData ? body : JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(buildUrl(endpoint, params), config);
  } catch (networkErr) {
    const error = new Error('Cannot reach the server. Check your connection and that the API is running.');
    error.isNetworkError = true;
    error.cause = networkErr;
    throw error;
  }

  if (response.status === 401 && !_retried && token && !NO_REFRESH_PATHS.some((p) => endpoint.startsWith(p))) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiClient(endpoint, { body, params, headers: extraHeaders, _retried: true, ...customConfig });
    }
    clearTokens();
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(extractMessage(errorData, response.status));
    error.status = response.status;
    error.data = errorData;
    throw error;
  }

  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/** Fetches a binary file (e.g. a PDF) with auth and returns a Blob. */
export async function apiBlob(endpoint) {
  const token = getAccessToken();
  const response = await fetch(buildUrl(endpoint), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(extractMessage(errorData, response.status));
    error.status = response.status;
    throw error;
  }
  return response.blob();
}
