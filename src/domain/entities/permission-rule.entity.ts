import { DomainError } from '../errors/domain.error.js';

export const PERMISSION_KEYS = [
  'supply.stays',
  'supply.transport',
  'supply.activities',
  'supply.options',
  'media.manage',
  'product.manage',
  'destination.read',
  'destination.create',
  'destination.update',
  'destination.archive',
  'destination.verify',
  'destination.publish',
  'destination.category.manage',
  'destination.import.manage',
  'users.view',
  'users.manage',
  'access.departments',
  'access.designations',
  'access.permissions',
] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const PERMISSION_TARGET_TYPES = ['department', 'designation'] as const;
export type PermissionTargetType = (typeof PERMISSION_TARGET_TYPES)[number];

export interface PermissionRuleProps {
  id: string;
  targetType: PermissionTargetType;
  targetId: string;
  permissions: PermissionKey[];
}

export type PermissionRuleInput = Omit<PermissionRuleProps, 'id'>;

function normalizePermissions(rawPermissions: unknown): PermissionKey[] {
  if (!Array.isArray(rawPermissions)) {
    throw new DomainError('Permissions must be a list.', 'PERMISSION_KEY_INVALID');
  }
  const requested = new Set<string>();
  for (const raw of rawPermissions) {
    if (typeof raw !== 'string' || !PERMISSION_KEYS.includes(raw as PermissionKey)) {
      throw new DomainError('Choose valid permissions.', 'PERMISSION_KEY_INVALID');
    }
    requested.add(raw);
  }
  return PERMISSION_KEYS.filter((key) => requested.has(key));
}

function normalizePermissionRuleInput(input: PermissionRuleInput): PermissionRuleInput {
  if (!PERMISSION_TARGET_TYPES.includes(input.targetType)) {
    throw new DomainError(
      'Permission target must be a department or designation.',
      'PERMISSION_TARGET_INVALID',
    );
  }
  const targetId = typeof input.targetId === 'string' ? input.targetId.trim() : '';
  if (targetId.length < 1 || targetId.length > 100) {
    throw new DomainError('Permission target is required.', 'PERMISSION_TARGET_INVALID');
  }
  return {
    targetType: input.targetType,
    targetId,
    permissions: normalizePermissions(input.permissions),
  };
}

export class PermissionRule {
  private constructor(private readonly props: PermissionRuleProps) {}

  static create(input: PermissionRuleInput): PermissionRule {
    return new PermissionRule({ ...normalizePermissionRuleInput(input), id: '' });
  }

  static update(existing: PermissionRuleProps, permissions: unknown): PermissionRule {
    return new PermissionRule({
      ...existing,
      permissions: normalizePermissions(permissions),
    });
  }

  static restore(props: PermissionRuleProps): PermissionRule {
    return new PermissionRule({ ...props, permissions: [...props.permissions] });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): PermissionRuleProps {
    return { ...this.props, permissions: [...this.props.permissions] };
  }
}
