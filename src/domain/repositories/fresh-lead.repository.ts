import type { FreshLead, FreshLeadStatus, LeadUtmField } from '../entities/fresh-lead.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export type FreshLeadUtmFilters = Partial<Record<LeadUtmField, string>>;
export type FreshLeadUtmOptions = Record<LeadUtmField, string[]>;

export interface ListFreshLeadsOptions extends PageRequest {
  search?: string;
  createdFrom?: Date;
  createdTo?: Date;
  status?: FreshLeadStatus;
  isHot?: boolean;
  assignedToId?: string | null;
  utm?: FreshLeadUtmFilters;
}

export interface FreshLeadRepository {
  save(lead: FreshLead): Promise<void>;
  update(lead: FreshLead): Promise<void>;
  findById(id: string): Promise<FreshLead | null>;
  list(options: ListFreshLeadsOptions): Promise<PageResult<FreshLead>>;
  listUtmOptions(): Promise<FreshLeadUtmOptions>;
}
