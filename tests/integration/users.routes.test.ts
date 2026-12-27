import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { authedRequest, createTestAccessToken } from '../support/http.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { DepartmentModel } from '../../src/infrastructure/database/mongoose/models/department.model.js';
import { DesignationModel } from '../../src/infrastructure/database/mongoose/models/designation.model.js';
import { PermissionRuleModel } from '../../src/infrastructure/database/mongoose/models/permission-rule.model.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { MongooseDepartmentRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { CryptoIdGenerator } from '../../src/infrastructure/id/crypto-id-generator.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { seedAccessMasters } from '../../src/main/access-seed.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Users HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let departments: Map<string, { id: string; name: string }>;
  let designations: Map<string, { id: string; name: string }>;
  let basePayload: Record<string, unknown>;

  function departmentId(name: string): string {
    return departments.get(name.toLowerCase())!.id;
  }

  function designationId(name: string): string {
    return designations.get(name.toLowerCase())!.id;
  }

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
    await DepartmentModel.init();
    await DesignationModel.init();
    await PermissionRuleModel.init();

    const seeded = await seedAccessMasters(
      new MongooseDepartmentRepository(),
      new MongooseDesignationRepository(),
      new CryptoIdGenerator(),
    );
    departments = new Map(
      Array.from(seeded.departments.entries()).map(([key, department]) => [
        key,
        { id: department.id, name: department.name },
      ]),
    );
    designations = new Map(
      Array.from(seeded.designations.entries()).map(([key, designation]) => [
        key,
        { id: designation.id, name: designation.name },
      ]),
    );

    basePayload = {
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designationId: designationId('Operations Executive'),
      departmentId: departmentId('Operations'),
    };

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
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

  it('creates a user and lists it with resolved department/designation refs and pagination meta', async () => {
    const created = await createUser({ email: '  Rohit.Thakur@Curiomiles.com ' });

    expect(typeof created.id).toBe('string');
    expect(created).toMatchObject({
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designation: {
        id: designationId('Operations Executive'),
        name: 'Operations Executive',
      },
      department: { id: departmentId('Operations'), name: 'Operations' },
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
    });
  });

  it('filters by query params, searches names/email, and paginates results', async () => {
    await createUser({
      firstName: 'Aarav',
      lastName: 'Sharma',
      email: 'aarav.sharma@curiomiles.com',
      designationId: designationId('Operations Executive'),
      departmentId: departmentId('Operations'),
    });
    await createUser({
      firstName: 'Diya',
      lastName: 'Patel',
      email: 'diya.patel@curiomiles.com',
      designationId: designationId('Supply Manager'),
      departmentId: departmentId('Supply'),
    });
    await createUser({
      firstName: 'Kabir',
      lastName: 'Singh',
      email: 'kabir.singh@curiomiles.com',
      designationId: designationId('Travel Consultant'),
      departmentId: departmentId('Sales'),
    });
    await createUser({
      firstName: 'Rohan',
      lastName: 'Mehta',
      email: 'rohan.mehta@curiomiles.com',
      designationId: designationId('Operations Manager'),
      departmentId: departmentId('Operations'),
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
      .query({ departmentId: departmentId('Operations') });
    expect(byDepartment.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Aarav',
      'Rohan',
    ]);

    const byDesignation = await request(app)
      .get('/api/v1/users')
      .query({ designationId: designationId('Supply Manager') });
    expect(byDesignation.body.data.map((user: { firstName: string }) => user.firstName)).toEqual([
      'Diya',
    ]);

    const combined = await request(app)
      .get('/api/v1/users')
      .query({
        departmentId: departmentId('Operations'),
        designationId: designationId('Operations Manager'),
      });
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
      designationId: designationId('Supply Manager'),
      departmentId: departmentId('Supply'),
    });
    const id = other.id as string;

    const updateResponse = await request(app)
      .patch(`/api/v1/users/${id}`)
      .send({
        ...basePayload,
        firstName: 'Diya',
        lastName: 'Patel',
        email: 'diya.patel@curiomiles.com',
        designationId: designationId('Operations Manager'),
        departmentId: departmentId('Operations'),
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      firstName: 'Diya',
      lastName: 'Patel',
      email: 'diya.patel@curiomiles.com',
      designation: {
        id: designationId('Operations Manager'),
        name: 'Operations Manager',
      },
      department: { id: departmentId('Operations'), name: 'Operations' },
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

  it('rejects invalid payloads and unknown department/designation ids', async () => {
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

    const unknownDepartment = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, departmentId: 'missing-department' });
    expect(unknownDepartment.status).toBe(400);
    expect(unknownDepartment.body).toMatchObject({
      error: { code: 'USER_DEPARTMENT_INVALID' },
    });

    const unknownDesignation = await request(app)
      .post('/api/v1/users')
      .send({ ...basePayload, designationId: 'missing-designation' });
    expect(unknownDesignation.status).toBe(400);
    expect(unknownDesignation.body).toMatchObject({
      error: { code: 'USER_DESIGNATION_INVALID' },
    });
  });
});
