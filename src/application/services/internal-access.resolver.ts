import type { InternalGroup } from '../../domain/entities/internal-group.entity.js';
import type { InternalRole } from '../../domain/entities/internal-role.entity.js';
import type { InternalUser } from '../../domain/entities/internal-user.entity.js';
import type { InternalGroupRepository } from '../../domain/repositories/internal-group.repository.js';
import type { InternalRoleRepository } from '../../domain/repositories/internal-role.repository.js';

export interface InternalAccessSnapshot {
  roles: InternalRole[];
  groups: InternalGroup[];
  permissions: string[];
}

/**
 * Resolves effective access: direct roles plus roles inherited from active
 * groups. Inactive roles and groups never grant permissions.
 */
export class InternalAccessResolver {
  constructor(
    private readonly roles: InternalRoleRepository,
    private readonly groups: InternalGroupRepository,
  ) {}

  async resolve(user: InternalUser): Promise<InternalAccessSnapshot> {
    const groups = (await this.groups.findByIds(user.groupIds))
      .filter((group) => group.status === 'active')
      .sort((left, right) => left.name.localeCompare(right.name));

    const roleIds = [...new Set([...user.roleIds, ...groups.flatMap((group) => group.roleIds)])];

    const roles = (await this.roles.findByIds(roleIds))
      .filter((role) => role.status === 'active')
      .sort((left, right) => left.name.localeCompare(right.name));

    const permissions = [...new Set(roles.flatMap((role) => role.permissions))].sort();

    return { roles, groups, permissions };
  }
}
