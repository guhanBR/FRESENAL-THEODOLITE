import { pool } from '../config/db.js';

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
      error: 'Database unavailable or schema not initialized. Game continues using localStorage.',
      code: error.code,
    });
  }
  return next(error);
}

export function sanitizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 60);
}

export async function ensurePlayer(username, email = null) {
  await pool.execute(
    'INSERT INTO players (username, email) VALUES (?, ?) ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP',
    [username, email ? String(email).trim().slice(0, 160) : null]
  );
  const [rows] = await pool.execute(
    'SELECT id, username, email, created_at, updated_at FROM players WHERE username = ? LIMIT 1',
    [username]
  );
  return rows[0];
}

export async function upsertPlayer(req, res, next) {
  const username = sanitizeUsername(req.body?.username);
  const email = req.body?.email ? String(req.body.email).trim() : null;

  if (!username || username.length < 2) {
    return res.status(400).json({
      ok: false,
      error: 'username is required and must be at least 2 alphanumeric characters.',
    });
  }

  try {
    const player = await ensurePlayer(username, email);
    return res.status(200).json({ ok: true, data: player });
  } catch (error) {
    return handleDbError(error, res, next);
  }
}

export async function getPlayerProgress(req, res, next) {
  const username = sanitizeUsername(req.params.username);
  if (!username) {
    return res.status(400).json({ ok: false, error: 'Valid username parameter is required.' });
  }

  try {
    const [playerRows] = await pool.execute(
      'SELECT id, username, email, created_at, updated_at FROM players WHERE username = ? LIMIT 1',
      [username]
    );

    if (!playerRows.length) {
      return res.status(404).json({ ok: false, error: `Player "${username}" not found.` });
    }

    const player = playerRows[0];
    const [progress] = await pool.execute(
      'SELECT level_id, level_name, best_score, completed, completions, last_played_at FROM level_progress WHERE player_id = ? ORDER BY level_id ASC',
      [player.id]
    );
    const [scores] = await pool.execute(
      'SELECT id, level_id, level_name, score, precision_bonus, penalties, beacons_connected, beacons_total, completed, duration_seconds, created_at FROM game_scores WHERE player_id = ? ORDER BY created_at DESC LIMIT 20',
      [player.id]
    );

    const totalCompleted = progress.reduce((sum, row) => sum + Number(row.completions || 0), 0);
    return res.status(200).json({
      ok: true,
      data: {
        player,
        summary: {
          levelsCleared: progress.filter((row) => Boolean(row.completed)).length,
          totalCompletedGames: totalCompleted,
          bestOverallScore: progress.reduce((max, row) => Math.max(max, Number(row.best_score || 0)), 0),
        },
        progress,
        recentScores: scores,
      },
    });
  } catch (error) {
    return handleDbError(error, res, next);
  }
}
