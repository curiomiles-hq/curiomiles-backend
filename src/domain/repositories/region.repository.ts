import type { Region, RegionType } from '../models/reference-data.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListRegionsOptions extends PageRequest {
  type?: RegionType;
  search?: string;
}

/**
 * Read access to the geographic reference collections plus app-owned custom
 * regions. Reference documents are never mutated.
 */
export interface RegionRepository {
  list(options: ListRegionsOptions): Promise<PageResult<Region>>;
  findById(id: string): Promise<Region | null>;
  exists(id: string): Promise<boolean>;
  create(region: Region): Promise<void>;
}
