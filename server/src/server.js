import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { monitorScheduler } from './workers/scheduler.js';

const SHUTDOWN_GRACE_MS = 10_000;

let server = null;
let shuttingDown = false;

async function start() {
  await connectDatabase();

  server = http.createServer(createApp());
  server.requestTimeout = 30_000;
  server.headersTimeout = 35_000;

  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      reject(error);
    };

    const onListening = () => {
      server.off('error', onError);
      resolve();
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(env.PORT);
  });

  logger.info(
    {
      port: env.PORT,
      environment: env.NODE_ENV,
      schedulerTickMs: env.SCHEDULER_TICK_MS,
    },
    'PulseWatch API listening',
  );

  monitorScheduler.start();
}

async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info({ signal }, 'Shutting down PulseWatch API');

  const forceExitTimer = setTimeout(() => {
    logger.error('Shutdown grace period elapsed; forcing process exit');
    process.exit(1);
  }, SHUTDOWN_GRACE_MS);

  forceExitTimer.unref?.();

  try {
    await monitorScheduler.stop();

    if (server) {
      await new Promise((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections?.();
      });
      server = null;
    }

    await disconnectDatabase();

    clearTimeout(forceExitTimer);
    logger.info('Shutdown complete');
    process.exit(exitCode);
  } catch (error) {
    logger.error({ err: error }, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT', 0);
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM', 0);
});

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  logger.error({ err: error }, 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});

start().catch(async (error) => {
  logger.fatal({ err: error }, 'PulseWatch API failed to start');

  try {
    await disconnectDatabase();
  } catch {
    // The original startup error is the one worth reporting.
  }

  process.exit(1);
});
