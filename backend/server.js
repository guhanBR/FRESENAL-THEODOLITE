import express from 'express';
import cors from 'cors';
import path from 'path';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './config/db.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.routes.js';
import observationsRoutes from './routes/observations.routes.js';
import playersRoutes from './routes/players.routes.js';
import scoresRoutes from './routes/scores.routes.js';

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// API Routes
app.use('/api/health', healthRoutes);
app.use('/api/observations', observationsRoutes);
app.use('/api/players', playersRoutes);
app.use('/api/scores', scoresRoutes);

// Static Frontend Files
app.use(express.static(env.frontendDir));

// Fallback to SPA index for non-API GET requests
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  return res.sendFile(path.join(env.frontendDir, 'index.html'));
});

// Error Handling
app.use('/api/*', notFoundHandler);
app.use(errorHandler);

async function startServer() {
  const dbStatus = await checkDatabaseConnection();

  app.listen(env.port, env.host, () => {
    console.log(`Fresenal Theodolite server running at http://${env.host}:${env.port}`);
    console.log(`Environment: ${env.nodeEnv}`);
    if (dbStatus.connected) {
      console.log(`MySQL: connected (${dbStatus.database} @ ${dbStatus.host}:${dbStatus.port})`);
    } else {
      console.log(`MySQL: not connected (${dbStatus.error}) — server started in ready mode.`);
    }
  });
}

startServer();
