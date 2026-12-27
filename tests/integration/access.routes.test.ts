import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { authedRequest, createTestAccessToken } from '../support/http.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PERMISSION_KEYS } from '../../src/domain/entities/permission-rule.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { DepartmentModel } from '../../src/infrastructure/database/mongoose/models/department.model.js';
import { DesignationModel } from '../../src/infrastructure/database/mongoose/models/designation.model.js';
import { PermissionRuleModel } from '../../src/infrastructure/database/mongoose/models/permission-rule.model.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Access control HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;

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
    await DepartmentModel.init();
    await DesignationModel.init();
    await PermissionRuleModel.init();
    await UserModel.init();

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});
    await PermissionRuleModel.deleteMany({});
    await DepartmentModel.deleteMany({});
    await DesignationModel.deleteMany({});
  });

  async function createDepartment(name: string) {
    const response = await request(app).post('/api/v1/access/departments').send({ name });
    expect(response.status).toBe(201);
    return response.body.data as { id: string; name: string };
  }

  async function createDesignation(name: string) {
    const response = await request(app).post('/api/v1/access/designations').send({ name });
    expect(response.status).toBe(201);
    return response.body.data as { id: string; name: string };
  }

  async function setRule(
    targetType: 'department' | 'designation',
    targetId: string,
    permissions: string[],
  ) {
    const response = await request(app)
      .put('/api/v1/access/permissions')
      .send({ targetType, targetId, permissions });
    expect(response.status).toBe(200);
    return response.body.data as Record<string, unknown>;
  }

  async function createUser(
    departmentId: string,
    designationId: string,
    overrides: Record<string, unknown> = {},
  ) {
    const response = await request(app)
      .post('/api/v1/users')
      .send({
        firstName: 'Test',
        lastName: 'User',
        phoneCountryCode: '+91',
        phoneNumber: '9816044210',
        email: `user-${Math.random().toString(36).slice(2)}@curiomiles.com`,
        departmentId,
        designationId,
        ...overrides,
      });
    expect(response.status).toBe(201);
    return response.body.data as { id: string };
  }

  it('creates, renames, lists, and deletes departments and designations with duplicate checks', async () => {
    const operations = await createDepartment('Operations');
    await createDepartment('Supply');

    const listDepartments = await request(app).get('/api/v1/access/departments');
    expect(listDepartments.status).toBe(200);
    expect(listDepartments.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Operations',
      'Supply',
    ]);

    const duplicateDepartment = await request(app)
      .post('/api/v1/access/departments')
      .send({ name: ' operations ' });
    expect(duplicateDepartment.status).toBe(409);
    expect(duplicateDepartment.body).toMatchObject({
      error: { code: 'DEPARTMENT_NAME_TAKEN' },
    });

    const invalidDepartment = await request(app)
      .post('/api/v1/access/departments')
      .send({ name: '' });
    expect(invalidDepartment.status).toBe(400);

    const renameDepartment = await request(app)
      .patch(`/api/v1/access/departments/${operations.id}`)
      .send({ name: 'Operations & Support' });
    expect(renameDepartment.status).toBe(200);
    expect(renameDepartment.body.data).toEqual({
      id: operations.id,
      name: 'Operations & Support',
    });

    const renameDepartmentConflict = await request(app)
      .patch(`/api/v1/access/departments/${operations.id}`)
      .send({ name: 'Supply' });
    expect(renameDepartmentConflict.status).toBe(409);
    expect(renameDepartmentConflict.body).toMatchObject({
      error: { code: 'DEPARTMENT_NAME_TAKEN' },
    });

    const deleteDepartment = await request(app).delete(
      `/api/v1/access/departments/${operations.id}`,
    );
    expect(deleteDepartment.status).toBe(200);
    expect(deleteDepartment.body.data).toEqual({ id: operations.id });

    const deleteMissingDepartment = await request(app).delete(
      `/api/v1/access/departments/${operations.id}`,
    );
    expect(deleteMissingDepartment.status).toBe(404);
    expect(deleteMissingDepartment.body).toMatchObject({
      error: { code: 'DEPARTMENT_NOT_FOUND' },
    });

    const executive = await createDesignation('Operations Executive');
    await createDesignation('Operations Manager');
    const duplicateDesignation = await request(app)
      .post('/api/v1/access/designations')
      .send({ name: 'operations executive' });
    expect(duplicateDesignation.status).toBe(409);
    expect(duplicateDesignation.body).toMatchObject({
      error: { code: 'DESIGNATION_NAME_TAKEN' },
    });

    const renameDesignation = await request(app)
      .patch(`/api/v1/access/designations/${executive.id}`)
      .send({ name: 'Senior Operations Executive' });
    expect(renameDesignation.status).toBe(200);
    expect(renameDesignation.body.data.name).toBe('Senior Operations Executive');

    const deleteDesignation = await request(app).delete(
      `/api/v1/access/designations/${executive.id}`,
    );
    expect(deleteDesignation.status).toBe(200);
    expect(deleteDesignation.body.data).toEqual({ id: executive.id });

    const missingDesignation = await request(app)
      .patch('/api/v1/access/designations/does-not-exist')
      .send({ name: 'Anything' });
    expect(missingDesignation.status).toBe(404);
    expect(missingDesignation.body).toMatchObject({
      error: { code: 'DESIGNATION_NOT_FOUND' },
    });
  });

  it('blocks deleting departments or designations referenced by users or permission rules', async () => {
    const operations = await createDepartment('Operations');
    const executive = await createDesignation('Operations Executive');
    await createUser(operations.id, executive.id);

    const deleteDepartment = await request(app).delete(
      `/api/v1/access/departments/${operations.id}`,
    );
    expect(deleteDepartment.status).toBe(409);
    expect(deleteDepartment.body).toMatchObject({
      error: { code: 'DEPARTMENT_IN_USE' },
    });

    const deleteDesignation = await request(app).delete(
      `/api/v1/access/designations/${executive.id}`,
    );
    expect(deleteDesignation.status).toBe(409);
    expect(deleteDesignation.body).toMatchObject({
      error: { code: 'DESIGNATION_IN_USE' },
    });

    const temporaryDepartment = await createDepartment('Temporary');
    await setRule('department', temporaryDepartment.id, ['supply.stays']);
    const deleteRuleDepartment = await request(app).delete(
      `/api/v1/access/departments/${temporaryDepartment.id}`,
    );
    expect(deleteRuleDepartment.status).toBe(409);
    expect(deleteRuleDepartment.body).toMatchObject({
      error: { code: 'DEPARTMENT_IN_USE' },
    });

    const temporaryDesignation = await createDesignation('Temporary Designation');
    await setRule('designation', temporaryDesignation.id, ['supply.stays']);
    const deleteRuleDesignation = await request(app).delete(
      `/api/v1/access/designations/${temporaryDesignation.id}`,
    );
    expect(deleteRuleDesignation.status).toBe(409);
    expect(deleteRuleDesignation.body).toMatchObject({
      error: { code: 'DESIGNATION_IN_USE' },
    });
  });

  it('stores permission rules per department and designation and returns settings', async () => {
    const operations = await createDepartment('Operations');
    const executive = await createDesignation('Operations Executive');
    const manager = await createDesignation('Operations Manager');

    const initialSettings = await request(app).get('/api/v1/access/permissions');
    expect(initialSettings.status).toBe(200);
    expect(initialSettings.body.data.catalog.map((item: { key: string }) => item.key)).toEqual([
      ...PERMISSION_KEYS,
    ]);
    expect(initialSettings.body.data.departments).toEqual([
      { id: operations.id, name: 'Operations', permissions: [] },
    ]);
    expect(initialSettings.body.data.designations).toEqual([
      { id: executive.id, name: 'Operations Executive', permissions: [] },
      { id: manager.id, name: 'Operations Manager', permissions: [] },
    ]);

    const departmentRule = await setRule('department', operations.id, [
      'supply.stays',
      'supply.transport',
      'supply.activities',
      'supply.options',
    ]);
    expect(departmentRule).toEqual({
      targetType: 'department',
      targetId: operations.id,
      permissions: ['supply.stays', 'supply.transport', 'supply.activities', 'supply.options'],
    });

    const managerRule = await setRule('designation', manager.id, ['users.manage']);
    expect(managerRule).toEqual({
      targetType: 'designation',
      targetId: manager.id,
      permissions: ['users.manage'],
    });

    const updatedRule = await setRule('designation', manager.id, ['users.manage', 'supply.stays']);
    expect(updatedRule.permissions).toEqual(['supply.stays', 'users.manage']);

    const settings = await request(app).get('/api/v1/access/permissions');
    expect(settings.status).toBe(200);
    expect(
      settings.body.data.departments.find((item: { id: string }) => item.id === operations.id),
    ).toEqual({
      id: operations.id,
      name: 'Operations',
      permissions: ['supply.stays', 'supply.transport', 'supply.activities', 'supply.options'],
    });
    expect(
      settings.body.data.designations.find((item: { id: string }) => item.id === manager.id),
    ).toEqual({
      id: manager.id,
      name: 'Operations Manager',
      permissions: ['supply.stays', 'users.manage'],
    });
    expect(
      settings.body.data.designations.find((item: { id: string }) => item.id === executive.id),
    ).toEqual({ id: executive.id, name: 'Operations Executive', permissions: [] });

    const invalidKey = await request(app)
      .put('/api/v1/access/permissions')
      .send({
        targetType: 'department',
        targetId: operations.id,
        permissions: ['supply.unknown'],
      });
    expect(invalidKey.status).toBe(400);

    const invalidTargetType = await request(app)
      .put('/api/v1/access/permissions')
      .send({ targetType: 'team', targetId: operations.id, permissions: [] });
    expect(invalidTargetType.status).toBe(400);

    const missingDepartment = await request(app)
      .put('/api/v1/access/permissions')
      .send({ targetType: 'department', targetId: 'missing', permissions: [] });
    expect(missingDepartment.status).toBe(404);
    expect(missingDepartment.body).toMatchObject({
      error: { code: 'DEPARTMENT_NOT_FOUND' },
    });

    const missingDesignation = await request(app)
      .put('/api/v1/access/permissions')
      .send({ targetType: 'designation', targetId: 'missing', permissions: [] });
    expect(missingDesignation.status).toBe(404);
    expect(missingDesignation.body).toMatchObject({
      error: { code: 'DESIGNATION_NOT_FOUND' },
    });
  });

  it('resolves effective user permissions as the union of department and designation rules', async () => {
    const operations = await createDepartment('Operations');
    const executive = await createDesignation('Operations Executive');
    const manager = await createDesignation('Operations Manager');

    await setRule('department', operations.id, [
      'supply.stays',
      'supply.transport',
      'supply.activities',
      'supply.options',
    ]);
    await setRule('designation', manager.id, ['users.manage']);

    const executiveUser = await createUser(operations.id, executive.id);
    const managerUser = await createUser(operations.id, manager.id);

    const executivePermissions = await request(app).get(
      `/api/v1/access/users/${executiveUser.id}/permissions`,
    );
    expect(executivePermissions.status).toBe(200);
    expect(executivePermissions.body.data).toEqual({
      userId: executiveUser.id,
      permissions: ['supply.stays', 'supply.transport', 'supply.activities', 'supply.options'],
    });

    const managerPermissions = await request(app).get(
      `/api/v1/access/users/${managerUser.id}/permissions`,
    );
    expect(managerPermissions.status).toBe(200);
    expect(managerPermissions.body.data).toEqual({
      userId: managerUser.id,
      permissions: [
        'supply.stays',
        'supply.transport',
        'supply.activities',
        'supply.options',
        'users.view',
        'users.manage',
      ],
    });

    const missingUser = await request(app).get('/api/v1/access/users/does-not-exist/permissions');
    expect(missingUser.status).toBe(404);
    expect(missingUser.body).toMatchObject({ error: { code: 'USER_NOT_FOUND' } });
  });
});
