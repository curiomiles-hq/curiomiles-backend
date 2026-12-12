import { describe, expect, it } from 'vitest';

import { PERMISSIONS } from '../../../src/domain/access-control/permissions.js';
import { Department } from '../../../src/domain/entities/department.entity.js';
import { InternalRole } from '../../../src/domain/entities/internal-role.entity.js';
import { InternalUser } from '../../../src/domain/entities/internal-user.entity.js';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { EntityCode } from '../../../src/domain/value-objects/entity-code.js';

describe('EntityCode', () => {
  it('normalizes whitespace and casing', () => {
    expect(EntityCode.create('  Human Resources ').value).toBe('HUMAN-RESOURCES');
  });

  it('rejects codes that are too short or start with a digit', () => {
    expect(() => EntityCode.create('A')).toThrow(DomainError);
    expect(() => EntityCode.create('1BAD')).toThrow(DomainError);
  });
});

describe('Department', () => {
  it('creates a department with a normalized code', () => {
    const department = Department.create({
      id: 'dept-1',
      name: 'Engineering',
      code: 'eng',
    });

    expect(department.code).toBe('ENG');
    expect(department.status).toBe('active');
  });

  it('rejects names that are too short', () => {
    expect(() => Department.create({ id: 'dept-1', name: 'E', code: 'ENG' })).toThrow(DomainError);
  });
});

describe('InternalRole', () => {
  it('accepts catalog permissions for a normal role', () => {
    const role = InternalRole.create({
      id: 'role-1',
      name: 'User Reader',
      code: 'user-reader',
      permissions: [PERMISSIONS.USERS_READ],
    });

    expect(role.permissions).toEqual([PERMISSIONS.USERS_READ]);
    expect(role.isSystem).toBe(false);
  });

  it('rejects the wildcard permission for non-system roles', () => {
    expect(() =>
      InternalRole.create({
        id: 'role-1',
        name: 'Bad Role',
        code: 'bad-role',
        permissions: ['*'],
      }),
    ).toThrow(DomainError);
  });

  it('allows the wildcard for system roles', () => {
    const role = InternalRole.create({
      id: 'role-1',
      name: 'Super Admin',
      code: 'super-admin',
      permissions: ['*'],
      isSystem: true,
    });

    expect(role.permissions).toEqual(['*']);
  });

  it('rejects unknown permissions', () => {
    expect(() =>
      InternalRole.create({
        id: 'role-1',
        name: 'Bad Role',
        code: 'bad-role',
        permissions: ['internal.unknown'],
      }),
    ).toThrow(DomainError);
  });
});

describe('InternalUser', () => {
  it('normalizes email and de-duplicates role/group assignments', () => {
    const user = InternalUser.create({
      id: 'user-1',
      name: 'Ada Admin',
      email: 'ADA@Example.com',
      passwordHash: 'hashed',
      roleIds: ['role-1', 'role-1'],
      groupIds: ['group-1', 'group-1'],
    });

    expect(user.email).toBe('ada@example.com');
    expect(user.roleIds).toEqual(['role-1']);
    expect(user.groupIds).toEqual(['group-1']);
    expect(user.isActive).toBe(true);
  });

  it('links a Google identity once and rejects a different one', () => {
    const user = InternalUser.create({
      id: 'user-1',
      name: 'Ada Admin',
      email: 'ada@curiomiles.com',
      passwordHash: 'hashed',
    });

    expect(user.googleId).toBeNull();

    const linked = user.linkGoogleAccount('google-subject-1');
    expect(linked.googleId).toBe('google-subject-1');
    expect(linked.linkGoogleAccount('google-subject-1')).toBe(linked);

    expect(() => linked.linkGoogleAccount('google-subject-2')).toThrow(DomainError);
  });

  it('rejects invalid emails and empty password hashes', () => {
    expect(() =>
      InternalUser.create({
        id: 'user-1',
        name: 'Ada Admin',
        email: 'not-an-email',
        passwordHash: 'hashed',
      }),
    ).toThrow(DomainError);

    expect(() =>
      InternalUser.create({
        id: 'user-1',
        name: 'Ada Admin',
        email: 'ada@example.com',
        passwordHash: ' ',
      }),
    ).toThrow(DomainError);
  });
});
