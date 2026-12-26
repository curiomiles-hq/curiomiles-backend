import type { StayOption, StayOptionCategory } from '../entities/stay-option.entity.js';

export interface StayOptionRepository {
  listAll(): Promise<StayOption[]>;
  listByCategory(category: StayOptionCategory): Promise<StayOption[]>;
  findByIds(ids: string[]): Promise<StayOption[]>;
  findByName(category: StayOptionCategory, name: string): Promise<StayOption | null>;
  save(option: StayOption): Promise<StayOption>;
}
