import type { InternalUserStatus } from '../../../domain/entities/access-validation.js';
import { InternalUser } from '../../../domain/entities/internal-user.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { InternalUserRepository } from '../../../domain/repositories/internal-user.repository.js';
import type { InternalUserDTO, InternalUserDetailDTO } from '../../dtos/internal-access.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import {
  toInternalUserDTO,
  toInternalUserDetailDTO,
} from '../../mappers/internal-access.mapper.js';
import type { PasswordHasher } from '../../ports/password-hasher.port.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { InternalAccessReferenceResolver } from '../../services/internal-access-reference.resolver.js';
import type { InternalAccessResolver } from '../../services/internal-access.resolver.js';
import { assertValidPassword } from '../../utils/password-policy.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListInternalUsersInput {
  search?: string;
  department?: string;
  designation?: string;
  role?: string;
  group?: string;
  status?: InternalUserStatus;
  page?: number;
  limit?: number;
}

export class ListInternalUsersUseCase {
  constructor(private readonly users: InternalUserRepository) {}

  async execute(input: ListInternalUsersInput = {}): Promise<Paginated<InternalUserDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.users.list(
      {
        search: input.search,
        departmentId: input.department,
        designationId: input.designation,
        roleId: input.role,
        groupId: input.group,
        status: input.status,
      },
      { page, limit },
    );

    return toPaginated(items.map(toInternalUserDTO), total, page, limit);
  }
}

export interface CreateInternalUserInput {
  name: string;
  email: string;
  password: string;
  departmentId?: string | null;
  designationId?: string | null;
  roleIds?: string[];
  groupIds?: string[];
  status?: InternalUserStatus;
}

export class CreateInternalUserUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly references: InternalAccessReferenceResolver,
    private readonly accessResolver: InternalAccessResolver,
    private readonly passwordHasher: PasswordHasher,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateInternalUserInput): Promise<InternalUserDetailDTO> {
    assertValidPassword(input.password);

    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new ConflictError(
        `An internal user with email "${email}" already exists.`,
        'INTERNAL_USER_EMAIL_ALREADY_EXISTS',
      );
    }

    const [department, designation, roles, groups] = await Promise.all([
      this.references.resolveDepartment(input.departmentId),
      this.references.resolveDesignation(input.designationId),
      this.references.resolveUserRoles(input.roleIds ?? []),
      this.references.resolveUserGroups(input.groupIds ?? []),
    ]);

    const passwordHash = await this.passwordHasher.hash(input.password);

    const user = InternalUser.create({
      id: this.idGenerator.generate(),
      name: input.name,
      email,
      passwordHash,
      departmentId: department?.id ?? null,
      designationId: designation?.id ?? null,
      roleIds: roles.map((role) => role.id),
      groupIds: groups.map((group) => group.id),
      status: input.status,
    });

    await this.users.save(user);

    return this.toDetail(user);
  }

  private async toDetail(user: InternalUser): Promise<InternalUserDetailDTO> {
    const [department, designation, access] = await Promise.all([
      user.departmentId ? this.departments.findById(user.departmentId) : Promise.resolve(null),
      user.designationId ? this.designations.findById(user.designationId) : Promise.resolve(null),
      this.accessResolver.resolve(user),
    ]);

    return toInternalUserDetailDTO(user, department, designation, access.roles, access.groups);
  }
}

export class GetInternalUserUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly accessResolver: InternalAccessResolver,
  ) {}

  async execute(id: string): Promise<InternalUserDetailDTO> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundError(
        `Internal user with id "${id}" was not found.`,
        'INTERNAL_USER_NOT_FOUND',
      );
    }

    const [department, designation, access] = await Promise.all([
      user.departmentId ? this.departments.findById(user.departmentId) : Promise.resolve(null),
      user.designationId ? this.designations.findById(user.designationId) : Promise.resolve(null),
      this.accessResolver.resolve(user),
    ]);

    return toInternalUserDetailDTO(user, department, designation, access.roles, access.groups);
  }
}

