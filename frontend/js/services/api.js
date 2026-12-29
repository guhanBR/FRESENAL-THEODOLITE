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

// Phase 18: Player details, scores & progress
export function upsertPlayer(username, email = null) {
  return request('/players', {
    method: 'POST',
    body: JSON.stringify({ username, email }),
  });
}

export function fetchPlayerProgress(username) {
  return request(`/players/${encodeURIComponent(username)}/progress`);
}

export function saveGameScore(payload) {
  return request('/scores', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchLeaderboard(levelId = null, limit = 20) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (levelId) query.set('levelId', String(levelId));
  return request(`/scores?${query.toString()}`);
}
