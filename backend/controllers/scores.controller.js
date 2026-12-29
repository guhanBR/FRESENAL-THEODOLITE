import { pool } from '../config/db.js';
import { ensurePlayer, sanitizeUsername } from './players.controller.js';

const DB_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ER_BAD_DB_ERROR',
  'ER_NO_SUCH_TABLE',
  'ER_ACCESS_DENIED_ERROR',
]);

function handleDbError(error, res, next) {
  if (DB_UNAVAILABLE_CODES.has(error.code)) {
    return res.status(503).json({
      ok: false,
      fallback: 'localStorage',
      error: 'Database unavailable or schema not initialized. Score saved in localStorage only.',
      code: error.code,
    });
  }
  return next(error);
}

export async function saveScore(req, res, next) {
  const {
    username,
    levelId,
    levelName,
    score = 0,
    precisionBonus = 0,
    penalties = 0,
    beaconsConnected = 0,
    beaconsTotal = 0,
    completed = false,
    durationSeconds = null,
  } = req.body || {};

  const cleanUser = sanitizeUsername(username) || 'Guest Surveyor';
  const parsedLevelId = Number.parseInt(levelId, 10);
  const parsedScore = Math.max(0, Number.parseInt(score, 10) || 0);

  if (!Number.isFinite(parsedLevelId) || parsedLevelId < 1) {
    return res.status(400).json({ ok: false, error: 'levelId must be a positive integer.' });
  }

  const cleanLevelName = String(levelName || `Level ${parsedLevelId}`).trim().slice(0, 120);
  const cleanPrecision = Math.max(0, Number.parseInt(precisionBonus, 10) || 0);
  const cleanPenalties = Math.max(0, Number.parseInt(penalties, 10) || 0);
  const cleanConnected = Math.max(0, Number.parseInt(beaconsConnected, 10) || 0);
  const cleanTotal = Math.max(0, Number.parseInt(beaconsTotal, 10) || 0);
  const isCompleted = completed ? 1 : 0;
  const cleanDuration = durationSeconds === null ? null : Math.max(0, Number.parseInt(durationSeconds, 10) || 0);

  try {
    const player = await ensurePlayer(cleanUser);

    const [insertResult] = await pool.execute(
      `INSERT INTO game_scores
        (player_id, level_id, level_name, score, precision_bonus, penalties, beacons_connected, beacons_total, completed, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        player.id,
        parsedLevelId,
        cleanLevelName,
        parsedScore,
        cleanPrecision,
        cleanPenalties,
        cleanConnected,
        cleanTotal,
        isCompleted,
        cleanDuration,
      ]
    );

    await pool.execute(
      `INSERT INTO level_progress (player_id, level_id, level_name, best_score, completed, completions)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         level_name = VALUES(level_name),
         best_score = GREATEST(best_score, VALUES(best_score)),
         completed = GREATEST(completed, VALUES(completed)),
         completions = completions + VALUES(completions)`,
      [player.id, parsedLevelId, cleanLevelName, parsedScore, isCompleted, isCompleted]
    );

    return res.status(201).json({
      ok: true,
      data: {
        id: insertResult.insertId,
        username: player.username,
        levelId: parsedLevelId,
        levelName: cleanLevelName,
        score: parsedScore,
        completed: Boolean(isCompleted),
      },
    });
  } catch (error) {
    return handleDbError(error, res, next);
  }
}

export async function listScores(req, res, next) {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '20', 10) || 20));
  const levelId = req.query.levelId ? Number.parseInt(req.query.levelId, 10) : null;

  try {
    let query = `
      SELECT s.id, p.username, s.level_id, s.level_name, s.score, s.precision_bonus,
             s.penalties, s.beacons_connected, s.beacons_total, s.completed,
             s.duration_seconds, s.created_at
      FROM game_scores s
      JOIN players p ON p.id = s.player_id
    `;
    const params = [];

    if (levelId && Number.isFinite(levelId)) {
      query += ' WHERE s.level_id = ?';
      params.push(levelId);
    }

    query += ` ORDER BY s.score DESC, s.created_at DESC LIMIT ${limit}`;

    const [rows] = await pool.query(query, params);
    return res.status(200).json({ ok: true, data: rows });
  } catch (error) {
    return handleDbError(error, res, next);
  }
}
