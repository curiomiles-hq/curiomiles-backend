import { DomainError } from '../errors/domain.error.js';
import { Email } from '../value-objects/email.value-object.js';
import {
  normalizeAccessName,
  normalizeReferenceId,
  normalizeReferenceIdList,
  parseInternalUserStatus,
  validateTimestamps,
  type InternalUserStatus,
} from './access-validation.js';

export interface InternalUserProps {
  id: string;
  name: string;
  email: Email;
  passwordHash: string;
  googleId: string | null;
  departmentId: string | null;
  designationId: string | null;
  roleIds: string[];
  groupIds: string[];
  status: InternalUserStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateInternalUserProps {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  googleId?: string | null;
  departmentId?: string | null;
  designationId?: string | null;
  roleIds?: string[];
  groupIds?: string[];
  status?: InternalUserStatus;
  now?: Date;
}

export interface InternalUserChanges {
  name?: string;
  email?: string;
  departmentId?: string | null;
  designationId?: string | null;
  roleIds?: string[];
  groupIds?: string[];
  status?: InternalUserStatus;
}

function validatePasswordHash(value: string): string {
  const hash = value.trim();
  if (hash.length === 0) {
    throw new DomainError('Password hash is required.', 'INVALID_PASSWORD_HASH');
  }
  return hash;
}

function normalizeNullableId(
  value: string | null | undefined,
  label: string,
  code: string,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return normalizeReferenceId(value, label, code);
}

function normalizeGoogleId(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const googleId = value.trim();
  if (googleId.length === 0 || googleId.length > 255) {
    throw new DomainError(
      'Google account id must be between 1 and 255 characters.',
      'INVALID_GOOGLE_ID',
    );
  }

  return googleId;
}

export class InternalUser {
  private constructor(private readonly props: InternalUserProps) {}

  static create(input: CreateInternalUserProps): InternalUser {
    const now = input.now ?? new Date();

    return InternalUser.build({
      id: input.id,
      name: input.name,
      email: Email.create(input.email),
      passwordHash: input.passwordHash,
      googleId: input.googleId ?? null,
      departmentId: input.departmentId ?? null,
      designationId: input.designationId ?? null,
      roleIds: input.roleIds ?? [],
      groupIds: input.groupIds ?? [],
      status: input.status ?? 'active',
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: InternalUserProps): InternalUser {
    return InternalUser.build(props);
  }

  private static build(input: InternalUserProps): InternalUser {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Internal user id is required.', 'INTERNAL_USER_ID_REQUIRED');
    }

    if (
      input.lastLoginAt !== null &&
      (!(input.lastLoginAt instanceof Date) || Number.isNaN(input.lastLoginAt.getTime()))
    ) {
      throw new DomainError('lastLoginAt is invalid.', 'INVALID_TIMESTAMPS');
    }

    validateTimestamps(input.createdAt, input.updatedAt);

    return new InternalUser({
      id,
      name: normalizeAccessName(input.name, 'User'),
      email: input.email,
      passwordHash: validatePasswordHash(input.passwordHash),
      googleId: normalizeGoogleId(input.googleId),
      departmentId: normalizeNullableId(input.departmentId, 'department', 'INVALID_DEPARTMENT_ID'),
      designationId: normalizeNullableId(
        input.designationId,
        'designation',
        'INVALID_DESIGNATION_ID',
      ),
      roleIds: normalizeReferenceIdList(input.roleIds, 'role'),
      groupIds: normalizeReferenceIdList(input.groupIds, 'group'),
      status: parseInternalUserStatus(input.status),
      lastLoginAt: input.lastLoginAt,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: InternalUserChanges, now = new Date()): InternalUser {
    return InternalUser.build({
      ...this.props,
      name: changes.name ?? this.props.name,
      email: changes.email !== undefined ? Email.create(changes.email) : this.props.email,
      departmentId:
        changes.departmentId !== undefined ? changes.departmentId : this.props.departmentId,
      designationId:
        changes.designationId !== undefined ? changes.designationId : this.props.designationId,
      roleIds: changes.roleIds ?? this.props.roleIds,
      groupIds: changes.groupIds ?? this.props.groupIds,
      status: changes.status ?? this.props.status,
      updatedAt: now,
    });
  }

  changePasswordHash(passwordHash: string, now = new Date()): InternalUser {
    return InternalUser.build({
      ...this.props,
      passwordHash,
      updatedAt: now,
    });
  }

  linkGoogleAccount(googleId: string, now = new Date()): InternalUser {
    const normalized = normalizeGoogleId(googleId);

    if (this.props.googleId !== null && this.props.googleId !== normalized) {
      throw new DomainError(
        'This account is already linked to a different Google identity.',
        'GOOGLE_ACCOUNT_ALREADY_LINKED',
      );
    }

    if (this.props.googleId === normalized) {
      return this;
    }

    return InternalUser.build({
      ...this.props,
      googleId: normalized,
      updatedAt: now,
    });
  }

  withLastLogin(now = new Date()): InternalUser {
    return InternalUser.build({
      ...this.props,
      lastLoginAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get email(): string {
    return this.props.email.value;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get googleId(): string | null {
    return this.props.googleId;
  }

  get departmentId(): string | null {
    return this.props.departmentId;
  }

  get designationId(): string | null {
    return this.props.designationId;
  }

  get roleIds(): string[] {
    return [...this.props.roleIds];
  }

  get groupIds(): string[] {
    return [...this.props.groupIds];
  }

  get status(): InternalUserStatus {
    return this.props.status;
  }

  get lastLoginAt(): Date | null {
    return this.props.lastLoginAt;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get isActive(): boolean {
    return this.props.status === 'active';
  }
}
