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

export interface SalesPerformanceTotalsDTO {
  totalLeads: number;
  assignedLeads: number;
  wonLeads: number;
  conversionRate: number;
  totalBookings: number;
  totalRevenue: number;
}

export interface DestinationPerformanceDTO {
  destination: string;
  bookings: number;
  revenue: number;
}

export interface SalespersonPerformanceDTO {
  userId: string;
  name: string;
  assignedLeads: number;
  wonLeads: number;
  conversionRate: number;
  bookings: number;
  revenue: number;
}

export interface SalesPerformanceDTO {
  totals: SalesPerformanceTotalsDTO;
  destinations: DestinationPerformanceDTO[];
  salespeople: SalespersonPerformanceDTO[];
}
