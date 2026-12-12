import type {
  AssignedUser,
  FreshLeadStatus,
  LeadActivity,
  LeadAgeInfo,
  LeadBooking,
  LeadInfo,
  LeadNote,
  LeadSource,
  LeadUtmSource,
  SalesProfile,
} from '../../domain/entities/fresh-lead.entity.js';
import type { OpportunityStage } from '../../domain/entities/opportunity.entity.js';

export interface FreshLeadDTO {
  id: string;
  leadInfo: LeadInfo;
  leadSource: LeadSource;
  leadUtmSource: LeadUtmSource;
  status: FreshLeadStatus;
  isHot: boolean;
  assignedTo: AssignedUser | null;
  salesProfile: SalesProfile;
  activities: LeadActivity[];
  notes: LeadNote[];
  bookings: LeadBooking[];
  age: LeadAgeInfo;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityDTO {
  id: string;
  leadId: string | null;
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

export interface CrmAssigneeDTO {
  id: string;
  name: string;
  email: string;
}
