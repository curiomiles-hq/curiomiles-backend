import type { DestinationCategory } from '../entities/destination-category.entity.js';

export interface DestinationCategoryRepository {
  list(includeInactive: boolean): Promise<DestinationCategory[]>;
  findById(id: string): Promise<DestinationCategory | null>;
  findByName(nameKey: string): Promise<DestinationCategory | null>;
  save(category: DestinationCategory): Promise<DestinationCategory>;
}
