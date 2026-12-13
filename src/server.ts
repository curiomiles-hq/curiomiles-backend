import express from 'express';
import { loadEnv } from './infrastructure/config/env.js';
import { connectToDatabase } from './infrastructure/database/mongoose/connection.js';
import { createLogger } from './infrastructure/logging/logger.js';
import { createApp } from './main/app.js';
import { buildContainer } from './main/container.js';

/**
 * Vercel entrypoint.
 *
 * Vercel detects Express apps from an entry file named `server`, `app`, or
 * `index` at the repository root or inside `src/`, and only when that file
 * imports the `express` package itself. The configured application is mounted
 * on an Express app created here so the default export satisfies that
 * detection. Keep the long-running bootstrap in `src/main/server.ts` for local
 * development and container hosting.
 */
const env = loadEnv();
const logger = createLogger(env);

let databaseConnection: Promise<void> | null = null;

function connectDatabase(): Promise<void> {
  databaseConnection ??= connectToDatabase({
    url: env.MONGODB_URL,
    name: env.MONGODB_DB_NAME,
  }).catch((error: unknown) => {
    // Do not cache a rejected promise: the next request may retry.
    databaseConnection = null;
    throw error;
  });

  return databaseConnection;
}

const configuredApp = createApp({
  env,
  logger,
  container: buildContainer(env),
  beforeApiRoutes: async (_request, _response, next) => {
    try {
      await connectDatabase();
      next();
    } catch (error) {
      next(error);
    }
  },
});

const app = express();
app.disable('x-powered-by');
app.use(configuredApp);

export default app;
