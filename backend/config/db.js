import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  connectTimeout: 5000,
});

export async function checkDatabaseConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.ping();
    return {
      connected: true,
      database: env.db.database,
      host: env.db.host,
      port: env.db.port,
    };
  } catch (error) {
    return {
      connected: false,
      database: env.db.database,
      host: env.db.host,
      port: env.db.port,
      error: error.code || error.message,
    };
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
