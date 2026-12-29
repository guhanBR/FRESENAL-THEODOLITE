const API_BASE = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `HTTP ${response.status}`);
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}

export function fetchHealth() {
  return request('/health');
}

export function fetchObservations() {
  return request('/observations');
}

export function saveObservation(payload) {
  return request('/observations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
