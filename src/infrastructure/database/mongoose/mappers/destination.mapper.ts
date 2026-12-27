import type { AuditLogProps } from '../../../../domain/entities/audit-log.entity.js';
import { DestinationCategory } from '../../../../domain/entities/destination-category.entity.js';
import {
  Destination,
  type DestinationPublicationStatus,
  type DestinationSourceType,
  type DestinationStatus,
  type DestinationVerificationStatus,
} from '../../../../domain/entities/destination.entity.js';
import { ImportJob, type ImportJobStatus } from '../../../../domain/entities/import-job.entity.js';
import type { MongooseId } from '../object-id.js';
import { toIdString } from '../object-id.js';

function iso(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function nullableIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return iso(value);
}

export interface DestinationCategoryRecord {
  _id: MongooseId;
  name: string;
  nameKey: string;
  parentId?: string | null;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export function toDestinationCategoryEntity(
  record: DestinationCategoryRecord,
): DestinationCategory {
  return DestinationCategory.restore({
    id: toIdString(record._id),
    name: record.name,
    nameKey: record.nameKey,
    parentId: record.parentId ?? null,
    description: record.description ?? '',
    isActive: record.isActive ?? true,
    sortOrder: record.sortOrder ?? 0,
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
  });
}

export interface DestinationRecord {
  _id: MongooseId;
  name: string;
  nameKey: string;
  shortDescription?: string;
  fullDescription?: string;
  categoryId: string;
  subcategoryId?: string;
  tags?: string[];
  countryCode: string;
  admin1Code?: string;
  admin1Name?: string;
  admin2Code?: string;
  admin2Name?: string;
  cityName?: string;
  latitude: number;
  longitude: number;
  address?: string;
  geoPlaceId?: string | null;
  sourceType: DestinationSourceType;
  externalReference?: string;
  images?: Array<{ url: string; alt: string }>;
  highlights?: string[];
  bestTimeToVisit?: string;
  notes?: string;
  status: DestinationStatus;
  createdBy: string;
  verifiedBy?: string | null;
  verifiedAt?: Date | null;
  publishedBy?: string | null;
  publishedAt?: Date | null;
  archivedBy?: string | null;
  archivedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export function toDestinationEntity(record: DestinationRecord): Destination {
  return Destination.restore({
    id: toIdString(record._id),
    name: record.name,
    nameKey: record.nameKey,
    shortDescription: record.shortDescription ?? '',
    fullDescription: record.fullDescription ?? '',
    categoryId: record.categoryId,
    subcategoryId: record.subcategoryId ?? '',
    tags: record.tags ?? [],
    countryCode: record.countryCode,
    admin1Code: record.admin1Code ?? '',
    admin1Name: record.admin1Name ?? '',
    admin2Code: record.admin2Code ?? '',
    admin2Name: record.admin2Name ?? '',
    cityName: record.cityName ?? '',
    latitude: record.latitude,
    longitude: record.longitude,
    address: record.address ?? '',
    geoPlaceId: record.geoPlaceId ?? null,
    sourceType: record.sourceType,
    externalReference: record.externalReference ?? '',
    images: (record.images ?? []).map((image) => ({ url: image.url, alt: image.alt ?? '' })),
    highlights: record.highlights ?? [],
    bestTimeToVisit: record.bestTimeToVisit ?? '',
    notes: record.notes ?? '',
    status: record.status,
    createdBy: record.createdBy,
    verifiedBy: record.verifiedBy ?? null,
    verifiedAt: nullableIso(record.verifiedAt),
    publishedBy: record.publishedBy ?? null,
    publishedAt: nullableIso(record.publishedAt),
    archivedBy: record.archivedBy ?? null,
    archivedAt: nullableIso(record.archivedAt),
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
  });
}

export interface ImportJobRecord {
  _id: MongooseId;
  source: 'geonames';
  countryCode: string;
  dryRun: boolean;
  status: ImportJobStatus;
  stage?: string;
  totalRecords?: number;
  processedRecords?: number;
  insertedRecords?: number;
  updatedRecords?: number;
  skippedRecords?: number;
  failedRecords?: number;
  stageTotalRecords?: number;
  stageProcessedRecords?: number;
  startTime?: string | null;
  completionTime?: string | null;
  errorLog?: Array<{
    stage: string;
    file: string;
    line: number | null;
    geonameId: number | null;
    message: string;
    createdAt: string;
  }>;
  retryOf?: string | null;
  createdBy?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export function toImportJobEntity(record: ImportJobRecord): ImportJob {
  return ImportJob.restore({
    id: toIdString(record._id),
    source: record.source,
    countryCode: record.countryCode,
    dryRun: record.dryRun,
    status: record.status,
    stage: record.stage ?? 'queued',
    totalRecords: record.totalRecords ?? 0,
    processedRecords: record.processedRecords ?? 0,
    insertedRecords: record.insertedRecords ?? 0,
    updatedRecords: record.updatedRecords ?? 0,
    skippedRecords: record.skippedRecords ?? 0,
    failedRecords: record.failedRecords ?? 0,
    stageTotalRecords: record.stageTotalRecords ?? 0,
    stageProcessedRecords: record.stageProcessedRecords ?? 0,
    startTime: record.startTime ?? null,
    completionTime: record.completionTime ?? null,
    errorLog: (record.errorLog ?? []).map((entry) => ({
      stage: entry.stage,
      ...(entry.file ? { file: entry.file } : {}),
      ...(entry.line !== undefined && entry.line !== null ? { line: entry.line } : {}),
      geonameId: entry.geonameId ?? null,
      message: entry.message,
      createdAt: entry.createdAt,
    })),
    retryOf: record.retryOf ?? null,
    createdBy: record.createdBy ?? null,
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
  });
}

export interface AuditLogRecord {
  _id: MongooseId;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt?: Date;
}

export function toAuditLogProps(record: AuditLogRecord): AuditLogProps {
  return {
    id: toIdString(record._id),
    actorId: record.actorId ?? null,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    summary: record.summary,
    metadata: record.metadata ?? {},
    createdAt: iso(record.createdAt),
  };
}

export type { DestinationVerificationStatus, DestinationPublicationStatus };
