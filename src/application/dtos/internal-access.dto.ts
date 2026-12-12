import type { AccessStatus, InternalUserStatus } from '../../domain/entities/access-validation.js';
import type { Permission } from '../../domain/access-control/permissions.js';

export interface DepartmentDTO {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DesignationDTO {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InternalRoleDTO {
  id: string;
  name: string;
  code: string;
  description: string | null;
  permissions: string[];
  status: AccessStatus;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InternalGroupDTO {
  id: string;
  name: string;
  code: string;
  description: string | null;
  roleIds: string[];
  status: AccessStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InternalUserDTO {
  id: string;
  name: string;
  email: string;
  googleLinked: boolean;
  departmentId: string | null;
  designationId: string | null;
  roleIds: string[];
  groupIds: string[];
  status: InternalUserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InternalUserDetailDTO extends InternalUserDTO {
  department: DepartmentDTO | null;
  designation: DesignationDTO | null;
  roles: InternalRoleDTO[];
  groups: InternalGroupDTO[];
}

export interface InternalAccessProfileDTO {
  user: InternalUserDTO;
  roles: InternalRoleDTO[];
  groups: InternalGroupDTO[];
  permissions: string[];
}

export interface LoginResponseDTO extends InternalAccessProfileDTO {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}

export interface PermissionCatalogItemDTO {
  code: Permission;
  description: string;
}
