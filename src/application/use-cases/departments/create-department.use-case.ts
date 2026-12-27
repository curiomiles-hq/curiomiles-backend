import { ConflictError } from '../../errors/application.error.js';
import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDepartmentDTO } from '../../mappers/access.mapper.js';
import { Department } from '../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';

export class CreateDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(name: string): Promise<NamedRefDTO> {
    const department = Department.create({ name });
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
