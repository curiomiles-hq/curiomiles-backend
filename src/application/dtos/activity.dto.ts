import type { SupplyOptionRefDTO } from './supply-option.dto.js';

export interface ActivityDTO {
  id: string;
  name: string;
  destination: string;
  category: SupplyOptionRefDTO;
  startLocation: string;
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
