const TOKEN_KEY = 'lifelink_tab_jwt_token';
const LEGACY_SHARED_KEY = 'lifelink_jwt_token';

export function getStoredToken() {
  // Clean up any legacy shared localStorage token from earlier sessions so tabs stay isolated
  if (localStorage.getItem(LEGACY_SHARED_KEY)) {
    localStorage.removeItem(LEGACY_SHARED_KEY);
  }
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  localStorage.removeItem(LEGACY_SHARED_KEY);
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(path, {
    method,
    headers,
    body: payload,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response' };
  }

  if (!res.ok) {
    const fallbackMessage =
      res.status === 502 || res.status === 504
        ? 'Backend server is not reachable on port 5000. Start the backend and check MongoDB Atlas Network Access.'
        : `Request failed with status ${res.status}`;
    const err = new Error(data?.error || fallbackMessage);
    err.status = res.status;
    throw err;
  }

  return data;
}
