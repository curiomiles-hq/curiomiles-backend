import type { AccessStatus } from '../entities/access-validation.js';
import type { Department } from '../entities/department.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListDepartmentsOptions extends PageRequest {
  search?: string;
  status?: AccessStatus;
}

export interface DepartmentRepository {
  save(department: Department): Promise<void>;
  update(department: Department): Promise<void>;
  findById(id: string): Promise<Department | null>;
  findByCode(code: string): Promise<Department | null>;
  list(options: ListDepartmentsOptions): Promise<PageResult<Department>>;
}
