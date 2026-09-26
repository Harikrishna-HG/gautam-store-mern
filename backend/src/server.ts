import type { Server } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { runSeed } from './data/seed.js';

const SHUTDOWN_GRACE_MS = 10_000;

/**
 * Starts the HTTP server only after the database is reachable, so the process
 * never accepts traffic it cannot serve.
 */
const start = async (): Promise<void> => {
  await connectDatabase();

  // A fresh database is unusable until the catalogue exists, and SEED_ON_START
  // spares a developer from remembering a second terminal. It runs before
  // listen() for the same reason the connection does: never accept traffic the
  // process cannot yet serve. Production should prefer the explicit one-shot
  // `npm run seed`, which surfaces failures in a deploy log instead of a
  // restart loop.
  if (env.SEED_ON_START) {
    const result = await runSeed();
    logger.info(result, 'SEED_ON_START enabled, catalogue ensured');
  }

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, cors: env.CORS_ORIGINS },
      `Gautam Store API listening on port ${env.PORT}`,
    );
  });

  // Slowloris mitigation: a client gets a limited window to send its headers.
  server.headersTimeout = 65_000;
  server.requestTimeout = 30_000;
  server.keepAliveTimeout = 61_000;

  let shuttingDown = false;

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down gracefully');

    // Force-exit if a hung connection prevents the close from completing.
    const forceExit = setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_GRACE_MS);
    forceExit.unref();

    server.close((error) => {
      if (error) {
        logger.error({ err: error }, 'Error closing HTTP server');
        process.exit(1);
      }

      void disconnectDatabase()
        .then(() => {
          clearTimeout(forceExit);
          logger.info('Shutdown complete');
          process.exit(0);
        })
        .catch((err: unknown) => {
          logger.error({ err }, 'Error closing database connection');
          process.exit(1);
        });
    });
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'Unhandled promise rejection');
  });

  process.on('uncaughtException', (error) => {
    // The process state is no longer trustworthy after an uncaught throw, so
    // log and let the platform orchestrator restart a clean instance.
    logger.fatal({ err: error }, 'Uncaught exception, exiting');
    shutdown('uncaughtException');
    setTimeout(() => process.exit(1), 1_000).unref();
  });
};

start().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start server');
  process.exit(1);
});
