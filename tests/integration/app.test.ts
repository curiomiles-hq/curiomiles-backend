import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

const env = loadEnv({
  NODE_ENV: 'test',
  MONGODB_URL: 'mongodb://127.0.0.1:27017/curiomiles_test',
  MONGODB_DB_NAME: 'curiomiles_test',
  LOG_LEVEL: 'silent',
});

const app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });

describe('base HTTP app', () => {
  it('serves the health check', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'curiomiles-backend',
    });
  });

  it('returns a JSON error for unknown routes', async () => {
    const response = await request(app).get('/missing');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      error: { code: 'ROUTE_NOT_FOUND' },
    });
  });
});
