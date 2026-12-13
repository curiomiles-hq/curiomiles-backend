import { randomUUID } from 'node:crypto';

import { PERMISSIONS } from '../../../domain/access-control/permissions.js';
import { InternalUser } from '../../../domain/entities/internal-user.entity.js';
import { assertValidPassword } from '../../../application/utils/password-policy.js';
import { ScryptPasswordHasher } from '../../crypto/scrypt-password-hasher.js';
import { CryptoIdGenerator } from '../../id/crypto-id-generator.js';
import { toPersistenceInternalUser } from '../mongoose/mappers/access.mapper.js';
import {
  InternalRoleModel,
  InternalUserModel,
  type InternalRoleDocument,
} from '../mongoose/models/access.models.js';

interface RoleSeed {
  code: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

const READ_PERMISSIONS = [
  PERMISSIONS.USERS_READ,
  PERMISSIONS.DEPARTMENTS_READ,
  PERMISSIONS.DESIGNATIONS_READ,
  PERMISSIONS.ROLES_READ,
  PERMISSIONS.GROUPS_READ,
  PERMISSIONS.CRM_READ,
  PERMISSIONS.TRIPS_READ,
  PERMISSIONS.SERVICES_READ,
];

const ROLE_SEEDS: RoleSeed[] = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Bootstrap owner with wildcard access. Assignable only by the seeder.',
    permissions: ['*'],
    isSystem: true,
  },
  {
    code: 'INTERNAL_ADMIN',
    name: 'Internal Admin',
    description: 'Manages internal users, organization data, roles, and groups.',
    permissions: Object.values(PERMISSIONS),
    isSystem: false,
  },
  {
    code: 'MANAGER',
    name: 'Manager',
    description: 'Manages internal users, CRM, trips, and reads organization data.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_MANAGE,
      PERMISSIONS.CRM_MANAGE,
      PERMISSIONS.TRIPS_MANAGE,
      PERMISSIONS.SERVICES_MANAGE,
      ...READ_PERMISSIONS,
    ],
    isSystem: false,
  },
  {
    code: 'VIEWER',
    name: 'Viewer',
    description: 'Read-only access to internal users and access-management data.',
    permissions: READ_PERMISSIONS,
    isSystem: false,
  },
];

export interface SeededInternalRoles {
  roles: InternalRoleDocument[];
  superAdminRoleId: string;
}

/**
 * Upserts the default internal roles. Safe to run repeatedly; keyed by role code
 * so role ids stay stable. Uses role documents directly because this runs before
 * a full container exists.
 */
export async function seedDefaultInternalRoles(): Promise<SeededInternalRoles> {
  const now = new Date();
  const roles: InternalRoleDocument[] = [];

  for (const seed of ROLE_SEEDS) {
    const role = await InternalRoleModel.findOneAndUpdate(
      { code: seed.code },
      {
        $set: {
          name: seed.name,
          description: seed.description,
          permissions: [...new Set(seed.permissions)],
          status: 'active',
          isSystem: seed.isSystem,
          updatedAt: now,
        },
        $setOnInsert: {
          _id: randomUUID(),
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true },
    ).exec();

    if (!role) {
      throw new Error(`Failed to seed role "${seed.code}".`);
    }

    roles.push(role);
  }

  const superAdmin = roles.find((role) => role.code === 'SUPER_ADMIN');
  if (!superAdmin) {
    throw new Error('SUPER_ADMIN role was not seeded.');
  }

  return { roles, superAdminRoleId: superAdmin._id };
}

export interface EnsureInternalAdminInput {
  name: string;
  email: string;
  password: string;
  superAdminRoleId: string;
}

export interface EnsureInternalAdminResult {
  created: boolean;
  userId: string;
}

/**
 * Ensures the bootstrap super-admin exists. Existing accounts are reactivated and
 * granted the system role without resetting their password.
 */
export async function ensureInternalAdmin(
  input: EnsureInternalAdminInput,
): Promise<EnsureInternalAdminResult> {
  const email = input.email.trim().toLowerCase();
  const existing = await InternalUserModel.findOne({ email }).exec();

  if (existing) {
    const roleIds = [...new Set([...existing.roleIds, input.superAdminRoleId])];
    const updated = await InternalUserModel.findByIdAndUpdate(
      existing._id,
      { $set: { roleIds, status: 'active', updatedAt: new Date() } },
      { returnDocument: 'after' },
    ).exec();

    if (!updated) {
      throw new Error('Failed to update the bootstrap admin.');
    }

    return { created: false, userId: updated._id };
  }

  assertValidPassword(input.password);

  const hasher = new ScryptPasswordHasher();
  const idGenerator = new CryptoIdGenerator();
  const passwordHash = await hasher.hash(input.password);

  const user = InternalUser.create({
    id: idGenerator.generate(),
    name: input.name,
    email,
    passwordHash,
    roleIds: [input.superAdminRoleId],
    status: 'active',
  });

  await InternalUserModel.create(toPersistenceInternalUser(user));

  return { created: true, userId: user.id };
}
