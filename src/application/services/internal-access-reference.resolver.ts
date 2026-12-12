import type { Department } from '../../domain/entities/department.entity.js';
import type { Designation } from '../../domain/entities/designation.entity.js';
import type { InternalGroup } from '../../domain/entities/internal-group.entity.js';
import type { InternalRole } from '../../domain/entities/internal-role.entity.js';
import type { DepartmentRepository } from '../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../domain/repositories/designation.repository.js';
import type { InternalGroupRepository } from '../../domain/repositories/internal-group.repository.js';
import type { InternalRoleRepository } from '../../domain/repositories/internal-role.repository.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/application.error.js';

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function sortByName<T extends { name: string }>(items: T[]): T[] {
  return items.sort((left, right) => left.name.localeCompare(right.name));
}

/**
 * Cross-entity validation for internal users and groups. System roles (currently
 * SUPER_ADMIN) can only be granted by the bootstrap seeder, never by API callers.
 */
export class InternalAccessReferenceResolver {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly roles: InternalRoleRepository,
    private readonly groups: InternalGroupRepository,
  ) {}

  async resolveDepartment(id: string | null | undefined): Promise<Department | null> {
    if (id === undefined || id === null) {
      return null;
    }

    const department = await this.departments.findById(id);
    if (!department) {
      throw new NotFoundError(`Department with id "${id}" was not found.`, 'DEPARTMENT_NOT_FOUND');
    }

    if (department.status !== 'active') {
      throw new ValidationError(
        `Department "${department.code}" is inactive.`,
        'INACTIVE_DEPARTMENT',
      );
    }

    return department;
  }

  async resolveDesignation(id: string | null | undefined): Promise<Designation | null> {
    if (id === undefined || id === null) {
      return null;
    }

    const designation = await this.designations.findById(id);
    if (!designation) {
      throw new NotFoundError(
        `Designation with id "${id}" was not found.`,
        'DESIGNATION_NOT_FOUND',
      );
    }

    if (designation.status !== 'active') {
      throw new ValidationError(
        `Designation "${designation.code}" is inactive.`,
        'INACTIVE_DESIGNATION',
      );
    }

    return designation;
  }

  async resolveUserRoles(
    roleIds: string[],
    existingRoleIds: readonly string[] = [],
  ): Promise<InternalRole[]> {
    const ids = unique(roleIds);
    const roles = await this.roles.findByIds(ids);

    if (roles.length !== ids.length) {
      throw new NotFoundError('One or more role ids were not found.', 'ROLE_NOT_FOUND');
    }

    for (const role of roles) {
      if (role.status !== 'active') {
        throw new ValidationError(`Role "${role.code}" is inactive.`, 'INACTIVE_ROLE');
      }

      if (role.isSystem && !existingRoleIds.includes(role.id)) {
        throw new ForbiddenError(
          `System role "${role.code}" cannot be assigned through the API.`,
          'SYSTEM_ROLE_NOT_ASSIGNABLE',
        );
      }
    }

    if (existingRoleIds.length > 0) {
      const existingRoles = await this.roles.findByIds([...existingRoleIds]);
      for (const role of existingRoles) {
        if (role.isSystem && !ids.includes(role.id)) {
          throw new ForbiddenError(
            `System role "${role.code}" cannot be removed through the API.`,
            'SYSTEM_ROLE_IMMUTABLE',
          );
        }
      }
    }

    return sortByName(roles);
  }

  async resolveUserGroups(groupIds: string[]): Promise<InternalGroup[]> {
    const ids = unique(groupIds);
    const groups = await this.groups.findByIds(ids);

    if (groups.length !== ids.length) {
      throw new NotFoundError('One or more group ids were not found.', 'GROUP_NOT_FOUND');
    }

    for (const group of groups) {
      if (group.status !== 'active') {
        throw new ValidationError(`Group "${group.code}" is inactive.`, 'INACTIVE_GROUP');
      }
    }

    return sortByName(groups);
  }

  async resolveGroupRoles(roleIds: string[]): Promise<InternalRole[]> {
    const ids = unique(roleIds);
    const roles = await this.roles.findByIds(ids);

    if (roles.length !== ids.length) {
      throw new NotFoundError('One or more role ids were not found.', 'ROLE_NOT_FOUND');
    }

    for (const role of roles) {
      if (role.status !== 'active') {
        throw new ValidationError(`Role "${role.code}" is inactive.`, 'INACTIVE_ROLE');
      }
      if (role.isSystem) {
        throw new ForbiddenError(
          `System role "${role.code}" cannot be assigned to a group.`,
          'SYSTEM_ROLE_NOT_ASSIGNABLE',
        );
      }
    }

    return sortByName(roles);
  }
}
