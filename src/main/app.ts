import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import helmetModule from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import type { Env } from '../infrastructure/config/env.js';
import { createErrorHandler } from '../presentation/http/middlewares/error-handler.middleware.js';
import { notFoundHandler } from '../presentation/http/middlewares/not-found.middleware.js';
import { createApiRouter } from '../presentation/http/routes/api.routes.js';
import type { Container } from './container.js';

// Helmet ships hybrid CJS/ESM declarations. Some build toolchains (including
// Vercel's) resolve the CJS declaration, where the default import is typed as
// the module namespace instead of the callable middleware factory. Cast it
// back so type-checking does not depend on the resolver.
const helmet = helmetModule as unknown as () => RequestHandler;

export interface AppDependencies {
  env: Env;
  logger: Logger;
  container: Container;
  /**
   * Optional middleware mounted at `/api/v1` before the API router. Serverless
   * entrypoints use it to make sure the database connection is ready.
   */
  beforeApiRoutes?: RequestHandler;
}

function parseCorsOrigins(value: string): string | string[] {
  const trimmed = value.trim();
  if (trimmed === '*') {
    return '*';
  }

  return trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createApp({ env, logger, container, beforeApiRoutes }: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');

  // Security headers, CORS, body parsing, and structured request logging.
  app.use(helmet());
  app.use(cors({ origin: parseCorsOrigins(env.CORS_ORIGIN) }));
  app.use(express.json({ limit: '1mb' }));
  app.use(pinoHttp({ logger }));

  app.get('/health', (_request, response) => {
    response.status(200).json({
      status: 'ok',
      service: 'curiomiles-backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  if (beforeApiRoutes) {
    app.use('/api/v1', beforeApiRoutes);
  }

  app.use(
    '/api/v1',
    createApiRouter({
      activityController: container.activityController,
      authController: container.authController,
      authMiddleware: container.authMiddleware,
      departmentController: container.departmentController,
      designationController: container.designationController,
      destinationCategoryController: container.destinationCategoryController,
      destinationController: container.destinationController,
      geoController: container.geoController,
      geoImportController: container.geoImportController,
      permissionController: container.permissionController,
      requirePermission: container.requirePermission,
      stayController: container.stayController,
      supplyOptionController: container.supplyOptionController,
      transportController: container.transportController,
      userController: container.userController,
    }),
  );

  // Order matters: 404 first, then the centralized error handler.
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
