import { Router } from 'express';
import mongoose from 'mongoose';

export const healthRouter = Router();

/**
 * Liveness + readiness in one. Render polls this to decide whether to route
 * traffic and to restart a wedged instance, so it must reflect the real state
 * of the database connection rather than a hardcoded "ok".
 */
healthRouter.get('/', (_req, res) => {
  const databaseStates: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const state = mongoose.connection.readyState;
  const status = databaseStates[state] ?? 'unknown';
  const healthy = state === mongoose.ConnectionStates.connected;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? '1.0.0',
    checks: { database: status },
  });
});
