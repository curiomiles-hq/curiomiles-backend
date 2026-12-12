import type { FreshLead } from '../../domain/entities/fresh-lead.entity.js';
import type { Opportunity } from '../../domain/entities/opportunity.entity.js';
import type { FreshLeadDTO, OpportunityDTO } from '../dtos/crm.dto.js';

export function toFreshLeadDTO(lead: FreshLead, now = new Date()): FreshLeadDTO {
  return {
    id: lead.id,
    leadInfo: { ...lead.leadInfo },
    leadSource: { ...lead.leadSource },
    leadUtmSource: { ...lead.leadUtmSource },
    status: lead.status,
    isHot: lead.isHot,
    assignedTo: lead.assignedTo ? { ...lead.assignedTo } : null,
    salesProfile: { ...lead.salesProfile },
    activities: lead.activities.map((activity) => ({
      ...activity,
      createdBy: { ...activity.createdBy },
    })),
    notes: lead.notes.map((note) => ({
      ...note,
      createdBy: { ...note.createdBy },
    })),
    bookings: lead.bookings.map((booking) => ({
      ...booking,
      createdBy: { ...booking.createdBy },
    })),
    age: lead.getAgeInfo(now),
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString(),
  };
}

export function toOpportunityDTO(opportunity: Opportunity): OpportunityDTO {
  return {
    id: opportunity.id,
    leadId: opportunity.leadId,
    name: opportunity.name,
    contactName: opportunity.contactName,
    email: opportunity.email,
    phoneNumber: opportunity.phoneNumber,
    destination: opportunity.destination,
    estimatedValue: opportunity.estimatedValue,
    stage: opportunity.stage,
    notes: opportunity.notes,
    createdAt: opportunity.createdAt.toISOString(),
    updatedAt: opportunity.updatedAt.toISOString(),
  };
}
