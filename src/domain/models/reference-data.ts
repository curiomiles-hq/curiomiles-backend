export type RegionType = 'continent' | 'subregion';
export type DataSource = 'reference' | 'custom';

export interface Region {
  id: string;
  name: string;
  type: RegionType;
  parent: string | null;
  lat: number | null;
  lng: number | null;
  countryCount: number;
  source: DataSource;
}

export interface Country {
  id: string;
  name: string;
  lat: number;
  lng: number;
  region: string;
  subregion: string | null;
  currencies: string[];
}

export interface Currency {
  id: string;
  name: string;
  native: string;
  symbol: string;
  symbolNative: string;
  numeric: string | null;
  decimals: number;
  source: DataSource;
}

export interface City {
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

export interface CityWithDistance extends City {
  distanceKm: number;
}