export interface UpdateInternalUserInput {
  name?: string;
  email?: string;
  departmentId?: string | null;
  designationId?: string | null;
  roleIds?: string[];
  groupIds?: string[];
  status?: InternalUserStatus;
}

export class UpdateInternalUserUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly references: InternalAccessReferenceResolver,
    private readonly accessResolver: InternalAccessResolver,
  ) {}

  async execute(
    id: string,
    input: UpdateInternalUserInput,
    actorId: string,
  ): Promise<InternalUserDetailDTO> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundError(
        `Internal user with id "${id}" was not found.`,
        'INTERNAL_USER_NOT_FOUND',
      );
    }

    if (input.email !== undefined) {
      const email = input.email.trim().toLowerCase();
      if (email !== user.email) {
        const existing = await this.users.findByEmail(email);
        if (existing && existing.id !== user.id) {
          throw new ConflictError(
            `An internal user with email "${email}" already exists.`,
            'INTERNAL_USER_EMAIL_ALREADY_EXISTS',
          );
        }
      }
    }

    if (actorId === user.id && input.status !== undefined && input.status !== 'active') {
      throw new ValidationError(
        'You cannot deactivate or suspend your own account.',
        'CANNOT_DEACTIVATE_SELF',
      );
    }

    const [department, designation, roles, groups] = await Promise.all([
      input.departmentId !== undefined
        ? this.references.resolveDepartment(input.departmentId)
        : Promise.resolve(undefined),
      input.designationId !== undefined
        ? this.references.resolveDesignation(input.designationId)
        : Promise.resolve(undefined),
      input.roleIds !== undefined
        ? this.references.resolveUserRoles(input.roleIds, user.roleIds)
        : Promise.resolve(undefined),
      input.groupIds !== undefined
        ? this.references.resolveUserGroups(input.groupIds)
        : Promise.resolve(undefined),
    ]);

    const updated = user.update({
      name: input.name,
      email: input.email,
      departmentId: input.departmentId !== undefined ? (department?.id ?? null) : undefined,
      designationId: input.designationId !== undefined ? (designation?.id ?? null) : undefined,
      roleIds: roles?.map((role) => role.id),
      groupIds: groups?.map((group) => group.id),
      status: input.status,
    });

    await this.users.update(updated);

    const [resolvedDepartment, resolvedDesignation, access] = await Promise.all([
      updated.departmentId
        ? this.departments.findById(updated.departmentId)
        : Promise.resolve(null),
      updated.designationId
        ? this.designations.findById(updated.designationId)
        : Promise.resolve(null),
      this.accessResolver.resolve(updated),
    ]);

    return toInternalUserDetailDTO(
      updated,
      resolvedDepartment,
      resolvedDesignation,
      access.roles,
      access.groups,
    );
  }
}

export interface ResetInternalUserPasswordInput {
  newPassword: string;
}

export class ResetInternalUserPasswordUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(id: string, input: ResetInternalUserPasswordInput): Promise<void> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundError(
        `Internal user with id "${id}" was not found.`,
        'INTERNAL_USER_NOT_FOUND',
      );
    }

    assertValidPassword(input.newPassword);

    const passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.users.update(user.changePasswordHash(passwordHash));
  }
}

export class DeactivateInternalUserUseCase {
  constructor(private readonly users: InternalUserRepository) {}

  async execute(id: string, actorId: string): Promise<void> {
    const user = await this.users.findById(id);
    if (!user) {
      throw new NotFoundError(
        `Internal user with id "${id}" was not found.`,
        'INTERNAL_USER_NOT_FOUND',
      );
    }

    if (actorId === user.id) {
      throw new ValidationError(
        'You cannot deactivate your own account.',
        'CANNOT_DEACTIVATE_SELF',
      );
    }

    await this.users.update(user.update({ status: 'inactive' }));
  }
}
