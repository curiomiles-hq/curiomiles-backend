import {
  SupplyOption,
  type SupplyOptionCategory,
} from '../../../../domain/entities/supply-option.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface SupplyOptionRecord {
  _id: MongooseId;
  category: string;
  name: string;
}

export function toSupplyOptionEntity(record: SupplyOptionRecord): SupplyOption {
  return SupplyOption.restore({
    id: toIdString(record._id),
    category: record.category as SupplyOptionCategory,
    name: record.name,
  });
}
