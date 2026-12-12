import type { Server } from 'node:http';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { createLogger, type Logger } from '../infrastructure/logging/logger.js';
import { createApp } from './app.js';
import { buildContainer } from './container.js';

async function bootstrap(): Promise<void> {
  try {
    // .env is optional when configuration comes from the process environment.
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }

  const env = loadEnv();
  const logger = createLogger(env);

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  logger.info('Connected to MongoDB.');

  const app = createApp({ env, logger, container: buildContainer(env) });

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'Curiomiles backend is listening.');
  });

  registerShutdownHandlers(server, logger);
}

function registerShutdownHandlers(server: Server, logger: Logger): void {
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger.info({ signal }, 'Shutting down gracefully.');

    // Do not let a stuck connection keep the process alive forever.
    const forceExit = setTimeout(() => {
      logger.error('Forced shutdown after 10s timeout.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      await disconnectFromDatabase();
      clearTimeout(forceExit);
      logger.info('Shutdown complete.');
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, 'Error during shutdown.');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start the Curiomiles backend.', error);
  process.exit(1);
});
