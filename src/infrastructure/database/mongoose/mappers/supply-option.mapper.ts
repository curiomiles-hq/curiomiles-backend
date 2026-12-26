import {
  SupplyOption,
  type SupplyOptionCategory,
} from '../../../../domain/entities/supply-option.entity.js';

export interface SupplyOptionRecord {
  id: string;
  category: string;
  name: string;
}

export function toSupplyOptionEntity(record: SupplyOptionRecord): SupplyOption {
  return SupplyOption.restore({
    id: record.id,
    category: record.category as SupplyOptionCategory,
    name: record.name,
  });
}
