import type {
  CountryDTO,
  GeoAncestorDTO,
  GeoFeatureClassDTO,
  GeoFeatureCodeDTO,
  GeoPlaceDetailDTO,
  GeoPlaceNameDTO,
  GeoPlaceRelationDTO,
  GeoPlaceSearchItemDTO,
  GeoPlaceSummaryDTO,
  GeoPlaceNearbyDTO,
} from '../dtos/geo.dto.js';
import type { Country } from '../../domain/entities/country.entity.js';
import type { GeoPlace } from '../../domain/entities/geo-place.entity.js';
import type {
  GeoFeatureClassRecord,
  GeoFeatureCodeRecord,
  GeoPlaceNameRecord,
  GeoPlaceRelationRecord,
} from '../../domain/repositories/geo.repository.js';

export interface FeatureLookup {
  classNames: Map<string, string>;
  codeNames: Map<string, string>;
  codeDescriptions: Map<string, string>;
}

export function createFeatureLookup(
  classes: GeoFeatureClassRecord[],
  codes: GeoFeatureCodeRecord[],
): FeatureLookup {
  return {
    classNames: new Map(classes.map((item) => [item.code, item.name])),
    codeNames: new Map(codes.map((item) => [item.fullCode, item.name])),
    codeDescriptions: new Map(codes.map((item) => [item.fullCode, item.description])),
  };
}

export function toGeoPlaceSummaryDTO(
  place: GeoPlace,
  features: FeatureLookup,
  countryName = '',
): GeoPlaceSummaryDTO {
  const props = place.toProps();
  const fullCode = `${props.featureClass}.${props.featureCode}`;
  return {
    id: props.id,
    geonameId: props.geonameId,
    name: props.name,
    featureClass: props.featureClass,
    featureCode: props.featureCode,
    featureClassName: features.classNames.get(props.featureClass) ?? props.featureClass,
    featureCodeName: features.codeNames.get(fullCode) ?? props.featureCode,
    countryCode: props.countryCode,
    countryName,
    admin1Code: props.admin1Code,
    admin1Name: props.admin1Name,
    admin2Code: props.admin2Code,
    admin2Name: props.admin2Name,
    latitude: props.latitude,
    longitude: props.longitude,
    elevation: props.elevation,
    population: props.population,
    timezone: props.timezone,
    dataSource: props.dataSource,
    verificationStatus: props.verificationStatus,
  };
}

export function toGeoSearchItemDTO(
  place: GeoPlace,
  features: FeatureLookup,
  countryName: string,
  score: number,
  matchedName: string | null,
): GeoPlaceSearchItemDTO {
  return {
    ...toGeoPlaceSummaryDTO(place, features, countryName),
    score,
    matchedName,
  };
}

export function toGeoNearbyDTO(
  place: GeoPlace,
  features: FeatureLookup,
  countryName: string,
  distanceKm: number,
): GeoPlaceNearbyDTO {
  return {
    ...toGeoPlaceSummaryDTO(place, features, countryName),
    distanceKm,
  };
}

export function toGeoPlaceNameDTO(record: GeoPlaceNameRecord): GeoPlaceNameDTO {
  return {
    id: record.id,
    name: record.name,
    normalizedName: record.normalizedName,
    languageCode: record.languageCode,
    isPreferred: record.isPreferred,
    isShort: record.isShort,
    isColloquial: record.isColloquial,
    isHistoric: record.isHistoric,
  };
}

export function toGeoPlaceRelationDTO(
  record: GeoPlaceRelationRecord,
  relativePlace: GeoPlace,
  features: FeatureLookup,
  countryName: string,
  direction: 'parent' | 'child' | 'related',
): GeoPlaceRelationDTO {
  return {
    id: record.id,
    relationType: record.relationType,
    direction,
    place: toGeoPlaceSummaryDTO(relativePlace, features, countryName),
  };
}

export function toGeoAncestorDTO(
  country: Country | null,
  adminPlaces: GeoPlace[],
): GeoAncestorDTO[] {
  const ancestors: GeoAncestorDTO[] = [];
  if (country) {
    const props = country.toProps();
    ancestors.push({ id: props.id, type: 'country', name: props.name, code: props.code });
  }
  for (const place of adminPlaces) {
    const props = place.toProps();
    ancestors.push({
      id: props.id,
      type: 'place',
      name: props.name,
      featureClass: props.featureClass,
      featureCode: props.featureCode,
      admin1Code: props.admin1Code,
      admin2Code: props.admin2Code,
    });
  }
  return ancestors;
}

export function toGeoPlaceDetailDTO(
  place: GeoPlace,
  features: FeatureLookup,
  countryName: string,
  names: GeoPlaceNameRecord[],
  totalAlternateNames: number,
  relations: GeoPlaceRelationDTO[],
  ancestors: GeoAncestorDTO[],
): GeoPlaceDetailDTO {
  const props = place.toProps();
  const fullCode = `${props.featureClass}.${props.featureCode}`;
  return {
    ...toGeoPlaceSummaryDTO(place, features, countryName),
    asciiName: props.asciiName,
    admin3Code: props.admin3Code,
    admin4Code: props.admin4Code,
    featureDescription: features.codeDescriptions.get(fullCode) ?? '',
    sourceFile: props.sourceFile,
    modificationDate: props.modificationDate,
    importJobId: props.importJobId,
    createdBy: props.createdBy,
    names: names.map(toGeoPlaceNameDTO),
    totalAlternateNames,
    relations,
    ancestors,
  };
}

export function toCountryDTO(country: Country): CountryDTO {
  const props = country.toProps();
  return {
    id: props.id,
    code: props.code,
    iso3: props.iso3,
    isoNumeric: props.isoNumeric,
    name: props.name,
    capital: props.capital,
    continent: props.continent,
    currencyCode: props.currencyCode,
    currencyName: props.currencyName,
    phoneCode: props.phoneCode,
    population: props.population,
    areaSqKm: props.areaSqKm,
    languages: props.languages,
    languageNames: props.languageNames,
    neighbours: props.neighbours,
    timezones: props.timezones,
    geonameId: props.geonameId,
  };
}

export function toGeoFeatureClassDTO(record: GeoFeatureClassRecord): GeoFeatureClassDTO {
  return { ...record };
}

export function toGeoFeatureCodeDTO(record: GeoFeatureCodeRecord): GeoFeatureCodeDTO {
  return { ...record };
}
