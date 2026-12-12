import type { Destination, DestinationStatus } from '../entities/destination.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface DestinationFilters {
  countryId?: string;
  regionId?: string;
  subregionId?: string;
  cityId?: string;
  tag?: string;
  status?: DestinationStatus;
  search?: string;
}

/** App-owned destination persistence port. */
export interface DestinationRepository {
  save(destination: Destination): Promise<void>;
  update(destination: Destination): Promise<void>;
  findById(id: string): Promise<Destination | null>;
  findBySlug(slug: string): Promise<Destination | null>;
  list(filters: DestinationFilters, page: PageRequest): Promise<PageResult<Destination>>;
  delete(id: string): Promise<boolean>;
}
