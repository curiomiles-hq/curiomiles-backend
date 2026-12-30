import {
  Product,
  type ProductActivityRating,
  type ProductPackage,
  type ProductDepartureMode,
  type ProductLifecycle,
  type ProductOperatedBy,
  type ProductType,
  type ProductVisibility,
} from '../../../../domain/entities/product.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface ProductRecord {
  _id: MongooseId;
  title: string;
  slug: string;
  operatedBy: ProductOperatedBy;
  dmcName?: string;
  productLink?: string;
  visibility: ProductVisibility;
  lifecycle: ProductLifecycle;
  productCode: string;
  productCodeKey: string;
  productType: ProductType;
  departureMode: ProductDepartureMode;
  destinationIds?: string[];
  primaryDestinationId: string;
  startPoint?: string;
  endPoint?: string;
  minAge: number;
  maxAge: number;
  minGroupSize: number;
  maxGroupSize: number;
  womenOnly?: boolean;
  eventActivityId?: string | null;
  audienceIds?: string[];
  themeIds?: string[];
  metaTitle?: string;
  metaDescription?: string;
  vibeTitle?: string;
  packages?: ProductPackage[];
  activityRatings?: ProductActivityRating[];
  createdBy: string;
  updatedBy: string;
  publishedBy?: string | null;
  publishedAt?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

function toIso(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

export function toProductEntity(record: ProductRecord): Product {
  return Product.restore({
    id: toIdString(record._id),
    title: record.title,
    slug: record.slug,
    operatedBy: record.operatedBy,
    dmcName: record.dmcName ?? '',
    productLink: record.productLink ?? '',
    visibility: record.visibility,
    lifecycle: record.lifecycle,
    productCode: record.productCode,
    productCodeKey: record.productCodeKey,
    productType: record.productType,
    departureMode: record.departureMode,
    destinationIds: record.destinationIds ?? [],
    primaryDestinationId: record.primaryDestinationId,
    startPoint: record.startPoint ?? '',
    endPoint: record.endPoint ?? '',
    minAge: record.minAge,
    maxAge: record.maxAge,
    minGroupSize: record.minGroupSize,
    maxGroupSize: record.maxGroupSize,
    womenOnly: record.womenOnly ?? false,
    eventActivityId: record.eventActivityId ?? null,
    audienceIds: record.audienceIds ?? [],
    themeIds: record.themeIds ?? [],
    metaTitle: record.metaTitle ?? '',
    metaDescription: record.metaDescription ?? '',
    vibeTitle: record.vibeTitle ?? 'Is this trip for me?',
    packages: (record.packages ?? []).map((pkg) => ({ ...pkg })),
    activityRatings: (record.activityRatings ?? []).map((rating) => ({
      categoryId: rating.categoryId,
      stars: rating.stars,
    })),
    createdBy: record.createdBy,
    updatedBy: record.updatedBy,
    publishedBy: record.publishedBy ?? null,
    publishedAt: record.publishedAt ?? null,
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt),
  });
}
