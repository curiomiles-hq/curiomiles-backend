import type { PermissionRule, PermissionTargetType } from '../entities/permission-rule.entity.js';

export interface PermissionRuleRepository {
  listAll(): Promise<PermissionRule[]>;
  findByTarget(targetType: PermissionTargetType, targetId: string): Promise<PermissionRule | null>;
  save(rule: PermissionRule): Promise<PermissionRule>;
}
