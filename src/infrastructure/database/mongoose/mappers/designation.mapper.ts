import { Designation } from '../../../../domain/entities/designation.entity.js';

export interface DesignationRecord {
  id: string;
  name: string;
}

export function toDesignationEntity(record: DesignationRecord): Designation {
  return Designation.restore({ id: record.id, name: record.name });
}
