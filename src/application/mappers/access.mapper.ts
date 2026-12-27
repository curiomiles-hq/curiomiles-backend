import type { NamedRefDTO, PermissionRuleDTO } from '../dtos/access.dto.js';
import type { Department } from '../../domain/entities/department.entity.js';
import type { Designation } from '../../domain/entities/designation.entity.js';
import type { PermissionRule } from '../../domain/entities/permission-rule.entity.js';

export function toDepartmentDTO(department: Department): NamedRefDTO {
  return { id: department.id, name: department.name };
}

export function toDesignationDTO(designation: Designation): NamedRefDTO {
  return { id: designation.id, name: designation.name };
}

export function toPermissionRuleDTO(rule: PermissionRule): PermissionRuleDTO {
  const props = rule.toProps();
  return {
    targetType: props.targetType,
    targetId: props.targetId,
    permissions: props.permissions,
  };
}
