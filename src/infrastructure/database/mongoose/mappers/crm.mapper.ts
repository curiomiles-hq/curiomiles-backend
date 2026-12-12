import { FreshLead } from '../../../../domain/entities/fresh-lead.entity.js';
import { Opportunity } from '../../../../domain/entities/opportunity.entity.js';
import type { FreshLeadDocument, OpportunityDocument } from '../models/crm.models.js';

export function toDomainFreshLead(document: FreshLeadDocument): FreshLead {
  return FreshLead.rehydrate({
    id: document._id,
    leadInfo: {
      name: document.leadInfo.name,
      phoneNumber: document.leadInfo.phoneNumber,
      destination: document.leadInfo.destination,
      email: document.leadInfo.email,
      autoLeadCreationTime: document.leadInfo.autoLeadCreationTime,
    },
    leadSource: {
      leadSourceUrl: document.leadSource.leadSourceUrl,
      leadSourcePosition: document.leadSource.leadSourcePosition,
    },
    leadUtmSource: {
      utmSource: document.leadUtmSource.utmSource,
      utmMedium: document.leadUtmSource.utmMedium,
      utmCampaign: document.leadUtmSource.utmCampaign,
      utmTerm: document.leadUtmSource.utmTerm,
      utmId: document.leadUtmSource.utmId,
      ad: document.leadUtmSource.ad,
      adId: document.leadUtmSource.adId,
      adName: document.leadUtmSource.adName,
      campaignId: document.leadUtmSource.campaignId,
      campaignName: document.leadUtmSource.campaignName,
      campaignType: document.leadUtmSource.campaignType,
    },
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceFreshLead(lead: FreshLead): FreshLeadDocument {
  return {
    _id: lead.id,
    leadInfo: { ...lead.leadInfo },
    leadSource: { ...lead.leadSource },
    leadUtmSource: { ...lead.leadUtmSource },
    status: lead.status,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}

export function toDomainOpportunity(document: OpportunityDocument): Opportunity {
  return Opportunity.rehydrate({
    id: document._id,
    name: document.name,
    contactName: document.contactName,
    email: document.email,
    phoneNumber: document.phoneNumber,
    destination: document.destination,
    estimatedValue: document.estimatedValue,
    stage: document.stage,
    notes: document.notes,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceOpportunity(opportunity: Opportunity): OpportunityDocument {
  return {
    _id: opportunity.id,
    name: opportunity.name,
    contactName: opportunity.contactName,
    email: opportunity.email,
    phoneNumber: opportunity.phoneNumber,
    destination: opportunity.destination,
    estimatedValue: opportunity.estimatedValue,
    stage: opportunity.stage,
    notes: opportunity.notes,
    createdAt: opportunity.createdAt,
    updatedAt: opportunity.updatedAt,
  };
}
