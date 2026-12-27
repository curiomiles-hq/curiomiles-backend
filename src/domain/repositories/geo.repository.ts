import type { Country } from '../entities/country.entity.js';
import type { GeoPlace } from '../entities/geo-place.entity.js';

export interface GeoPlaceFilters {
  q?: string;
  featureClass?: string;
  featureCode?: string;
  countryCode?: string;
  admin1Code?: string;
  admin2Code?: string;
  dataSource?: string;
  verificationStatus?: string;
}

export interface GeoPlaceListQuery extends GeoPlaceFilters {
  page: number;
  limit: number;
}

export interface GeoSearchQuery extends GeoPlaceFilters {
  page: number;
  limit: number;
  linkedPlaceIds?: string[];
}

export interface GeoSearchHit {
  place: GeoPlace;
  score: number;
  matchedName: string | null;
}

export interface GeoSearchPage {
  items: GeoSearchHit[];
  total: number;
  fuzzy: boolean;
}

export interface GeoNearbyQuery {
  latitude: number;
  longitude: number;
  radiusKm: number;
  limit: number;
  featureClass?: string;
  featureCode?: string;
  countryCode?: string;
}

export interface GeoNearbyHit {
  place: GeoPlace;
  distanceKm: number;
}

export interface GeoPlaceNameRecord {
  id: string;
  geoPlaceId: string;
  alternateNameId: number | null;
  name: string;
  normalizedName: string;
  languageCode: string;
  isPreferred: boolean;
  isShort: boolean;
  isColloquial: boolean;
  isHistoric: boolean;
}

export interface GeoPlaceRelationRecord {
  id: string;
  fromPlaceId: string;
  toPlaceId: string;
  relationType: string;
  source: string;
}

export interface GeoFeatureClassRecord {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface GeoFeatureCodeRecord {
  id: string;
  classCode: string;
  code: string;
  fullCode: string;
  name: string;
  description: string;
}

export interface GeoStats {
  totalPlaces: number;
  totalImportedPlaces: number;
  totalInternalPlaces: number;
  totalCountries: number;
  totalStates: number;
  totalCitiesAndVillages: number;
  totalNaturalFeatures: number;
  totalFeatureClasses: number;
  totalFeatureCodes: number;
  totalAlternateNames: number;
}

export interface GeoPlaceChildrenQuery {
  placeId: string;
  page: number;
  limit: number;
  featureClass?: string;
}

export interface GeoRepository {
  listPlaces(query: GeoPlaceListQuery): Promise<{ items: GeoPlace[]; total: number }>;
  searchPlaces(query: GeoSearchQuery): Promise<GeoSearchPage>;
  searchNearby(query: GeoNearbyQuery): Promise<GeoNearbyHit[]>;
  findPlaceById(id: string): Promise<GeoPlace | null>;
  findPlacesByIds(ids: string[]): Promise<GeoPlace[]>;
  savePlace(place: GeoPlace): Promise<GeoPlace>;
  listPlaceNames(
    placeId: string,
    query: { page: number; limit: number },
  ): Promise<{ items: GeoPlaceNameRecord[]; total: number }>;
  listPlaceRelations(placeId: string, limit: number): Promise<GeoPlaceRelationRecord[]>;
  createRelation(input: {
    fromPlaceId: string;
    toPlaceId: string;
    relationType: string;
    source: string;
  }): Promise<void>;
  listChildren(query: GeoPlaceChildrenQuery): Promise<{ items: GeoPlace[]; total: number }>;
  findAncestorPlaces(place: GeoPlace): Promise<GeoPlace[]>;
  findPlacesByNormalizedName(
    nameKey: string,
    countryCode: string,
    limit: number,
  ): Promise<GeoPlace[]>;
  listCountries(query: {
    q?: string;
    page: number;
    limit: number;
  }): Promise<{ items: Country[]; total: number }>;
  findCountryById(id: string): Promise<Country | null>;
  findCountryByCode(code: string): Promise<Country | null>;
  listCountryAdministrativeAreas(query: {
    countryCode: string;
    level: 1 | 2;
    parentAdmin1Code?: string;
    page: number;
    limit: number;
  }): Promise<{ items: GeoPlace[]; total: number }>;
  listFeatureClasses(): Promise<GeoFeatureClassRecord[]>;
  listFeatureCodes(featureClass?: string): Promise<GeoFeatureCodeRecord[]>;
  getStats(): Promise<GeoStats>;
}
