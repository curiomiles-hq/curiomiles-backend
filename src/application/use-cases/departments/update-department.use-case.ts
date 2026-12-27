import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDepartmentDTO } from '../../mappers/access.mapper.js';
import { Department } from '../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';

export class UpdateDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(id: string, name: string): Promise<NamedRefDTO> {
    const existing = await this.departments.findById(id);
    if (!existing) {
      throw new NotFoundError('Department not found.', 'DEPARTMENT_NOT_FOUND');
    }

    const renamed = Department.rename(existing.toProps(), name);
    const duplicate = await this.departments.findByName(renamed.name);
    if (duplicate && duplicate.id !== id) {
      throw new ConflictError(
        'A department with this name already exists.',
        'DEPARTMENT_NAME_TAKEN',
      );
    }

    const saved = await this.departments.save(renamed);
    return toDepartmentDTO(saved);
  }
}
