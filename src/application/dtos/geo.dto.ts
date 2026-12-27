export interface GeoNamedRefDTO {
  id: string;
  name: string;
}

export interface GeoPlaceSummaryDTO {
  id: string;
  geonameId: number | null;
  name: string;
  featureClass: string;
  featureCode: string;
  featureClassName: string;
  featureCodeName: string;
  countryCode: string;
  countryName: string;
  admin1Code: string;
  admin1Name: string;
  admin2Code: string;
  admin2Name: string;
  latitude: number;
  longitude: number;
  elevation: number | null;
  population: number;
  timezone: string;
  dataSource: string;
  verificationStatus: string;
}

export interface GeoPlaceSearchItemDTO extends GeoPlaceSummaryDTO {
  score: number;
  matchedName: string | null;
}

export interface GeoPlaceNearbyDTO extends GeoPlaceSummaryDTO {
  distanceKm: number;
}

export interface GeoPlaceNameDTO {
  id: string;
  name: string;
  normalizedName: string;
  languageCode: string;
  isPreferred: boolean;
  isShort: boolean;
  isColloquial: boolean;
  isHistoric: boolean;
}

export interface GeoPlaceRelationDTO {
  id: string;
  relationType: string;
  direction: 'parent' | 'child' | 'related';
  place: GeoPlaceSummaryDTO;
}

export interface GeoAncestorDTO {
  id: string;
  type: 'country' | 'place';
  name: string;
  code?: string;
  featureClass?: string;
  featureCode?: string;
  admin1Code?: string;
  admin2Code?: string;
}

export interface GeoPlaceDetailDTO extends GeoPlaceSummaryDTO {
  asciiName: string;
  admin3Code: string;
  admin4Code: string;
  featureDescription: string;
  sourceFile: string;
  modificationDate: string | null;
  importJobId: string | null;
  createdBy: string | null;
  names: GeoPlaceNameDTO[];
  totalAlternateNames: number;
  relations: GeoPlaceRelationDTO[];
  ancestors: GeoAncestorDTO[];
}

export interface GeoPlaceListMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  fuzzy?: boolean;
}

export interface GeoFeatureClassDTO {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface GeoFeatureCodeDTO {
  id: string;
  classCode: string;
  code: string;
  fullCode: string;
  name: string;
  description: string;
}

export interface CountryDTO {
  id: string;
  code: string;
  iso3: string;
  isoNumeric: string;
  name: string;
  capital: string;
  continent: string;
  currencyCode: string;
  currencyName: string;
  phoneCode: string;
  population: number;
  areaSqKm: number;
  languages: string[];
  languageNames: string[];
  neighbours: string[];
  timezones: string[];
  geonameId: number | null;
}
