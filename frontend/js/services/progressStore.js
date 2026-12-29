import { saveGameScore, fetchPlayerProgress } from './api.js';

const STORAGE_KEY = 'fresenal_theodolite_progress_v1';

function defaultState() {
  return {
    player: { username: 'Guest Surveyor' },
    levels: {},
    scores: [],
  };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      player: parsed.player || { username: 'Guest Surveyor' },
      levels: parsed.levels || {},
      scores: Array.isArray(parsed.scores) ? parsed.scores : [],
    };
  } catch {
    return defaultState();
  }
}

function writeLocal(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function getPlayerUsername() {
  return readLocal().player.username;
}

export function setPlayerUsername(name) {
  const clean = String(name || '').trim().slice(0, 60) || 'Guest Surveyor';
  const state = readLocal();
  state.player.username = clean;
  writeLocal(state);
  return clean;
}

export function getLocalProgress() {
  return readLocal();
}

/**
 * Always saves the game result immediately to localStorage, then attempts
 * to persist to the Express/MySQL API. Falls back seamlessly if offline.
 */
export async function recordGameResult(result) {
  const state = readLocal();
  const username = state.player.username || 'Guest Surveyor';
  const entry = {
    username,
    levelId: Number(result.levelId) || 1,
    levelName: String(result.levelName || 'Level 1'),
    score: Math.max(0, Number(result.score) || 0),
    precisionBonus: Math.max(0, Number(result.precisionBonus) || 0),
    penalties: Math.max(0, Number(result.penalties) || 0),
    beaconsConnected: Math.max(0, Number(result.beaconsConnected) || 0),
    beaconsTotal: Math.max(0, Number(result.beaconsTotal) || 0),
    completed: Boolean(result.completed),
    durationSeconds: result.durationSeconds ?? null,
    savedAt: new Date().toISOString(),
  };

  // 1. Always persist locally first
  const key = String(entry.levelId);
  const existing = state.levels[key] || {
    levelId: entry.levelId,
    levelName: entry.levelName,
    bestScore: 0,
    completed: false,
    completions: 0,
  };
  state.levels[key] = {
    ...existing,
    levelName: entry.levelName,
    bestScore: Math.max(existing.bestScore, entry.score),
    completed: existing.completed || entry.completed,
    completions: existing.completions + (entry.completed ? 1 : 0),
    lastPlayedAt: entry.savedAt,
  };
  state.scores.unshift(entry);
  state.scores = state.scores.slice(0, 30);
  writeLocal(state);

  // 2. Sync to MySQL backend when available
  try {
    const res = await saveGameScore(entry);
    return { synced: true, storage: 'mysql+localStorage', data: res.data };
  } catch (error) {
    return {
      synced: false,
      storage: 'localStorage',
      error: error.message,
    };
  }
}

export async function loadProgressWithFallback(username = getPlayerUsername()) {
  try {
    const res = await fetchPlayerProgress(username);
    return { source: 'mysql', data: res.data };
  } catch {
    return { source: 'localStorage', data: readLocal() };
  }
}
