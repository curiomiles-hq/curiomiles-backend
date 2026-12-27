import { NotFoundError } from '../../errors/application.error.js';
import type { UserPermissionsDTO } from '../../dtos/access.dto.js';
import { resolveUserPermissions } from '../../services/effective-permissions.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';

export class GetUserPermissionsUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly rules: PermissionRuleRepository,
  ) {}

  async execute(userId: string): Promise<UserPermissionsDTO> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found.', 'USER_NOT_FOUND');
    }

    return {
      userId,
      permissions: await resolveUserPermissions(this.rules, user),
    };
  }
}
