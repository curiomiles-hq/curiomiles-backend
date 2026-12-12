import type { DataSource, RegionType } from '../../domain/models/reference-data.js';
import type { PageMeta } from '../utils/pagination.js';

export interface RegionDTO {
  id: string;
  name: string;
  type: RegionType;
  parent: string | null;
  lat: number | null;
  lng: number | null;
  countryCount: number;
  source: DataSource;
}

export interface CountryDTO {
  id: string;
  name: string;
  lat: number;
  lng: number;
  region: string;
  subregion: string | null;
  currencies: string[];
  source: 'reference';
}

export interface CurrencyDTO {
  id: string;
  name: string;
  native: string;
  symbol: string;
  symbolNative: string;
  numeric: string | null;
  decimals: number;
  source: DataSource;
}

export interface CityDTO {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country: string;
  region: string;
  subregion: string | null;
  admin1: string | null;
  admin2: string | null;
  source: DataSource;
}

export interface NearbyCityDTO extends CityDTO {
  distanceKm: number;
}

export interface CityDetailDTO extends Omit<CityDTO, 'country' | 'region'> {
  country: CountryDTO;
  region: RegionDTO;
  currencies: CurrencyDTO[];
}

export interface NearbyCitiesResponse {
  data: NearbyCityDTO[];
  meta: {
    lat: number;
    lng: number;
    radiusKm: number;
    limit: number;
    count: number;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PageMeta;
}
