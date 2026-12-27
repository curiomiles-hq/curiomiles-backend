import { ConflictError } from '../../errors/application.error.js';
import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDepartmentDTO } from '../../mappers/access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { Department } from '../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';

export class CreateDepartmentUseCase {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(name: string): Promise<NamedRefDTO> {
    const department = Department.create({ name }, this.ids.generate());
    const existing = await this.departments.findByName(department.name);
    if (existing) {
      throw new ConflictError(
        'A department with this name already exists.',
        'DEPARTMENT_NAME_TAKEN',
      );
    }
    const saved = await this.departments.save(department);
    return toDepartmentDTO(saved);
  }
}
