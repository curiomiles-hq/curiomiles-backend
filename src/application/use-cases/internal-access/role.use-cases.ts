import { PERMISSION_CATALOG } from '../../../domain/access-control/permissions.js';
import type { AccessStatus } from '../../../domain/entities/access-validation.js';
import { InternalRole } from '../../../domain/entities/internal-role.entity.js';
import type { InternalRoleRepository } from '../../../domain/repositories/internal-role.repository.js';
import { EntityCode } from '../../../domain/value-objects/entity-code.js';
import type { InternalRoleDTO, PermissionCatalogItemDTO } from '../../dtos/internal-access.dto.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/application.error.js';
import { toInternalRoleDTO, toPermissionCatalogDTO } from '../../mappers/internal-access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListInternalRolesInput {
  search?: string;
  status?: AccessStatus;
  page?: number;
  limit?: number;
}

export class ListInternalRolesUseCase {
  constructor(private readonly roles: InternalRoleRepository) {}

  async execute(input: ListInternalRolesInput = {}): Promise<Paginated<InternalRoleDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.roles.list({
      search: input.search,
      status: input.status,
      page,
      limit,
    });

    return toPaginated(items.map(toInternalRoleDTO), total, page, limit);
  }
}

export class GetInternalRoleUseCase {
  constructor(private readonly roles: InternalRoleRepository) {}

  async execute(id: string): Promise<InternalRoleDTO> {
    const role = await this.roles.findById(id);
    if (!role) {
      throw new NotFoundError(`Role with id "${id}" was not found.`, 'ROLE_NOT_FOUND');
    }
    return toInternalRoleDTO(role);
  }
}

export interface CreateInternalRoleInput {
  name: string;
  code: string;
  description?: string | null;
  permissions: string[];
  status?: AccessStatus;
}

export class CreateInternalRoleUseCase {
  constructor(
    private readonly roles: InternalRoleRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateInternalRoleInput): Promise<InternalRoleDTO> {
    const code = EntityCode.create(input.code).value;

    if (await this.roles.findByCode(code)) {
      throw new ConflictError(`Role code "${code}" already exists.`, 'ROLE_CODE_ALREADY_EXISTS');
    }

    const role = InternalRole.create({
      id: this.idGenerator.generate(),
      name: input.name,
      code,
      description: input.description ?? null,
      permissions: input.permissions,
      status: input.status,
      isSystem: false,
    });

    await this.roles.save(role);

    return toInternalRoleDTO(role);
  }
}

export interface UpdateInternalRoleInput {
  name?: string;
  code?: string;
  description?: string | null;
  permissions?: string[];
  status?: AccessStatus;
}

export class UpdateInternalRoleUseCase {
  constructor(private readonly roles: InternalRoleRepository) {}

  async execute(id: string, input: UpdateInternalRoleInput): Promise<InternalRoleDTO> {
    const role = await this.roles.findById(id);
    if (!role) {
      throw new NotFoundError(`Role with id "${id}" was not found.`, 'ROLE_NOT_FOUND');
    }

    if (role.isSystem) {
      throw new ForbiddenError('System roles cannot be modified.', 'SYSTEM_ROLE_IMMUTABLE');
    }

    let code: string | undefined;
    if (input.code !== undefined) {
      code = EntityCode.create(input.code).value;
      const existing = await this.roles.findByCode(code);
      if (existing && existing.id !== role.id) {
        throw new ConflictError(`Role code "${code}" already exists.`, 'ROLE_CODE_ALREADY_EXISTS');
      }
    }

    const updated = role.update({
      name: input.name,
      code,
      description: input.description,
      permissions: input.permissions,
      status: input.status,
    });

    await this.roles.update(updated);

    return toInternalRoleDTO(updated);
  }
}

export class DeactivateInternalRoleUseCase {
  constructor(private readonly roles: InternalRoleRepository) {}

  async execute(id: string): Promise<void> {
    const role = await this.roles.findById(id);
    if (!role) {
      throw new NotFoundError(`Role with id "${id}" was not found.`, 'ROLE_NOT_FOUND');
    }

    if (role.isSystem) {
      throw new ForbiddenError('System roles cannot be deactivated.', 'SYSTEM_ROLE_IMMUTABLE');
    }

    await this.roles.update(role.update({ status: 'inactive' }));
  }
}

export class ListPermissionCatalogUseCase {
  async execute(): Promise<PermissionCatalogItemDTO[]> {
    return PERMISSION_CATALOG.map(toPermissionCatalogDTO);
  }
}
