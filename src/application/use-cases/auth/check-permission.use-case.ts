import { AuthenticationError, ForbiddenError } from '../../errors/application.error.js';
import type { PermissionKey } from '../../../domain/entities/permission-rule.entity.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import { resolveUserPermissions } from '../../services/effective-permissions.js';

export class CheckPermissionUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly rules: PermissionRuleRepository,
  ) {}

  async execute(userId: string, permission: PermissionKey): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AuthenticationError(
        'Account is not active or is no longer provisioned.',
        'ACCOUNT_INACTIVE',
      );
    }
    const permissions = await resolveUserPermissions(this.rules, user);
    if (!permissions.includes(permission)) {
      throw new ForbiddenError(`Missing required permission: ${permission}.`, 'PERMISSION_DENIED');
    }
  }
}
