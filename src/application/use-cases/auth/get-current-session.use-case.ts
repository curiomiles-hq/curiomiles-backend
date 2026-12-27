import { AuthenticationError } from '../../errors/application.error.js';
import type { AuthProfileDTO } from '../../dtos/auth.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import { resolveUserPermissions } from '../../services/effective-permissions.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';

export class GetCurrentSessionUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly rules: PermissionRuleRepository,
  ) {}

  async execute(userId: string): Promise<AuthProfileDTO> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AuthenticationError(
        'Account is not active or is no longer provisioned.',
        'ACCOUNT_INACTIVE',
      );
    }

    const props = user.toProps();
    const [department, designation, permissions] = await Promise.all([
      this.departments.findById(props.departmentId),
      this.designations.findById(props.designationId),
      resolveUserPermissions(this.rules, user),
    ]);

    return {
      user: toUserDTO(
        user,
        department
          ? { id: department.id, name: department.name }
          : { id: props.departmentId, name: 'Unknown' },
        designation
          ? { id: designation.id, name: designation.name }
          : { id: props.designationId, name: 'Unknown' },
      ),
      permissions,
    };
  }
}
