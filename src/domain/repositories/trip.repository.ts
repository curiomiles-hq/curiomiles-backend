import type { Trip, TripLifecycle, TripVisibility } from '../entities/trip.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListTripsOptions extends PageRequest {
  search?: string;
  lifecycle?: TripLifecycle;
  visibility?: TripVisibility;
}

export interface TripRepository {
  save(trip: Trip): Promise<void>;
  update(trip: Trip): Promise<void>;
  findById(id: string): Promise<Trip | null>;
  list(options: ListTripsOptions): Promise<PageResult<Trip>>;
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  tripCodeExists(tripCode: string, excludeId?: string): Promise<boolean>;
}
