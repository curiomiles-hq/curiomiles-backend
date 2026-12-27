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

describe('Users HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let basePayload: Record<string, unknown>;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();

    const env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await UserModel.init();

    basePayload = {
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designation: 'Operations Executive',
      department: 'Operations',
    };

    app = createApp({ env, logger: createLogger(env), container: buildContainer() });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
  });

  async function createUser(overrides: Record<string, unknown> = {}) {
    const response = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, ...overrides });

    expect(response.status).toBe(201);
    return response.body.data as Record<string, unknown>;
  }

  it('creates a user and lists it with pagination meta and facets', async () => {
    const created = await createUser({ email: '  Rohit.Thakur@Curiomiles.com ' });

    expect(typeof created.id).toBe('string');
    expect(created).toMatchObject({
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designation: 'Operations Executive',
      department: 'Operations',
    });

    const listResponse = await request(app).get('/api/v1/users');

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0]).toEqual(created);
    expect(listResponse.body.meta).toEqual({
      page: 1,
      limit: 9,
      total: 1,
      totalPages: 1,
      facets: {
        departments: ['Operations'],
        designations: ['Operations Executive'],
      },
    });
  });

  it('filters by query params, searches names/email, and paginates results', async () => {
    await createUser({
      firstName: 'Aarav',
      lastName: 'Sharma',
      email: 'aarav.sharma@curiomiles.com',
      designation: 'Operations Executive',
      department: 'Operations',
    });
    await createUser({
      firstName: 'Diya',
      lastName: 'Patel',
      email: 'diya.patel@curiomiles.com',
      designation: 'Supply Manager',
      department: 'Supply',
    });
    await createUser({
      firstName: 'Kabir',
      lastName: 'Singh',
      email: 'kabir.singh@curiomiles.com',
      designation: 'Travel Consultant',
      department: 'Sales',
    });
    await createUser({
      firstName: 'Rohan',
      lastName: 'Mehta',
      email: 'rohan.mehta@curiomiles.com',
      designation: 'Operations Manager',
      department: 'Operations',
    });

    const pageOne = await request(app).get('/api/v1/users').query({ page: 1, limit: 2 });
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Aarav',
      'Diya',
    ]);
    expect(pageOne.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const pageTwo = await request(app).get('/api/v1/users').query({ page: 2, limit: 2 });
    expect(pageTwo.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Kabir',
      'Rohan',
    ]);

    const byFirstName = await request(app).get('/api/v1/users').query({ q: 'kabir' });
    expect(byFirstName.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Kabir',
    ]);

    const byFullName = await request(app).get('/api/v1/users').query({ q: 'rohan mehta' });
    expect(byFullName.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Rohan',
    ]);

    const byEmail = await request(app)
      .get('/api/v1/users')
      .query({ q: 'diya.patel@curiomiles.com' });
    expect(byEmail.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Diya',
    ]);

    const byDepartment = await request(app)
      .get('/api/v1/users')
      .query({ department: 'Operations' });
    expect(byDepartment.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Aarav',
      'Rohan',
    ]);
    expect(byDepartment.body.meta.facets).toEqual({
      departments: ['Operations', 'Sales', 'Supply'],
      designations: [
        'Operations Executive',
        'Operations Manager',
        'Supply Manager',
        'Travel Consultant',
      ],
    });

    const byDesignation = await request(app)
      .get('/api/v1/users')
      .query({ designation: 'Supply Manager' });
    expect(byDesignation.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Diya',
    ]);

    const combined = await request(app)
      .get('/api/v1/users')
      .query({ department: 'Operations', designation: 'Operations Manager' });
    expect(combined.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Rohan',
    ]);
  });

  it('rejects duplicate emails case-insensitively and enforces updates', async () => {
    await createUser();

    const duplicate = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, email: 'ROHIT.THAKUR@curiomiles.com' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ error: { code: 'USER_EMAIL_TAKEN' } });

    const other = await createUser({
      firstName: 'Diya',
      lastName: 'Patel',
      email: 'diya.patel@curiomiles.com',
      designation: 'Supply Manager',
      department: 'Supply',
    });
    const id = other.id as string;

    const updateResponse = await request(app)
      .patch(`/api/v1/users/${id}`)
      .send({
        ...basePayload,
        firstName: 'Diya',
        lastName: 'Patel',
        email: 'diya.patel@curiomiles.com',
        designation: 'Senior Supply Manager',
        department: 'Operations',
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      firstName: 'Diya',
      lastName: 'Patel',
      email: 'diya.patel@curiomiles.com',
      designation: 'Senior Supply Manager',
      department: 'Operations',
    });

    const conflictingUpdate = await request(app)
      .patch(`/api/v1/users/${id}`)
      .send({
        ...basePayload,
        email: 'rohit.thakur@curiomiles.com',
      });
    expect(conflictingUpdate.status).toBe(409);
    expect(conflictingUpdate.body).toMatchObject({
      error: { code: 'USER_EMAIL_TAKEN' },
    });

    const missingResponse = await request(app)
      .patch('/api/v1/users/does-not-exist')
      .send({ ...basePayload, email: 'new.person@curiomiles.com' });
    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toMatchObject({
      error: { code: 'USER_NOT_FOUND' },
    });
  });

  it('rejects invalid payloads', async () => {
    const missingFirstName = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, firstName: '' });
    expect(missingFirstName.status).toBe(400);
    expect(missingFirstName.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });

    const badEmail = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, email: 'not-an-email' });
    expect(badEmail.status).toBe(400);

    const badCountryCode = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, phoneCountryCode: '91' });
    expect(badCountryCode.status).toBe(400);

    const badPhone = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, phoneNumber: '12345' });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body).toMatchObject({
      error: { code: 'USER_PHONE_NUMBER_INVALID' },
    });

    const emptyDesignation = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, designation: '' });
    expect(emptyDesignation.status).toBe(400);

    const emptyDepartment = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, department: '' });
    expect(emptyDepartment.status).toBe(400);
  });
});
