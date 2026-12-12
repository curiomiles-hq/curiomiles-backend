import { isPermission, WILDCARD_PERMISSION } from '../access-control/permissions.js';
import { DomainError } from '../errors/domain.error.js';
import { EntityCode } from '../value-objects/entity-code.js';
import {
  normalizeAccessDescription,
  normalizeAccessName,
  parseAccessStatus,
  validateTimestamps,
  type AccessStatus,
} from './access-validation.js';

export interface InternalRoleProps {
  id: string;
  name: string;
  code: string;
  description: string | null;
  permissions: string[];
  status: AccessStatus;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateInternalRoleProps {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  permissions: string[];
  status?: AccessStatus;
  isSystem?: boolean;
  now?: Date;
}

export type InternalRoleChanges = Partial<
  Pick<InternalRoleProps, 'name' | 'code' | 'description' | 'permissions' | 'status'>
>;

const MAX_PERMISSIONS = 50;

function normalizePermissions(raw: readonly string[], isSystem: boolean): string[] {
  if (raw.length > MAX_PERMISSIONS) {
    throw new DomainError(
      `A role may have at most ${MAX_PERMISSIONS} permissions.`,
      'INVALID_PERMISSION_LIST',
    );
  }

  const permissions = raw.map((permission) => {
    const value = permission.trim();

    if (value === WILDCARD_PERMISSION) {
      if (!isSystem) {
        throw new DomainError(
          'Only system roles may hold the wildcard permission.',
          'WILDCARD_NOT_ALLOWED',
        );
      }
      return value;
    }

    if (!isPermission(value)) {
      throw new DomainError(`Unknown permission "${value}".`, 'INVALID_PERMISSION');
    }

    return value;
  });

  return [...new Set(permissions)].sort();
}

export class InternalRole {
  private constructor(private readonly props: InternalRoleProps) {}

  static create(input: CreateInternalRoleProps): InternalRole {
    const now = input.now ?? new Date();

    return InternalRole.build({
      id: input.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      permissions: input.permissions,
      status: input.status ?? 'active',
      isSystem: input.isSystem ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: InternalRoleProps): InternalRole {
    return InternalRole.build(props);
  }

  private static build(input: InternalRoleProps): InternalRole {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Role id is required.', 'ROLE_ID_REQUIRED');
    }

    validateTimestamps(input.createdAt, input.updatedAt);

    return new InternalRole({
      id,
      name: normalizeAccessName(input.name, 'Role'),
      code: EntityCode.create(input.code).value,
      description: normalizeAccessDescription(input.description),
      permissions: normalizePermissions(input.permissions, input.isSystem),
      status: parseAccessStatus(input.status),
      isSystem: input.isSystem,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: InternalRoleChanges, now = new Date()): InternalRole {
    return InternalRole.build({
      ...this.props,
      name: changes.name ?? this.props.name,
      code: changes.code ?? this.props.code,
      description: changes.description !== undefined ? changes.description : this.props.description,
      permissions: changes.permissions ?? this.props.permissions,
      status: changes.status ?? this.props.status,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get code(): string {
    return this.props.code;
  }

  get description(): string | null {
    return this.props.description;
  }

  get permissions(): string[] {
    return [...this.props.permissions];
  }

  get status(): AccessStatus {
    return this.props.status;
  }

  get isSystem(): boolean {
    return this.props.isSystem;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
