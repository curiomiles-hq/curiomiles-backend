import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Department } from '../../src/domain/entities/department.entity.js';
import { Designation } from '../../src/domain/entities/designation.entity.js';
import { PermissionRule } from '../../src/domain/entities/permission-rule.entity.js';
import { User, type UserInput } from '../../src/domain/entities/user.entity.js';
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
import { MongoosePermissionRuleRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseUserRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { createTestAccessToken } from '../support/http.js';

describe('Authentication HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let env: ReturnType<typeof loadEnv>;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();

    env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'test-secret-at-least-16-chars',
      JWT_EXPIRES_IN: '1h',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_ALLOWED_DOMAIN: 'curiomiles.com',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await UserModel.init();
    await DepartmentModel.init();
    await DesignationModel.init();
    await PermissionRuleModel.init();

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

  async function seedUser() {
    const department = Department.create({ name: 'Management' }, 'department-management');
    const designation = Designation.create({ name: 'Founder' }, 'designation-founder');
    await new MongooseDepartmentRepository().save(department);
    await new MongooseDesignationRepository().save(designation);

    const userInput: UserInput = {
      firstName: 'Pratiyush',
      lastName: 'Ray',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'pratiyush@curiomiles.com',
      departmentId: department.id,
      designationId: designation.id,
    };
    const user = User.create(userInput, 'user-pratiyush');
    await new MongooseUserRepository().save(user);

    const ruleRepository = new MongoosePermissionRuleRepository();
    await ruleRepository.save(
      PermissionRule.create(
        {
          targetType: 'department',
          targetId: department.id,
          permissions: ['supply.stays', 'supply.transport'],
        },
        'rule-department',
      ),
    );
    await ruleRepository.save(
      PermissionRule.create(
        {
          targetType: 'designation',
          targetId: designation.id,
          permissions: ['users.manage'],
        },
        'rule-designation',
      ),
    );
    return user;
  }

  it('requires a Bearer token for API routes except Google login', async () => {
    const unauthorized = await request(app).get('/api/v1/access/departments');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body).toMatchObject({
      error: { code: 'AUTHENTICATION_REQUIRED' },
    });

    const invalidToken = await request(app)
      .get('/api/v1/access/departments')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(invalidToken.status).toBe(401);
    expect(invalidToken.body).toMatchObject({
      error: { code: 'INVALID_TOKEN' },
    });

    const health = await request(app).get('/health');
    expect(health.status).toBe(200);

    const loginNotConfigured = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: 'some-google-credential' });
    expect(loginNotConfigured.status).toBe(503);
    expect(loginNotConfigured.body).toMatchObject({
      error: { code: 'SSO_NOT_CONFIGURED' },
    });

    const invalidLoginBody = await request(app).post('/api/v1/auth/google').send({ idToken: '' });
    expect(invalidLoginBody.status).toBe(400);
    expect(invalidLoginBody.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });
  });

  it('returns the current session for a valid token and rejects missing accounts', async () => {
    const user = await seedUser();
    const token = await createTestAccessToken(env, user.id);

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      user: {
        id: user.id,
        firstName: 'Pratiyush',
        lastName: 'Ray',
        email: 'pratiyush@curiomiles.com',
        department: { id: 'department-management', name: 'Management' },
        designation: { id: 'designation-founder', name: 'Founder' },
      },
      permissions: ['supply.stays', 'supply.transport', 'users.view', 'users.manage'],
    });

    const departments = await request(app)
      .get('/api/v1/access/departments')
      .set('Authorization', `Bearer ${token}`);
    expect(departments.status).toBe(200);
    expect(departments.body.data).toEqual([{ id: 'department-management', name: 'Management' }]);

    const missingAccountToken = await createTestAccessToken(env, 'missing-user');
    const missing = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${missingAccountToken}`);
    expect(missing.status).toBe(401);
    expect(missing.body).toMatchObject({
      error: { code: 'ACCOUNT_INACTIVE' },
    });
  });
});
