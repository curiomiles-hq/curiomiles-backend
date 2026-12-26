import {
  StayOption,
  type StayOptionCategory,
} from '../../../../domain/entities/stay-option.entity.js';

export interface StayOptionRecord {
  id: string;
  category: string;
  name: string;
}

export function toStayOptionEntity(record: StayOptionRecord): StayOption {
  return StayOption.restore({
    id: record.id,
    category: record.category as StayOptionCategory,
    name: record.name,
  });
}
