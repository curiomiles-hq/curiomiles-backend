import { Country } from '../../../../domain/entities/country.entity.js';
import {
  GeoPlace,
  type GeoDataSource,
  type GeoVerificationStatus,
} from '../../../../domain/entities/geo-place.entity.js';
import type { MongooseId } from '../object-id.js';
import { toIdString } from '../object-id.js';

export interface CountryRecord {
  _id: MongooseId;
  code: string;
  iso3?: string;
  isoNumeric?: string;
  name: string;
  capital?: string;
  continent?: string;
  currencyCode?: string;
  currencyName?: string;
  phoneCode?: string;
  population?: number;
  areaSqKm?: number;
  languages?: string[];
  languageNames?: string[];
  neighbours?: string[];
  timezones?: string[];
  geonameId?: number | null;
  sourceFile?: string;
}

export function toCountryEntity(record: CountryRecord): Country {
  return Country.restore({
    id: toIdString(record._id),
    code: record.code,
    iso3: record.iso3 ?? '',
    isoNumeric: record.isoNumeric ?? '',
    name: record.name,
    capital: record.capital ?? '',
    continent: record.continent ?? '',
    currencyCode: record.currencyCode ?? '',
    currencyName: record.currencyName ?? '',
    phoneCode: record.phoneCode ?? '',
    population: record.population ?? 0,
    areaSqKm: record.areaSqKm ?? 0,
    languages: record.languages ?? [],
    languageNames: record.languageNames ?? [],
    neighbours: record.neighbours ?? [],
    timezones: record.timezones ?? [],
    geonameId: record.geonameId ?? null,
    sourceFile: record.sourceFile ?? 'countryInfo.txt',
  });
}

export interface GeoPlaceRecord {
  _id: MongooseId;
  geonameId?: number | null;
  name: string;
  asciiName?: string;
  normalizedName: string;
  normalizedAsciiName?: string;
  nameTokens?: string[];
  featureClass: string;
  featureCode: string;
  countryCode: string;
  admin1Code?: string;
  admin2Code?: string;
  admin3Code?: string;
  admin4Code?: string;
  admin1Name?: string;
  admin2Name?: string;
  latitude: number;
  longitude: number;
  elevation?: number | null;
  population?: number;
  timezone?: string;
  modificationDate?: string | null;
  dataSource?: GeoDataSource;
  verificationStatus?: GeoVerificationStatus;
  sourceFile?: string;
  importJobId?: string | null;
  createdBy?: string | null;
}

export function toGeoPlaceEntity(record: GeoPlaceRecord): GeoPlace {
  return GeoPlace.restore({
    id: toIdString(record._id),
    geonameId: record.geonameId ?? null,
    name: record.name,
    asciiName: record.asciiName ?? record.name,
    normalizedName: record.normalizedName,
    normalizedAsciiName: record.normalizedAsciiName ?? record.normalizedName,
    nameTokens: record.nameTokens ?? [],
    featureClass: record.featureClass,
    featureCode: record.featureCode,
    countryCode: record.countryCode,
    admin1Code: record.admin1Code ?? '',
    admin2Code: record.admin2Code ?? '',
    admin3Code: record.admin3Code ?? '',
    admin4Code: record.admin4Code ?? '',
    admin1Name: record.admin1Name ?? '',
    admin2Name: record.admin2Name ?? '',
    latitude: record.latitude,
    longitude: record.longitude,
    elevation: record.elevation ?? null,
    population: record.population ?? 0,
    timezone: record.timezone ?? '',
    modificationDate: record.modificationDate ?? null,
    dataSource: record.dataSource ?? 'internal',
    verificationStatus: record.verificationStatus ?? 'unverified',
    sourceFile: record.sourceFile ?? '',
    importJobId: record.importJobId ?? null,
    createdBy: record.createdBy ?? null,
  });
}

export interface GeoPlaceNameRow {
  _id: MongooseId;
  geoPlaceId: string;
  alternateNameId?: number | null;
  name: string;
  normalizedName: string;
  languageCode?: string;
  isPreferred?: boolean;
  isShort?: boolean;
  isColloquial?: boolean;
  isHistoric?: boolean;
}

export interface GeoPlaceRelationRow {
  _id: MongooseId;
  fromPlaceId: string;
  toPlaceId: string;
  relationType: string;
  source?: string;
}

export interface GeoFeatureClassRow {
  _id: MongooseId;
  code: string;
  name: string;
  description?: string;
}

export interface GeoFeatureCodeRow {
  _id: MongooseId;
  classCode: string;
  code: string;
  fullCode: string;
  name: string;
  description?: string;
}
