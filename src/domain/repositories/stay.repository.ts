import type { Stay, StayStatus } from '../entities/stay.entity.js';

export interface StayListQuery {
  page: number;
  limit: number;
  q?: string;
  destination?: string;
  location?: string;
  typeId?: string;
  hotelCategoryId?: string;
  starRating?: number;
  status?: StayStatus;
  roomOptionIds?: string[];
  amenityIds?: string[];
}

export interface StayFacets {
  destinations: string[];
  locations: string[];
}

export interface StayListPage {
  items: Stay[];
  total: number;
  facets: StayFacets;
}

export interface StayRepository {
  list(query: StayListQuery): Promise<StayListPage>;
  findById(id: string): Promise<Stay | null>;
  save(stay: Stay): Promise<Stay>;
}
