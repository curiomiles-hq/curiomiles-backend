import type { AccessStatus } from '../../../domain/entities/access-validation.js';
import { Department } from '../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import { EntityCode } from '../../../domain/value-objects/entity-code.js';
import type { DepartmentDTO } from '../../dtos/internal-access.dto.js';
import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import { toDepartmentDTO } from '../../mappers/internal-access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListDepartmentsInput {
  search?: string;
  status?: AccessStatus;
  page?: number;
  limit?: number;
}

export class ListDepartmentsUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(input: ListDepartmentsInput = {}): Promise<Paginated<DepartmentDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.departments.list({
      search: input.search,
      status: input.status,
      page,
      limit,
    });

    return toPaginated(items.map(toDepartmentDTO), total, page, limit);
  }
}

export class GetDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(id: string): Promise<DepartmentDTO> {
    const department = await this.departments.findById(id);
    if (!department) {
      throw new NotFoundError(`Department with id "${id}" was not found.`, 'DEPARTMENT_NOT_FOUND');
    }
    return toDepartmentDTO(department);
  }
}

export interface CreateDepartmentInput {
  name: string;
  code: string;
  description?: string | null;
  status?: AccessStatus;
}

export class CreateDepartmentUseCase {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateDepartmentInput): Promise<DepartmentDTO> {
    const code = EntityCode.create(input.code).value;

    if (await this.departments.findByCode(code)) {
      throw new ConflictError(
        `Department code "${code}" already exists.`,
        'DEPARTMENT_CODE_ALREADY_EXISTS',
      );
    }

    const department = Department.create({
      id: this.idGenerator.generate(),
      name: input.name,
      code,
      description: input.description ?? null,
      status: input.status,
    });

    await this.departments.save(department);

    return toDepartmentDTO(department);
  }
}

export interface UpdateDepartmentInput {
  name?: string;
  code?: string;
  description?: string | null;
  status?: AccessStatus;
}

export class UpdateDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(id: string, input: UpdateDepartmentInput): Promise<DepartmentDTO> {
    const department = await this.departments.findById(id);
    if (!department) {
      throw new NotFoundError(`Department with id "${id}" was not found.`, 'DEPARTMENT_NOT_FOUND');
    }

    let code: string | undefined;
    if (input.code !== undefined) {
      code = EntityCode.create(input.code).value;
      const existing = await this.departments.findByCode(code);
      if (existing && existing.id !== department.id) {
        throw new ConflictError(
          `Department code "${code}" already exists.`,
          'DEPARTMENT_CODE_ALREADY_EXISTS',
        );
      }
    }

    const updated = department.update({
      name: input.name,
      code,
      description: input.description,
      status: input.status,
    });

    await this.departments.update(updated);

    return toDepartmentDTO(updated);
  }
}

export class DeactivateDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(id: string): Promise<void> {
    const department = await this.departments.findById(id);
    if (!department) {
      throw new NotFoundError(`Department with id "${id}" was not found.`, 'DEPARTMENT_NOT_FOUND');
    }

    await this.departments.update(department.update({ status: 'inactive' }));
  }
}
