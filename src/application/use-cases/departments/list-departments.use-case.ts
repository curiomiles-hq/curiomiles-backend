import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDepartmentDTO } from '../../mappers/access.mapper.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';

export class ListDepartmentsUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(): Promise<NamedRefDTO[]> {
    const departments = await this.departments.list();
    return departments.map(toDepartmentDTO);
  }
}
