import type { SupplyOption, SupplyOptionCategory } from '../entities/supply-option.entity.js';

export interface SupplyOptionRepository {
  listAll(): Promise<SupplyOption[]>;
  listByCategory(category: SupplyOptionCategory): Promise<SupplyOption[]>;
  findById(id: string): Promise<SupplyOption | null>;
  findByIds(ids: string[]): Promise<SupplyOption[]>;
  findByName(category: SupplyOptionCategory, name: string): Promise<SupplyOption | null>;
  save(option: SupplyOption): Promise<SupplyOption>;
  isInUse(id: string): Promise<boolean>;
  remove(id: string): Promise<void>;
}
