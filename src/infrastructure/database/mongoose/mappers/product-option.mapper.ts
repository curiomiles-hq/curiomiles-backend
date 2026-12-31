import {
  ProductAudience,
  ProductTheme,
} from '../../../../domain/entities/product-option.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface ProductOptionRecord {
  _id: MongooseId;
  name: string;
  nameKey: string;
  sortOrder: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

function toIso(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function toOptionProps(record: ProductOptionRecord) {
  return {
    id: toIdString(record._id),
    name: record.name,
    nameKey: record.nameKey,
    sortOrder: record.sortOrder,
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt),
  };
}

export function toProductAudienceEntity(record: ProductOptionRecord): ProductAudience {
  return ProductAudience.restore(toOptionProps(record));
}

export function toProductThemeEntity(record: ProductOptionRecord): ProductTheme {
  return ProductTheme.restore(toOptionProps(record));
}
