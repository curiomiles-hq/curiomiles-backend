import express from 'express';
import { loadEnv } from './infrastructure/config/env.js';
import { createLogger } from './infrastructure/logging/logger.js';
import { createApp } from './main/app.js';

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

const configuredApp = createApp({ env, logger });

const app = express();
app.disable('x-powered-by');
app.use(configuredApp);

export default app;
