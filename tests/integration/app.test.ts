import type { RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URL: 'mongodb://127.0.0.1:27017/curiomiles_test',
  MONGODB_DB_NAME: 'curiomiles_test',
  LOG_LEVEL: 'silent',
  JWT_SECRET: 'integration-test-secret-at-least-32-characters',
});

describe('createApp beforeApiRoutes', () => {
  it('runs before API routes but not for health checks', async () => {
    const beforeApiRoutesMock = vi.fn();
    const beforeApiRoutes: RequestHandler = (_request, _response, next) => {
      beforeApiRoutesMock();
      next();
    };

    const app = createApp({
      env,
      logger: createLogger(env),
      container: buildContainer(env),
      beforeApiRoutes,
    });

    const healthResponse = await request(app).get('/health');

    expect(healthResponse.status).toBe(200);
    expect(beforeApiRoutesMock).not.toHaveBeenCalled();

    // The empty payload fails validation, so no database access is needed.
    const invalidResponse = await request(app).post('/api/v1/users').send({});

    expect(invalidResponse.status).toBe(400);
    expect(beforeApiRoutesMock).toHaveBeenCalledTimes(1);
  });
});
