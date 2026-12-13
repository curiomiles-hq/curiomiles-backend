import type { TripCostingLine } from '../../domain/entities/trip-departure.entity.js';

export interface TripCostingDTO {
  tripId: string;
  lines: TripCostingLine[];
  updatedAt: string | null;
}

export interface TripBatchDTO {
  id: string;
  tripId: string;
  startDate: string;
  endDate: string;
  lines: TripCostingLine[];
  createdAt: string;
  updatedAt: string;
}
