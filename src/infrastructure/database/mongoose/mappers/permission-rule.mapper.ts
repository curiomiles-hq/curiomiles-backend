import {
  PermissionRule,
  type PermissionKey,
  type PermissionTargetType,
} from '../../../../domain/entities/permission-rule.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface PermissionRuleRecord {
  _id: MongooseId;
  targetType: string;
  targetId: string;
  permissions?: string[];
}

export function toPermissionRuleEntity(record: PermissionRuleRecord): PermissionRule {
  return PermissionRule.restore({
    id: toIdString(record._id),
    targetType: record.targetType as PermissionTargetType,
    targetId: record.targetId,
    permissions: (record.permissions ?? []) as PermissionKey[],
  });
}
