import type { FreshLead } from '../entities/fresh-lead.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface FreshLeadRepository {
  save(lead: FreshLead): Promise<void>;
  update(lead: FreshLead): Promise<void>;
  findById(id: string): Promise<FreshLead | null>;
  list(options: PageRequest): Promise<PageResult<FreshLead>>;
}
