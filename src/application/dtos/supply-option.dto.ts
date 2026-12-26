import type { SupplyOptionCategory } from '../../domain/entities/supply-option.entity.js';

export interface SupplyOptionRefDTO {
  id: string;
  name: string;
}

export interface SupplyOptionDTO {
  id: string;
  category: SupplyOptionCategory;
  name: string;
}

export interface StayOptionsDTO {
  types: SupplyOptionRefDTO[];
  hotelCategories: SupplyOptionRefDTO[];
  roomOptions: SupplyOptionRefDTO[];
  amenities: SupplyOptionRefDTO[];
}

export interface SupplyOptionsDTO {
  stayTypes: SupplyOptionRefDTO[];
  hotelCategories: SupplyOptionRefDTO[];
  roomOptions: SupplyOptionRefDTO[];
  amenities: SupplyOptionRefDTO[];
  transportKinds: SupplyOptionRefDTO[];
  transportDrivenBy: SupplyOptionRefDTO[];
  activityCategories: SupplyOptionRefDTO[];
}
