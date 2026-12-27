import type { Department } from '../entities/department.entity.js';

export interface DepartmentRepository {
  list(): Promise<Department[]>;
  findById(id: string): Promise<Department | null>;
  findByName(name: string): Promise<Department | null>;
  save(department: Department): Promise<Department>;
  isInUse(id: string): Promise<boolean>;
  remove(id: string): Promise<void>;
}
