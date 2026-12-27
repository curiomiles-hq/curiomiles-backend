import type {
  DestinationImage,
  DestinationPublicationStatus,
  DestinationSourceType,
  DestinationStatus,
  DestinationVerificationStatus,
} from '../../domain/entities/destination.entity.js';
import type { GeoNamedRefDTO, GeoPlaceSummaryDTO } from './geo.dto.js';

export interface DestinationCategoryDTO {
  id: string;
  name: string;
  parentId: string | null;
  parentName: string | null;
  description: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DestinationCreatorDTO {
  id: string;
  name: string;
  email: string;
}

export interface DestinationDTO {
  id: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  categoryId: string;
  subcategoryId: string;
  category: GeoNamedRefDTO | null;
  subcategory: GeoNamedRefDTO | null;
  tags: string[];
  countryCode: string;
  countryName: string;
  admin1Code: string;
  admin1Name: string;
  admin2Code: string;
  admin2Name: string;
  cityName: string;
  latitude: number;
  longitude: number;
  address: string;
  geoPlaceId: string | null;
  geoPlace: GeoPlaceSummaryDTO | null;
  sourceType: DestinationSourceType;
  externalReference: string;
  images: DestinationImage[];
  highlights: string[];
  bestTimeToVisit: string;
  notes: string;
  status: DestinationStatus;
  verificationStatus: DestinationVerificationStatus;
  publicationStatus: DestinationPublicationStatus;
  creator: DestinationCreatorDTO | null;
  createdBy: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  archivedBy: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DestinationListMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DestinationOverviewDTO {
  stats: {
    totalPlaces: number;
    totalCountries: number;
    totalStates: number;
    totalCitiesAndVillages: number;
    totalNaturalFeatures: number;
    totalCuratedDestinations: number;
    pendingDestinationReviews: number;
    totalImportedRecords: number;
    failedImportJobs: number;
    totalAlternateNames: number;
    totalInternalPlaces: number;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
    actorId: string | null;
    createdAt: string;
  }>;
  recentImports: Array<{
    id: string;
    source: string;
    countryCode: string;
    status: string;
    dryRun: boolean;
    totalRecords: number;
    processedRecords: number;
    insertedRecords: number;
    updatedRecords: number;
    skippedRecords: number;
    failedRecords: number;
    startTime: string | null;
    completionTime: string | null;
    createdAt: string;
  }>;
  catalog: {
    featureClasses: Array<{ code: string; name: string }>;
  };
}
