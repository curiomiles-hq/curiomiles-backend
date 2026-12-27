import { DomainError } from '../errors/domain.error.js';
import { normalizeGeoText, tokenizeGeoText } from '../services/geo-text.js';

export type GeoDataSource = 'geonames' | 'internal';
export type GeoVerificationStatus = 'unverified' | 'verified' | 'rejected';

export interface GeoPlaceProps {
  id: string;
  geonameId: number | null;
  name: string;
  asciiName: string;
  normalizedName: string;
  normalizedAsciiName: string;
  nameTokens: string[];
  featureClass: string;
  featureCode: string;
  countryCode: string;
  admin1Code: string;
  admin2Code: string;
  admin3Code: string;
  admin4Code: string;
  admin1Name: string;
  admin2Name: string;
  latitude: number;
  longitude: number;
  elevation: number | null;
  population: number;
  timezone: string;
  modificationDate: string | null;
  dataSource: GeoDataSource;
  verificationStatus: GeoVerificationStatus;
  sourceFile: string;
  importJobId: string | null;
  createdBy: string | null;
}

export interface InternalGeoPlaceInput {
  name: string;
  countryCode: string;
  admin1Code?: string;
  admin1Name?: string;
  admin2Code?: string;
  admin2Name?: string;
  admin3Code?: string;
  admin4Code?: string;
  latitude: number;
  longitude: number;
  elevation?: number | null;
  population?: number;
  timezone?: string;
  featureClass?: string;
  featureCode?: string;
  createdBy?: string | null;
}

function validateCoordinates(latitude: number, longitude: number): void {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new DomainError('Latitude must be between -90 and 90.', 'GEO_LATITUDE_INVALID');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new DomainError('Longitude must be between -180 and 180.', 'GEO_LONGITUDE_INVALID');
  }
}

function normalizeInternalInput(input: InternalGeoPlaceInput): InternalGeoPlaceInput {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 1 || name.length > 160) {
    throw new DomainError(
      'Place name must be between 1 and 160 characters.',
      'GEO_PLACE_NAME_INVALID',
    );
  }
  const countryCode =
    typeof input.countryCode === 'string' ? input.countryCode.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    throw new DomainError('Choose a valid country code.', 'GEO_COUNTRY_INVALID');
  }
  validateCoordinates(input.latitude, input.longitude);
  const featureClass =
    typeof input.featureClass === 'string' && input.featureClass.trim().length === 1
      ? input.featureClass.trim().toUpperCase()
      : 'P';
  const featureCode =
    typeof input.featureCode === 'string' && input.featureCode.trim().length > 0
      ? input.featureCode.trim().toUpperCase()
      : 'PPL';
  return {
    ...input,
    name,
    countryCode,
    featureClass,
    featureCode,
    admin1Code: input.admin1Code?.trim() ?? '',
    admin1Name: input.admin1Name?.trim() ?? '',
    admin2Code: input.admin2Code?.trim() ?? '',
    admin2Name: input.admin2Name?.trim() ?? '',
    admin3Code: input.admin3Code?.trim() ?? '',
    admin4Code: input.admin4Code?.trim() ?? '',
    timezone: input.timezone?.trim() ?? '',
    population: Math.max(0, Math.trunc(input.population ?? 0)),
    elevation: input.elevation === undefined ? null : input.elevation,
  };
}

export class GeoPlace {
  private constructor(private readonly props: GeoPlaceProps) {}

  static restore(props: GeoPlaceProps): GeoPlace {
    return new GeoPlace({ ...props, nameTokens: [...props.nameTokens] });
  }

  static createInternal(input: InternalGeoPlaceInput): GeoPlace {
    const normalized = normalizeInternalInput(input);
    const asciiName = normalized.name;
    const normalizedName = normalizeGeoText(normalized.name);
    return new GeoPlace({
      id: '',
      geonameId: null,
      name: normalized.name,
      asciiName,
      normalizedName,
      normalizedAsciiName: normalizedName,
      nameTokens: tokenizeGeoText(normalized.name),
      featureClass: normalized.featureClass ?? 'P',
      featureCode: normalized.featureCode ?? 'PPL',
      countryCode: normalized.countryCode ?? '',
      admin1Code: normalized.admin1Code ?? '',
      admin2Code: normalized.admin2Code ?? '',
      admin3Code: normalized.admin3Code ?? '',
      admin4Code: normalized.admin4Code ?? '',
      admin1Name: normalized.admin1Name ?? '',
      admin2Name: normalized.admin2Name ?? '',
      latitude: normalized.latitude,
      longitude: normalized.longitude,
      elevation: normalized.elevation ?? null,
      population: normalized.population ?? 0,
      timezone: normalized.timezone ?? '',
      modificationDate: null,
      dataSource: 'internal',
      verificationStatus: 'verified',
      sourceFile: 'internal',
      importJobId: null,
      createdBy: normalized.createdBy ?? null,
    });
  }

  static updateInternal(existing: GeoPlaceProps, input: InternalGeoPlaceInput): GeoPlace {
    const normalized = normalizeInternalInput(input);
    const normalizedName = normalizeGeoText(normalized.name);
    return new GeoPlace({
      ...existing,
      name: normalized.name,
      asciiName: normalized.name,
      normalizedName,
      normalizedAsciiName: normalizedName,
      nameTokens: tokenizeGeoText(normalized.name),
      featureClass: normalized.featureClass ?? existing.featureClass,
      featureCode: normalized.featureCode ?? existing.featureCode,
      countryCode: normalized.countryCode ?? existing.countryCode,
      admin1Code: normalized.admin1Code ?? '',
      admin2Code: normalized.admin2Code ?? '',
      admin3Code: normalized.admin3Code ?? '',
      admin4Code: normalized.admin4Code ?? '',
      admin1Name: normalized.admin1Name ?? '',
      admin2Name: normalized.admin2Name ?? '',
      latitude: normalized.latitude,
      longitude: normalized.longitude,
      elevation: normalized.elevation ?? null,
      population: normalized.population ?? 0,
      timezone: normalized.timezone ?? '',
    });
  }

  get id(): string {
    return this.props.id;
  }

  get geonameId(): number | null {
    return this.props.geonameId;
  }

  get name(): string {
    return this.props.name;
  }

  get coords(): { latitude: number; longitude: number } {
    return { latitude: this.props.latitude, longitude: this.props.longitude };
  }

  toProps(): GeoPlaceProps {
    return { ...this.props, nameTokens: [...this.props.nameTokens] };
  }
}
