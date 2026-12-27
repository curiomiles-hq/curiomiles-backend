import type { DestinationCategoryDTO, DestinationDTO } from '../dtos/destination.dto.js';
import type { DestinationCategory } from '../../domain/entities/destination-category.entity.js';
import type { Destination } from '../../domain/entities/destination.entity.js';
import type { Country } from '../../domain/entities/country.entity.js';
import type { GeoPlace } from '../../domain/entities/geo-place.entity.js';
import type { AuditLogProps } from '../../domain/entities/audit-log.entity.js';
import type { ImportJob } from '../../domain/entities/import-job.entity.js';
import type { ImportJobDTO } from '../dtos/import-job.dto.js';
import { toGeoPlaceSummaryDTO, type FeatureLookup } from './geo.mapper.js';

export interface DestinationLookup {
  categories: Map<string, DestinationCategory>;
  countries: Map<string, Country>;
  creators: Map<string, { id: string; name: string; email: string }>;
  places: Map<string, GeoPlace>;
  features: FeatureLookup;
}

export function toDestinationDTO(
  destination: Destination,
  lookup: DestinationLookup,
): DestinationDTO {
  const props = destination.toProps();
  const category = lookup.categories.get(props.categoryId) ?? null;
  const subcategory = props.subcategoryId
    ? (lookup.categories.get(props.subcategoryId) ?? null)
    : null;
  const country = lookup.countries.get(props.countryCode) ?? null;
  const geoPlace = props.geoPlaceId ? (lookup.places.get(props.geoPlaceId) ?? null) : null;
  return {
    id: props.id,
    name: props.name,
    shortDescription: props.shortDescription,
    fullDescription: props.fullDescription,
    categoryId: props.categoryId,
    subcategoryId: props.subcategoryId,
    category: category ? { id: category.id, name: category.toProps().name } : null,
    subcategory: subcategory ? { id: subcategory.id, name: subcategory.toProps().name } : null,
    tags: props.tags,
    countryCode: props.countryCode,
    countryName: country ? country.toProps().name : props.countryCode,
    admin1Code: props.admin1Code,
    admin1Name: props.admin1Name,
    admin2Code: props.admin2Code,
    admin2Name: props.admin2Name,
    cityName: props.cityName,
    latitude: props.latitude,
    longitude: props.longitude,
    address: props.address,
    geoPlaceId: props.geoPlaceId,
    geoPlace: geoPlace
      ? toGeoPlaceSummaryDTO(geoPlace, lookup.features, country ? country.toProps().name : '')
      : null,
    sourceType: props.sourceType,
    externalReference: props.externalReference,
    images: props.images,
    highlights: props.highlights,
    bestTimeToVisit: props.bestTimeToVisit,
    notes: props.notes,
    status: props.status,
    verificationStatus: destination.verificationStatus,
    publicationStatus: destination.publicationStatus,
    creator: lookup.creators.get(props.createdBy) ?? null,
    createdBy: props.createdBy,
    verifiedBy: props.verifiedBy,
    verifiedAt: props.verifiedAt,
    publishedBy: props.publishedBy,
    publishedAt: props.publishedAt,
    archivedBy: props.archivedBy,
    archivedAt: props.archivedAt,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}

export function toDestinationCategoryDTO(
  category: DestinationCategory,
  allCategories: Map<string, DestinationCategory>,
): DestinationCategoryDTO {
  const props = category.toProps();
  const parent = props.parentId ? allCategories.get(props.parentId) : null;
  return {
    id: props.id,
    name: props.name,
    parentId: props.parentId,
    parentName: parent ? parent.toProps().name : null,
    description: props.description,
    isActive: props.isActive,
    sortOrder: props.sortOrder,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}

export function toImportJobDTO(job: ImportJob): ImportJobDTO {
  const props = job.toProps();
  return { ...props };
}

export function toAuditLogSummary(entry: AuditLogProps): {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorId: string | null;
  createdAt: string;
} {
  return {
    id: entry.id,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    summary: entry.summary,
    actorId: entry.actorId,
    createdAt: entry.createdAt,
  };
}
