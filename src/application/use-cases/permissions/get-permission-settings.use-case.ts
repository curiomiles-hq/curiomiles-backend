import { PERMISSION_CATALOG } from '../../constants/permission-catalog.js';
import type { PermissionSettingsDTO, PermissionTargetSettingsDTO } from '../../dtos/access.dto.js';
import type {
  PermissionKey,
  PermissionTargetType,
} from '../../../domain/entities/permission-rule.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';

function ruleKey(targetType: PermissionTargetType, targetId: string): string {
  return `${targetType}:${targetId}`;
}

export class GetPermissionSettingsUseCase {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly rules: PermissionRuleRepository,
  ) {}

  async execute(): Promise<PermissionSettingsDTO> {
    const [departmentList, designationList, ruleList] = await Promise.all([
      this.departments.list(),
      this.designations.list(),
      this.rules.listAll(),
    ]);
    const permissionsByTarget = new Map<string, PermissionKey[]>();
    for (const rule of ruleList) {
      const props = rule.toProps();
      permissionsByTarget.set(ruleKey(props.targetType, props.targetId), props.permissions);
    }

    const departments: PermissionTargetSettingsDTO[] = departmentList.map((department) => ({
      id: department.id,
      name: department.name,
      permissions: permissionsByTarget.get(ruleKey('department', department.id)) ?? [],
    }));
    const designations: PermissionTargetSettingsDTO[] = designationList.map((designation) => ({
      id: designation.id,
      name: designation.name,
      permissions: permissionsByTarget.get(ruleKey('designation', designation.id)) ?? [],
    }));

    return {
      catalog: PERMISSION_CATALOG.map((item) => ({ ...item })),
      departments,
      designations,
    };
  }
}
