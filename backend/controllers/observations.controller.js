import { pool } from '../config/db.js';

export async function listObservations(_req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, station_name, azimuth_deg, elevation_deg, fresnel_zone_radius_m, notes, created_at FROM observations ORDER BY created_at DESC LIMIT 100'
    );
    res.status(200).json({ ok: true, data: rows });
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ER_BAD_DB_ERROR' || error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_ACCESS_DENIED_ERROR') {
      return res.status(503).json({
        ok: false,
        error: 'Database is not yet available or initialized. Run backend/sql/schema.sql after starting MySQL.',
        code: error.code,
      });
    }
    return next(error);
  }
}

export async function createObservation(req, res, next) {
  const { stationName, azimuthDeg, elevationDeg, fresnelZoneRadiusM = null, notes = '' } = req.body || {};

  if (!stationName || typeof azimuthDeg !== 'number' || typeof elevationDeg !== 'number') {
    return res.status(400).json({
      ok: false,
      error: 'stationName (string), azimuthDeg (number), and elevationDeg (number) are required.',
    });
  }

  try {
    const [result] = await pool.execute(
      'INSERT INTO observations (station_name, azimuth_deg, elevation_deg, fresnel_zone_radius_m, notes) VALUES (?, ?, ?, ?, ?)',
      [String(stationName).trim(), azimuthDeg, elevationDeg, fresnelZoneRadiusM, String(notes).trim()]
    );

    return res.status(201).json({
      ok: true,
      data: {
        id: result.insertId,
        station_name: String(stationName).trim(),
        azimuth_deg: azimuthDeg,
        elevation_deg: elevationDeg,
        fresnel_zone_radius_m: fresnelZoneRadiusM,
        notes: String(notes).trim(),
      },
    });
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ER_BAD_DB_ERROR' || error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_ACCESS_DENIED_ERROR') {
      return res.status(503).json({
        ok: false,
        error: 'Database is not yet available or initialized. Run backend/sql/schema.sql after starting MySQL.',
        code: error.code,
      });
    }
    return next(error);
  }
}
