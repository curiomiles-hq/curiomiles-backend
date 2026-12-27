import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';

export class DeleteDepartmentUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(id: string): Promise<{ id: string }> {
    const existing = await this.departments.findById(id);
    if (!existing) {
      throw new NotFoundError('Department not found.', 'DEPARTMENT_NOT_FOUND');
    }
    if (await this.departments.isInUse(id)) {
      throw new ConflictError(
        'This department is in use by users or permission rules and cannot be deleted.',
        'DEPARTMENT_IN_USE',
      );
    }
    await this.departments.remove(id);
    return { id };
  }
}
