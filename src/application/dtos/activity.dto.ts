import type { SupplyOptionRefDTO } from './supply-option.dto.js';

export interface ActivityDTO {
  id: string;
  name: string;
  destinationId: string | null;
  destination: string;
  category: SupplyOptionRefDTO;
  startLocationId: string | null;
  startLocation: string;
  endLocationId: string | null;
  endLocation: string;
  durationMinutes: number;
  description: string;
  photos: string[];
}

export interface ActivityListFacetsDTO {
  destinations: string[];
}

export interface ActivityListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  facets: ActivityListFacetsDTO;
}
