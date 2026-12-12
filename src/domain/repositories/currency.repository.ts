import type { Currency } from '../models/reference-data.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListCurrenciesOptions extends PageRequest {
  search?: string;
}

/**
 * Currencies are read from the reference collection plus the app-owned
 * custom_currencies collection. New currencies are written only to the latter.
 */
export interface CurrencyRepository {
  list(options: ListCurrenciesOptions): Promise<PageResult<Currency>>;
  findById(id: string): Promise<Currency | null>;
  findByIds(ids: string[]): Promise<Currency[]>;
  exists(id: string): Promise<boolean>;
  create(currency: Currency): Promise<void>;
}
