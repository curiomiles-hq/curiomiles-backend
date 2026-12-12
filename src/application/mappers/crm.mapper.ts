import type { FreshLead } from '../../domain/entities/fresh-lead.entity.js';
import type { Opportunity } from '../../domain/entities/opportunity.entity.js';
import type { FreshLeadDTO, OpportunityDTO } from '../dtos/crm.dto.js';

export function toFreshLeadDTO(lead: FreshLead): FreshLeadDTO {
  return {
    id: lead.id,
    leadInfo: { ...lead.leadInfo },
    leadSource: { ...lead.leadSource },
    leadUtmSource: { ...lead.leadUtmSource },
    status: lead.status,
    createdAt: lead.createdAt.toISOString(),
    updatedAt: lead.updatedAt.toISOString(),
  };
}

export function toOpportunityDTO(opportunity: Opportunity): OpportunityDTO {
  return {
    id: opportunity.id,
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
