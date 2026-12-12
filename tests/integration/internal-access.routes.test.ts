import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type {
  GoogleIdentity,
  GoogleIdentityVerifier,
} from '../../src/application/ports/google-identity-verifier.port.js';
import { PERMISSIONS } from '../../src/domain/access-control/permissions.js';
import {
  DepartmentModel,
  DesignationModel,
  InternalGroupModel,
  InternalRoleModel,
  InternalUserModel,
} from '../../src/infrastructure/database/mongoose/models/access.models.js';
import {
  ensureInternalAdmin,
  seedDefaultInternalRoles,
  type SeededInternalRoles,
} from '../../src/infrastructure/database/seed/internal-access.seeder.js';
import {
  closeIntegrationContext,
  createIntegrationContext,
  type IntegrationContext,
} from '../support/integration-app.js';

const ADMIN_EMAIL = 'pratiyush@curiomiles.com';
const ADMIN_PASSWORD = 'bootstrap-password-123';

const GOOGLE_IDENTITIES: Record<string, GoogleIdentity> = {
  'google-admin': {
    subject: 'google-admin-sub',
    email: ADMIN_EMAIL,
    emailVerified: true,
    hostedDomain: 'curiomiles.com',
    name: 'Pratiyush',
  },
  'google-staff': {
    subject: 'google-staff-sub',
    email: 'staff.sso@curiomiles.com',
    emailVerified: true,
    hostedDomain: 'curiomiles.com',
    name: 'SSO Staff',
  },
  'google-staff-other': {
    subject: 'google-staff-other-sub',
    email: 'staff.sso@curiomiles.com',
    emailVerified: true,
    hostedDomain: 'curiomiles.com',
    name: 'Other Google',
  },
  'google-unprovisioned': {
    subject: 'google-unprovisioned-sub',
    email: 'new.person@curiomiles.com',
    emailVerified: true,
    hostedDomain: 'curiomiles.com',
    name: 'New Person',
  },
  'google-wrong-domain': {
    subject: 'google-wrong-domain-sub',
    email: 'someone@gmail.com',
    emailVerified: true,
    hostedDomain: null,
    name: 'Outsider',
  },
  'google-unverified': {
    subject: 'google-unverified-sub',
    email: 'unverified@curiomiles.com',
    emailVerified: false,
    hostedDomain: 'curiomiles.com',
    name: 'Unverified',
  },
};

const googleIdentityVerifier: GoogleIdentityVerifier = {
  isConfigured: () => true,
  verifyIdToken: async (idToken) => {
    const identity = GOOGLE_IDENTITIES[idToken];
    if (!identity) {
      throw new Error('Unknown Google credential.');
    }
    return identity;
  },
};

