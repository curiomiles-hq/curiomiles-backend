import { Designation } from '../../../../domain/entities/designation.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface DesignationRecord {
  _id: MongooseId;
  name: string;
}

export function toDesignationEntity(record: DesignationRecord): Designation {
  return Designation.restore({ id: toIdString(record._id), name: record.name });
}
