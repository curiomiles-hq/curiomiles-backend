import { Department } from '../../../../domain/entities/department.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface DepartmentRecord {
  _id: MongooseId;
  name: string;
}

export function toDepartmentEntity(record: DepartmentRecord): Department {
  return Department.restore({ id: toIdString(record._id), name: record.name });
}
