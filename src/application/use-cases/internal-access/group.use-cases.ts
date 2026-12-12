import type { AccessStatus } from '../../../domain/entities/access-validation.js';
import { InternalGroup } from '../../../domain/entities/internal-group.entity.js';
import type { InternalGroupRepository } from '../../../domain/repositories/internal-group.repository.js';
import { EntityCode } from '../../../domain/value-objects/entity-code.js';
import type { InternalGroupDTO } from '../../dtos/internal-access.dto.js';
import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import { toInternalGroupDTO } from '../../mappers/internal-access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { InternalAccessReferenceResolver } from '../../services/internal-access-reference.resolver.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListInternalGroupsInput {
  search?: string;
  status?: AccessStatus;
  page?: number;
  limit?: number;
}

export class ListInternalGroupsUseCase {
  constructor(private readonly groups: InternalGroupRepository) {}

  async execute(input: ListInternalGroupsInput = {}): Promise<Paginated<InternalGroupDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.groups.list({
      search: input.search,
      status: input.status,
      page,
      limit,
    });

    return toPaginated(items.map(toInternalGroupDTO), total, page, limit);
  }
}

export class GetInternalGroupUseCase {
  constructor(private readonly groups: InternalGroupRepository) {}

  async execute(id: string): Promise<InternalGroupDTO> {
    const group = await this.groups.findById(id);
    if (!group) {
      throw new NotFoundError(`Group with id "${id}" was not found.`, 'GROUP_NOT_FOUND');
    }
    return toInternalGroupDTO(group);
  }
}

export interface CreateInternalGroupInput {
  name: string;
  code: string;
  description?: string | null;
  roleIds?: string[];
  status?: AccessStatus;
}

export class CreateInternalGroupUseCase {
  constructor(
    private readonly groups: InternalGroupRepository,
    private readonly references: InternalAccessReferenceResolver,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateInternalGroupInput): Promise<InternalGroupDTO> {
    const code = EntityCode.create(input.code).value;

    if (await this.groups.findByCode(code)) {
      throw new ConflictError(`Group code "${code}" already exists.`, 'GROUP_CODE_ALREADY_EXISTS');
    }

    const roles = await this.references.resolveGroupRoles(input.roleIds ?? []);

    const group = InternalGroup.create({
      id: this.idGenerator.generate(),
      name: input.name,
      code,
      description: input.description ?? null,
      roleIds: roles.map((role) => role.id),
      status: input.status,
    });

    await this.groups.save(group);

    return toInternalGroupDTO(group);
  }
}

export interface UpdateInternalGroupInput {
  name?: string;
  code?: string;
  description?: string | null;
  roleIds?: string[];
  status?: AccessStatus;
}

export class UpdateInternalGroupUseCase {
  constructor(
    private readonly groups: InternalGroupRepository,
    private readonly references: InternalAccessReferenceResolver,
  ) {}

  async execute(id: string, input: UpdateInternalGroupInput): Promise<InternalGroupDTO> {
    const group = await this.groups.findById(id);
    if (!group) {
      throw new NotFoundError(`Group with id "${id}" was not found.`, 'GROUP_NOT_FOUND');
    }

    let code: string | undefined;
    if (input.code !== undefined) {
      code = EntityCode.create(input.code).value;
      const existing = await this.groups.findByCode(code);
      if (existing && existing.id !== group.id) {
        throw new ConflictError(
          `Group code "${code}" already exists.`,
          'GROUP_CODE_ALREADY_EXISTS',
        );
      }
    }

    const roles =
      input.roleIds !== undefined
        ? await this.references.resolveGroupRoles(input.roleIds)
        : undefined;

    const updated = group.update({
      name: input.name,
      code,
      description: input.description,
      roleIds: roles?.map((role) => role.id),
      status: input.status,
    });

    await this.groups.update(updated);

    return toInternalGroupDTO(updated);
  }
}

export class DeactivateInternalGroupUseCase {
  constructor(private readonly groups: InternalGroupRepository) {}

  async execute(id: string): Promise<void> {
    const group = await this.groups.findById(id);
    if (!group) {
      throw new NotFoundError(`Group with id "${id}" was not found.`, 'GROUP_NOT_FOUND');
    }

    await this.groups.update(group.update({ status: 'inactive' }));
  }
}
