import type { PermissionCatalogEntry } from '../../domain/access-control/permissions.js';
import type { Department } from '../../domain/entities/department.entity.js';
import type { Designation } from '../../domain/entities/designation.entity.js';
import type { InternalGroup } from '../../domain/entities/internal-group.entity.js';
import type { InternalRole } from '../../domain/entities/internal-role.entity.js';
import type { InternalUser } from '../../domain/entities/internal-user.entity.js';
import type {
  DepartmentDTO,
  DesignationDTO,
  InternalGroupDTO,
  InternalRoleDTO,
  InternalUserDTO,
  InternalUserDetailDTO,
  PermissionCatalogItemDTO,
} from '../dtos/internal-access.dto.js';

export function toDepartmentDTO(department: Department): DepartmentDTO {
  return {
    id: department.id,
    name: department.name,
    code: department.code,
    description: department.description,
    status: department.status,
    createdAt: department.createdAt.toISOString(),
    updatedAt: department.updatedAt.toISOString(),
  };
}

export function toDesignationDTO(designation: Designation): DesignationDTO {
  return {
    id: designation.id,
    name: designation.name,
    code: designation.code,
    description: designation.description,
    status: designation.status,
    createdAt: designation.createdAt.toISOString(),
    updatedAt: designation.updatedAt.toISOString(),
  };
}

export function toInternalRoleDTO(role: InternalRole): InternalRoleDTO {
  return {
    id: role.id,
    name: role.name,
    code: role.code,
    description: role.description,
    permissions: role.permissions,
    status: role.status,
    isSystem: role.isSystem,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

export function toInternalGroupDTO(group: InternalGroup): InternalGroupDTO {
  return {
    id: group.id,
    name: group.name,
    code: group.code,
    description: group.description,
    roleIds: group.roleIds,
    status: group.status,
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  };
}

export function toInternalUserDTO(user: InternalUser): InternalUserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    googleLinked: user.googleId !== null,
    departmentId: user.departmentId,
    designationId: user.designationId,
    roleIds: user.roleIds,
    groupIds: user.groupIds,
    status: user.status,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function toInternalUserDetailDTO(
  user: InternalUser,
  department: Department | null,
  designation: Designation | null,
  roles: InternalRole[],
  groups: InternalGroup[],
): InternalUserDetailDTO {
  return {
    ...toInternalUserDTO(user),
    department: department ? toDepartmentDTO(department) : null,
    designation: designation ? toDesignationDTO(designation) : null,
    roles: roles.map(toInternalRoleDTO),
    groups: groups.map(toInternalGroupDTO),
  };
}

export function toPermissionCatalogDTO(entry: PermissionCatalogEntry): PermissionCatalogItemDTO {
  return {
    code: entry.code,
    description: entry.description,
  };
}
