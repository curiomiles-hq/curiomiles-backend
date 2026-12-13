import type { TripBatch } from '../entities/trip-departure.entity.js';

export interface TripBatchRepository {
  save(batch: TripBatch): Promise<void>;
  update(batch: TripBatch): Promise<void>;
  findById(id: string): Promise<TripBatch | null>;
  listByTripId(tripId: string): Promise<TripBatch[]>;
  deleteById(id: string): Promise<void>;
  datesExist(
    tripId: string,
    startDate: string,
    endDate: string,
    excludeId?: string,
  ): Promise<boolean>;
}
