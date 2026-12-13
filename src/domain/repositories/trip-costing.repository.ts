import type { TripCosting } from '../entities/trip-departure.entity.js';

export interface TripCostingRepository {
  findByTripId(tripId: string): Promise<TripCosting | null>;
  save(costing: TripCosting): Promise<void>;
  update(costing: TripCosting): Promise<void>;
}
