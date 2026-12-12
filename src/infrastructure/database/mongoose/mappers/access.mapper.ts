import { Department } from '../../../../domain/entities/department.entity.js';
import { Designation } from '../../../../domain/entities/designation.entity.js';
import { InternalGroup } from '../../../../domain/entities/internal-group.entity.js';
import { InternalRole } from '../../../../domain/entities/internal-role.entity.js';
import { InternalUser } from '../../../../domain/entities/internal-user.entity.js';
import { Email } from '../../../../domain/value-objects/email.value-object.js';
import type {
  DepartmentDocument,
  DesignationDocument,
  InternalGroupDocument,
  InternalRoleDocument,
  InternalUserDocument,
} from '../models/access.models.js';

export function toDomainDepartment(document: DepartmentDocument): Department {
  return Department.rehydrate({
    id: document._id,
    name: document.name,
    code: document.code,
    description: document.description,
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceDepartment(department: Department): DepartmentDocument {
  return {
    _id: department.id,
    name: department.name,
    code: department.code,
    description: department.description,
    status: department.status,
    createdAt: department.createdAt,
    updatedAt: department.updatedAt,
  };
}

export function toDomainDesignation(document: DesignationDocument): Designation {
  return Designation.rehydrate({
    id: document._id,
    name: document.name,
    code: document.code,
    description: document.description,
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceDesignation(designation: Designation): DesignationDocument {
  return {
    _id: designation.id,
    name: designation.name,
    code: designation.code,
    description: designation.description,
    status: designation.status,
    createdAt: designation.createdAt,
    updatedAt: designation.updatedAt,
  };
}

export function toDomainInternalRole(document: InternalRoleDocument): InternalRole {
  return InternalRole.rehydrate({
    id: document._id,
    name: document.name,
    code: document.code,
    description: document.description,
    permissions: [...document.permissions],
    status: document.status,
    isSystem: document.isSystem,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceInternalRole(role: InternalRole): InternalRoleDocument {
  return {
    _id: role.id,
    name: role.name,
    code: role.code,
    description: role.description,
    permissions: role.permissions,
    status: role.status,
    isSystem: role.isSystem,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

export function toDomainInternalGroup(document: InternalGroupDocument): InternalGroup {
  return InternalGroup.rehydrate({
    id: document._id,
    name: document.name,
    code: document.code,
    description: document.description,
    roleIds: [...document.roleIds],
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceInternalGroup(group: InternalGroup): InternalGroupDocument {
  return {
    _id: group.id,
    name: group.name,
    code: group.code,
    description: group.description,
    roleIds: group.roleIds,
    status: group.status,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  };
}

export function toDomainInternalUser(document: InternalUserDocument): InternalUser {
  return InternalUser.rehydrate({
    id: document._id,
    name: document.name,
    email: Email.create(document.email),
    passwordHash: document.passwordHash,
    googleId: document.googleId,
    departmentId: document.departmentId,
    designationId: document.designationId,
    roleIds: [...document.roleIds],
    groupIds: [...document.groupIds],
    status: document.status,
    lastLoginAt: document.lastLoginAt,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceInternalUser(user: InternalUser): InternalUserDocument {
  return {
    _id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    googleId: user.googleId,
    departmentId: user.departmentId,
    designationId: user.designationId,
    roleIds: user.roleIds,
    groupIds: user.groupIds,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
