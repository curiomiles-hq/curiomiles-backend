import { Department } from '../../../../domain/entities/department.entity.js';

export interface DepartmentRecord {
  id: string;
  name: string;
}

export function toDepartmentEntity(record: DepartmentRecord): Department {
  return Department.restore({ id: record.id, name: record.name });
}
