import { ValidationError } from '../errors/application.error.js';
import type { Department } from '../../domain/entities/department.entity.js';
import type { Designation } from '../../domain/entities/designation.entity.js';
import type { UserInput } from '../../domain/entities/user.entity.js';
import type { DepartmentRepository } from '../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../domain/repositories/designation.repository.js';

export interface ResolvedUserReferences {
  department: Department;
  designation: Designation;
}

export async function resolveUserReferences(
  departments: DepartmentRepository,
  designations: DesignationRepository,
  input: Pick<UserInput, 'departmentId' | 'designationId'>,
): Promise<ResolvedUserReferences> {
  const [department, designation] = await Promise.all([
    departments.findById(input.departmentId),
    designations.findById(input.designationId),
  ]);

  if (!department) {
    throw new ValidationError('Choose a valid department.', 'USER_DEPARTMENT_INVALID');
  }
  if (!designation) {
    throw new ValidationError('Choose a valid designation.', 'USER_DESIGNATION_INVALID');
  }

  return { department, designation };
}
