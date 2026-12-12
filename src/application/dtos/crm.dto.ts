import type {
  LeadInfo,
  LeadSource,
  LeadUtmSource,
  FreshLeadStatus,
} from '../../domain/entities/fresh-lead.entity.js';
import type { OpportunityStage } from '../../domain/entities/opportunity.entity.js';

export interface FreshLeadDTO {
  id: string;
  leadInfo: LeadInfo;
  leadSource: LeadSource;
  leadUtmSource: LeadUtmSource;
  status: FreshLeadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityDTO {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phoneNumber: string;
  destination: string;
  estimatedValue: number | null;
  stage: OpportunityStage;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
