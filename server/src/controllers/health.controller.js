import mongoose from 'mongoose';
import { env } from '../config/env.js';

const DATABASE_STATES = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

export function health(_request, response) {
  const databaseState = DATABASE_STATES[mongoose.connection.readyState] ?? 'unknown';
  const healthy = databaseState === 'connected';

  response.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      status: healthy ? 'healthy' : 'degraded',
      environment: env.NODE_ENV,
      uptimeSec: Math.round(process.uptime()),
      database: databaseState,
      timestamp: new Date().toISOString(),
    },
  });
}
