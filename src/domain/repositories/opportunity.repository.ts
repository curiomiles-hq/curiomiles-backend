import type { Opportunity } from '../entities/opportunity.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface OpportunityRepository {
  save(opportunity: Opportunity): Promise<void>;
  list(options: PageRequest): Promise<PageResult<Opportunity>>;
}
