import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

const CREATE_USER_PAYLOAD = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct-horse',
};

describe('Users HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();

    const env = loadEnv({
      ...process.env,
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'integration-test-secret-at-least-32-characters',
      JWT_EXPIRES_IN: '1h',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await UserModel.init();

    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  it('creates a user, then fetches it by id', async () => {
    const createResponse = await request(app).post('/api/v1/users').send(CREATE_USER_PAYLOAD);

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.data).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(createResponse.body.data).not.toHaveProperty('passwordHash');

    const id = createResponse.body.data.id as string;
    const getResponse = await request(app).get(`/api/v1/users/${id}`);

    expect(getResponse.status).toBe(200);
    expect(getResponse.body.data.id).toBe(id);
    expect(getResponse.body.data.email).toBe('ada@example.com');
  });

  it('returns 409 for duplicate emails', async () => {
    await request(app).post('/api/v1/users').send(CREATE_USER_PAYLOAD).expect(201);

    const response = await request(app)
      .post('/api/v1/users')
      .send({ ...CREATE_USER_PAYLOAD, name: 'Another Ada' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('USER_EMAIL_ALREADY_EXISTS');
  });

  it('returns 400 for invalid payloads', async () => {
    const response = await request(app)
      .post('/api/v1/users')
      .send({ name: 'A', email: 'nope', password: 'x' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(expect.any(Array));
  });

  it('returns 404 for unknown users', async () => {
    const response = await request(app).get('/api/v1/users/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('lists users with pagination metadata', async () => {
    await request(app).post('/api/v1/users').send(CREATE_USER_PAYLOAD).expect(201);
    await request(app)
      .post('/api/v1/users')
      .send({ name: 'Grace Hopper', email: 'grace@example.com', password: 'correct-horse' })
      .expect(201);

    const response = await request(app).get('/api/v1/users?limit=1&offset=0');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toEqual({ total: 2, limit: 1, offset: 0 });
  });

  it('exposes a health endpoint', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', service: 'curiomiles-backend' });
  });
});
