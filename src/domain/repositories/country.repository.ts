import type { Country } from '../models/reference-data.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListCountriesOptions extends PageRequest {
  region?: string;
  subregion?: string;
  search?: string;
}

/** Read-only access to the populated countries reference collection. */
export interface CountryRepository {
  list(options: ListCountriesOptions): Promise<PageResult<Country>>;
  findById(id: string): Promise<Country | null>;
}
