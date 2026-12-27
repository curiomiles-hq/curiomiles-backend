import { NotFoundError } from '../../errors/application.error.js';
import type { PermissionRuleDTO } from '../../dtos/access.dto.js';
import { toPermissionRuleDTO } from '../../mappers/access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import {
  PermissionRule,
  type PermissionKey,
  type PermissionTargetType,
} from '../../../domain/entities/permission-rule.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';

export interface SetPermissionRuleInput {
  targetType: PermissionTargetType;
  targetId: string;
  permissions: PermissionKey[];
}

export class SetPermissionRuleUseCase {
  constructor(
    private readonly rules: PermissionRuleRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: SetPermissionRuleInput): Promise<PermissionRuleDTO> {
    if (input.targetType === 'department') {
      const department = await this.departments.findById(input.targetId);
      if (!department) {
        throw new NotFoundError('Department not found.', 'DEPARTMENT_NOT_FOUND');
      }
    } else {
      const designation = await this.designations.findById(input.targetId);
      if (!designation) {
        throw new NotFoundError('Designation not found.', 'DESIGNATION_NOT_FOUND');
      }
    }

    const existing = await this.rules.findByTarget(input.targetType, input.targetId);
    const rule = existing
      ? PermissionRule.update(existing.toProps(), input.permissions)
      : PermissionRule.create(
          {
            targetType: input.targetType,
            targetId: input.targetId,
            permissions: input.permissions,
          },
          this.ids.generate(),
        );
    const saved = await this.rules.save(rule);
    return toPermissionRuleDTO(saved);
  }
}
