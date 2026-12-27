import {
  PermissionRule,
  type PermissionKey,
  type PermissionTargetType,
} from '../../../../domain/entities/permission-rule.entity.js';

export interface PermissionRuleRecord {
  id: string;
  targetType: string;
  targetId: string;
  permissions?: string[];
}

export function toPermissionRuleEntity(record: PermissionRuleRecord): PermissionRule {
  return PermissionRule.restore({
    id: record.id,
    targetType: record.targetType as PermissionTargetType,
    targetId: record.targetId,
    permissions: (record.permissions ?? []) as PermissionKey[],
  });
}
