import type { AccessStatus } from '../../../domain/entities/access-validation.js';
import { Designation } from '../../../domain/entities/designation.entity.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import { EntityCode } from '../../../domain/value-objects/entity-code.js';
import type { DesignationDTO } from '../../dtos/internal-access.dto.js';
import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import { toDesignationDTO } from '../../mappers/internal-access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListDesignationsInput {
  search?: string;
  status?: AccessStatus;
  page?: number;
  limit?: number;
}

export class ListDesignationsUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(input: ListDesignationsInput = {}): Promise<Paginated<DesignationDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.designations.list({
      search: input.search,
      status: input.status,
      page,
      limit,
    });

    return toPaginated(items.map(toDesignationDTO), total, page, limit);
  }
}

export class GetDesignationUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(id: string): Promise<DesignationDTO> {
    const designation = await this.designations.findById(id);
    if (!designation) {
      throw new NotFoundError(
        `Designation with id "${id}" was not found.`,
        'DESIGNATION_NOT_FOUND',
      );
    }
    return toDesignationDTO(designation);
  }
}

export interface CreateDesignationInput {
  name: string;
  code: string;
  description?: string | null;
  status?: AccessStatus;
}

export class CreateDesignationUseCase {
  constructor(
    private readonly designations: DesignationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateDesignationInput): Promise<DesignationDTO> {
    const code = EntityCode.create(input.code).value;

    if (await this.designations.findByCode(code)) {
      throw new ConflictError(
        `Designation code "${code}" already exists.`,
        'DESIGNATION_CODE_ALREADY_EXISTS',
      );
    }

    const designation = Designation.create({
      id: this.idGenerator.generate(),
      name: input.name,
      code,
      description: input.description ?? null,
      status: input.status,
    });

    await this.designations.save(designation);

    return toDesignationDTO(designation);
  }
}

export interface UpdateDesignationInput {
  name?: string;
  code?: string;
  description?: string | null;
  status?: AccessStatus;
}

export class UpdateDesignationUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(id: string, input: UpdateDesignationInput): Promise<DesignationDTO> {
    const designation = await this.designations.findById(id);
    if (!designation) {
      throw new NotFoundError(
        `Designation with id "${id}" was not found.`,
        'DESIGNATION_NOT_FOUND',
      );
    }

    let code: string | undefined;
    if (input.code !== undefined) {
      code = EntityCode.create(input.code).value;
      const existing = await this.designations.findByCode(code);
      if (existing && existing.id !== designation.id) {
        throw new ConflictError(
          `Designation code "${code}" already exists.`,
          'DESIGNATION_CODE_ALREADY_EXISTS',
        );
      }
    }

    const updated = designation.update({
      name: input.name,
      code,
      description: input.description,
      status: input.status,
    });

    await this.designations.update(updated);

    return toDesignationDTO(updated);
  }
}

export class DeactivateDesignationUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(id: string): Promise<void> {
    const designation = await this.designations.findById(id);
    if (!designation) {
      throw new NotFoundError(
        `Designation with id "${id}" was not found.`,
        'DESIGNATION_NOT_FOUND',
      );
    }

    await this.designations.update(designation.update({ status: 'inactive' }));
  }
}
