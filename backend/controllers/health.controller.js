import { checkDatabaseConnection } from '../config/db.js';
import { env } from '../config/env.js';

export async function getHealth(_req, res) {
  const database = await checkDatabaseConnection();

  res.status(200).json({
    ok: true,
    service: 'fresenal-theodolite',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database,
  });
}