describe('Internal access API', () => {
  let context: IntegrationContext;
  let seeded: SeededInternalRoles;
  let adminId: string;

  beforeAll(async () => {
    context = await createIntegrationContext({ googleIdentityVerifier });

    await Promise.all([
      DepartmentModel.init(),
      DesignationModel.init(),
      InternalRoleModel.init(),
      InternalGroupModel.init(),
      InternalUserModel.init(),
    ]);
  }, 180_000);

  afterAll(async () => {
    await closeIntegrationContext(context);
  });

  beforeEach(async () => {
    await Promise.all([
      InternalUserModel.deleteMany({}),
      DepartmentModel.deleteMany({}),
      DesignationModel.deleteMany({}),
      InternalGroupModel.deleteMany({}),
      InternalRoleModel.deleteMany({}),
    ]);

    seeded = await seedDefaultInternalRoles();
    const admin = await ensureInternalAdmin({
      name: 'Bootstrap Admin',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      superAdminRoleId: seeded.superAdminRoleId,
    });
    adminId = admin.userId;
  });

  function roleId(code: string): string {
    const role = seeded.roles.find((candidate) => candidate.code === code);
    if (!role) {
      throw new Error(`Role ${code} was not seeded.`);
    }
    return role._id;
  }

  async function login(email = ADMIN_EMAIL, password = ADMIN_PASSWORD): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email, password });

    expect(response.status).toBe(200);
    return response.body.data.accessToken as string;
  }

  async function createDepartment(
    token: string,
    payload: Record<string, unknown> = { name: 'Engineering', code: 'ENG' },
  ): Promise<{ id: string; code: string }> {
    const response = await request(context.app)
      .post('/api/v1/internal/departments')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createDesignation(
    token: string,
    payload: Record<string, unknown> = { name: 'Senior Engineer', code: 'SNR-ENG' },
  ): Promise<{ id: string; code: string }> {
    const response = await request(context.app)
      .post('/api/v1/internal/designations')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createRole(
    token: string,
    payload: Record<string, unknown> = {
      name: 'User Reader',
      code: 'USER-READER',
      permissions: [PERMISSIONS.USERS_READ],
    },
  ): Promise<{ id: string; code: string }> {
    const response = await request(context.app)
      .post('/api/v1/internal/roles')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createGroup(
    token: string,
    roleIds: string[],
    payload: Record<string, unknown> = { name: 'User Readers', code: 'USER-READERS' },
  ): Promise<{ id: string; roleIds: string[] }> {
    const response = await request(context.app)
      .post('/api/v1/internal/groups')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, roleIds });

    expect(response.status).toBe(201);
    return response.body.data;
  }

  async function createInternalUser(
    token: string,
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown> & { id: string; email: string }> {
    const response = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(201);
    return response.body.data;
  }

  it('authenticates the bootstrap admin and returns effective access', async () => {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: '1h',
      user: { id: adminId, email: ADMIN_EMAIL },
    });
    expect(response.body.data.permissions).toContain('*');

    const me = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${response.body.data.accessToken}`);

    expect(me.status).toBe(200);
    expect(me.body.data.permissions).toContain('*');
    expect(me.body.data.user.id).toBe(adminId);
  });

  it('rejects bad credentials and missing/invalid tokens', async () => {
    const badLogin = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'wrong-password' });

    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const missing = await request(context.app).get('/api/v1/internal/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTHENTICATION_REQUIRED');

    const invalid = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', 'Bearer not-a-token');
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_TOKEN');
  });

  it('changes the current user password', async () => {
    const token = await login();

    const changed = await request(context.app)
      .post('/api/v1/internal/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: ADMIN_PASSWORD, newPassword: 'new-bootstrap-password-123' });

    expect(changed.status).toBe(204);

    const oldLogin = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(oldLogin.status).toBe(401);

    await login(ADMIN_EMAIL, 'new-bootstrap-password-123');
  });

  it('manages departments and enforces unique codes', async () => {
    const token = await login();
    const department = await createDepartment(token, {
      name: 'Engineering',
      code: ' eng ',
    });

    expect(department.code).toBe('ENG');

    const duplicate = await request(context.app)
      .post('/api/v1/internal/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Engineering Two', code: 'ENG' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DEPARTMENT_CODE_ALREADY_EXISTS');

    const updated = await request(context.app)
      .patch(`/api/v1/internal/departments/${department.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Platform Engineering' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Platform Engineering');

    const list = await request(context.app)
      .get('/api/v1/internal/departments?q=platform')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);

    await request(context.app)
      .delete(`/api/v1/internal/departments/${department.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const deactivated = await request(context.app)
      .get(`/api/v1/internal/departments/${department.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deactivated.body.data.status).toBe('inactive');
  });

  it('manages designations', async () => {
    const token = await login();
    const designation = await createDesignation(token);

    expect(designation.code).toBe('SNR-ENG');

    const updated = await request(context.app)
      .patch(`/api/v1/internal/designations/${designation.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Staff Engineer' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Staff Engineer');

    const list = await request(context.app)
      .get('/api/v1/internal/designations')
      .set('Authorization', `Bearer ${token}`);
    expect(list.body.meta.total).toBe(1);
  });

  it('creates roles, exposes permissions, and protects system roles', async () => {
    const token = await login();
    const role = await createRole(token);

    expect(role.code).toBe('USER-READER');

    const updated = await request(context.app)
      .patch(`/api/v1/internal/roles/${role.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Internal User Reader' });
    expect(updated.status).toBe(200);

    const catalog = await request(context.app)
      .get('/api/v1/internal/permissions')
      .set('Authorization', `Bearer ${token}`);
    expect(catalog.status).toBe(200);
    expect(
      catalog.body.data.some(
        (permission: { code: string }) => permission.code === PERMISSIONS.USERS_READ,
      ),
    ).toBe(true);

    const wildcard = await request(context.app)
      .post('/api/v1/internal/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Super Duplicate',
        code: 'SUPER-DUPLICATE',
        permissions: ['*'],
      });
    expect(wildcard.status).toBe(400);
    expect(wildcard.body.error.code).toBe('WILDCARD_NOT_ALLOWED');

    const systemUpdate = await request(context.app)
      .patch(`/api/v1/internal/roles/${seeded.superAdminRoleId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hacked Super Admin' });
    expect(systemUpdate.status).toBe(403);
    expect(systemUpdate.body.error.code).toBe('SYSTEM_ROLE_IMMUTABLE');
  });

  it('creates groups from roles and blocks system roles', async () => {
    const token = await login();
    const role = await createRole(token);
    const group = await createGroup(token, [role.id]);

    expect(group.roleIds).toEqual([role.id]);

    const secondRole = await createRole(token, {
      name: 'Department Reader',
      code: 'DEPT-READER',
      permissions: [PERMISSIONS.DEPARTMENTS_READ],
    });

    const updated = await request(context.app)
      .patch(`/api/v1/internal/groups/${group.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ roleIds: [secondRole.id] });
    expect(updated.status).toBe(200);
    expect(updated.body.data.roleIds).toEqual([secondRole.id]);

    const blocked = await request(context.app)
      .post('/api/v1/internal/groups')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'System Group',
        code: 'SYSTEM-GROUP',
        roleIds: [seeded.superAdminRoleId],
      });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('SYSTEM_ROLE_NOT_ASSIGNABLE');
  });

  it('creates internal users and inherits permissions from groups', async () => {
    const token = await login();
    const department = await createDepartment(token);
    const designation = await createDesignation(token);
    const role = await createRole(token);
    const group = await createGroup(token, [role.id]);

    const created = await createInternalUser(token, {
      name: 'Reader User',
      email: 'reader@curiomiles.test',
      password: 'reader-password-123',
      departmentId: department.id,
      designationId: designation.id,
      groupIds: [group.id],
    });

    expect(created).toMatchObject({
      email: 'reader@curiomiles.test',
      departmentId: department.id,
      designationId: designation.id,
      groupIds: [group.id],
    });
    expect((created.department as { code: string }).code).toBe('ENG');
    expect((created.roles as Array<{ code: string }>).map((item) => item.code)).toEqual([
      'USER-READER',
    ]);

    const readerToken = await login('reader@curiomiles.test', 'reader-password-123');
    const me = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${readerToken}`);

    expect(me.status).toBe(200);
    expect(me.body.data.permissions).toEqual([PERMISSIONS.USERS_READ]);

    const users = await request(context.app)
      .get('/api/v1/internal/users')
      .set('Authorization', `Bearer ${readerToken}`);
    expect(users.status).toBe(200);

    const departments = await request(context.app)
      .get('/api/v1/internal/departments')
      .set('Authorization', `Bearer ${readerToken}`);
    expect(departments.status).toBe(403);
    expect(departments.body.error.code).toBe('ACCESS_DENIED');

    const createDepartmentAttempt = await request(context.app)
      .post('/api/v1/internal/departments')
      .set('Authorization', `Bearer ${readerToken}`)
      .send({ name: 'Nope', code: 'NOPE' });
    expect(createDepartmentAttempt.status).toBe(403);
  });

  it('validates references and guards system role assignment', async () => {
    const token = await login();

    const missingDepartment = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad Reference',
        email: 'bad.reference@curiomiles.test',
        password: 'bad-reference-123',
        departmentId: 'missing-department',
      });
    expect(missingDepartment.status).toBe(404);
    expect(missingDepartment.body.error.code).toBe('DEPARTMENT_NOT_FOUND');

    const systemRole = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Would Be Super',
        email: 'would-be-super@curiomiles.test',
        password: 'would-be-super-123',
        roleIds: [seeded.superAdminRoleId],
      });
    expect(systemRole.status).toBe(403);
    expect(systemRole.body.error.code).toBe('SYSTEM_ROLE_NOT_ASSIGNABLE');

    const existing = await createInternalUser(token, {
      name: 'Original User',
      email: 'original@curiomiles.test',
      password: 'original-password-123',
    });
    expect(existing.email).toBe('original@curiomiles.test');

    const duplicate = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Duplicate User',
        email: 'ORIGINAL@curiomiles.test',
        password: 'original-password-123',
      });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('INTERNAL_USER_EMAIL_ALREADY_EXISTS');

    const invalidPagination = await request(context.app)
      .get('/api/v1/internal/users?limit=101')
      .set('Authorization', `Bearer ${token}`);
    expect(invalidPagination.status).toBe(400);
    expect(invalidPagination.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('updates, resets, and deactivates internal users', async () => {
    const token = await login();

    const created = await createInternalUser(token, {
      name: 'Managed User',
      email: 'managed@curiomiles.test',
      password: 'managed-password-123',
    });

    const updated = await request(context.app)
      .patch(`/api/v1/internal/users/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Managed User Updated' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Managed User Updated');

    await request(context.app)
      .post(`/api/v1/internal/users/${created.id}/reset-password`)
      .set('Authorization', `Bearer ${token}`)
      .send({ newPassword: 'reset-password-123' })
      .expect(204);

    const oldLogin = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email: 'managed@curiomiles.test', password: 'managed-password-123' });
    expect(oldLogin.status).toBe(401);

    await login('managed@curiomiles.test', 'reset-password-123');

    await request(context.app)
      .delete(`/api/v1/internal/users/${created.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const inactiveLogin = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email: 'managed@curiomiles.test', password: 'reset-password-123' });
    expect(inactiveLogin.status).toBe(401);
  });

  it('prevents self-deactivation', async () => {
    const token = await login();

    const selfUpdate = await request(context.app)
      .patch(`/api/v1/internal/users/${adminId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'inactive' });
    expect(selfUpdate.status).toBe(400);
    expect(selfUpdate.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');

    const selfDelete = await request(context.app)
      .delete(`/api/v1/internal/users/${adminId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(selfDelete.status).toBe(400);
    expect(selfDelete.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');
  });

  it('enforces the seeded manager and viewer roles', async () => {
    const token = await login();

    const manager = await createInternalUser(token, {
      name: 'Manager User',
      email: 'manager@curiomiles.test',
      password: 'manager-password-123',
      roleIds: [roleId('MANAGER')],
    });
    expect(manager.email).toBe('manager@curiomiles.test');

    const managerToken = await login('manager@curiomiles.test', 'manager-password-123');
    const managerMe = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(managerMe.status).toBe(200);
    expect(managerMe.body.data.permissions).toContain(PERMISSIONS.USERS_MANAGE);
    expect(managerMe.body.data.permissions).not.toContain('*');

    const managerRoles = await request(context.app)
      .get('/api/v1/internal/roles')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(managerRoles.status).toBe(200);

    const managerCreateRole = await request(context.app)
      .post('/api/v1/internal/roles')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Should Fail',
        code: 'SHOULD-FAIL',
        permissions: [PERMISSIONS.USERS_READ],
      });
    expect(managerCreateRole.status).toBe(403);
  });

  it('logs in the configured admin via Google and links the account', async () => {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-admin' });

    expect(response.status).toBe(200);
    expect(response.body.data.permissions).toContain('*');
    expect(response.body.data.user).toMatchObject({
      email: ADMIN_EMAIL,
      googleLinked: true,
    });

    const me = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${response.body.data.accessToken}`);

    expect(me.status).toBe(200);
    expect(me.body.data.user.googleLinked).toBe(true);
  });

  it('restricts Google login by verification, domain, provisioning, and token validity', async () => {
    const wrongDomain = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-wrong-domain' });
    expect(wrongDomain.status).toBe(403);
    expect(wrongDomain.body.error.code).toBe('SSO_DOMAIN_NOT_ALLOWED');

    const unverified = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-unverified' });
    expect(unverified.status).toBe(403);
    expect(unverified.body.error.code).toBe('SSO_EMAIL_NOT_VERIFIED');

    const unprovisioned = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-unprovisioned' });
    expect(unprovisioned.status).toBe(403);
    expect(unprovisioned.body.error.code).toBe('SSO_ACCOUNT_NOT_PROVISIONED');

    const invalid = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'not-a-real-google-credential' });
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_GOOGLE_TOKEN');
  });

  it('links an existing internal user and rejects a different Google identity', async () => {
    const token = await login();

    const created = await createInternalUser(token, {
      name: 'SSO Staff',
      email: 'staff.sso@curiomiles.com',
      password: 'staff-password-123',
    });
    expect(created.googleLinked).toBe(false);

    const linked = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-staff' });

    expect(linked.status).toBe(200);
    expect(linked.body.data.user).toMatchObject({
      email: 'staff.sso@curiomiles.com',
      googleLinked: true,
    });
    expect(linked.body.data.permissions).toEqual([]);

    const mismatch = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-staff-other' });

    expect(mismatch.status).toBe(403);
    expect(mismatch.body.error.code).toBe('GOOGLE_ACCOUNT_MISMATCH');
  });

  it('auto-provisions the configured admin email as SUPER_ADMIN', async () => {
    await InternalUserModel.deleteOne({ email: ADMIN_EMAIL }).exec();

    const response = await request(context.app)
      .post('/api/v1/internal/auth/google')
      .send({ idToken: 'google-admin' });

    expect(response.status).toBe(200);
    expect(response.body.data.permissions).toContain('*');
    expect(response.body.data.user).toMatchObject({
      email: ADMIN_EMAIL,
      googleLinked: true,
    });

    const stored = await InternalUserModel.findOne({ email: ADMIN_EMAIL }).exec();
    expect(stored).not.toBeNull();
    expect(stored?.roleIds).toEqual([seeded.superAdminRoleId]);
  });
});
