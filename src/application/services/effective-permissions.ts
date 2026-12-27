import type { User } from '../../domain/entities/user.entity.js';
import {
  PERMISSION_KEYS,
  type PermissionKey,
  type PermissionRule,
} from '../../domain/entities/permission-rule.entity.js';
import type { PermissionRuleRepository } from '../../domain/repositories/permission-rule.repository.js';

export function combinePermissions(rules: Array<PermissionRule | null>): PermissionKey[] {
  const granted = new Set<PermissionKey>();
  for (const rule of rules) {
    if (!rule) continue;
    for (const permission of rule.toProps().permissions) {
      granted.add(permission);
    }
  }
  if (granted.has('users.manage')) {
    granted.add('users.view');
  }
  return PERMISSION_KEYS.filter((key) => granted.has(key));
}

export async function resolveUserPermissions(
  rules: PermissionRuleRepository,
  user: User,
): Promise<PermissionKey[]> {
  const props = user.toProps();
  const [departmentRule, designationRule] = await Promise.all([
    rules.findByTarget('department', props.departmentId),
    rules.findByTarget('designation', props.designationId),
  ]);
  return combinePermissions([departmentRule, designationRule]);
}
