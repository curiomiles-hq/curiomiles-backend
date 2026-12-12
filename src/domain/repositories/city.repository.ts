import type { City, CityWithDistance } from '../models/reference-data.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListCitiesOptions extends PageRequest {
  country?: string;
  region?: string;
  subregion?: string;
  admin1?: string;
  search?: string;
}

export interface NearbyCitiesOptions {
  lat: number;
  lng: number;
  radiusKm: number;
  limit: number;
}

/**
 * Cities are merged from the reference collection and app-owned custom_cities.
 * Nearby search uses a bounding box followed by a Haversine calculation.
 */
export interface CityRepository {
  list(options: ListCitiesOptions): Promise<PageResult<City>>;
  findById(id: string): Promise<City | null>;
  findNearby(options: NearbyCitiesOptions): Promise<CityWithDistance[]>;
  create(city: City): Promise<void>;
  update(id: string, city: City): Promise<void>;
  delete(id: string): Promise<void>;
}
