// Every request to the backend goes through this file.
// Components never call fetch() directly, so URLs and error handling live in one place.

const API_URL = import.meta.env.VITE_API_URL || '/api';

// Same list as the backend model. Used for dropdowns and colours.
export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];

async function request(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when the server can't be reached at all
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data.message || 'Something went wrong');
    error.status = res.status; // lets callers react to 401 (logged out)
    throw error;
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),

  getApplications: (token, { status, search }) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return request(`/applications?${params}`, { token });
  },
  getSummary: (token) => request('/applications/summary', { token }),
  createApplication: (token, body) => request('/applications', { method: 'POST', body, token }),
  updateApplication: (token, id, body) => request(`/applications/${id}`, { method: 'PUT', body, token }),
  deleteApplication: (token, id) => request(`/applications/${id}`, { method: 'DELETE', token }),
};
