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
    status: document.status ?? 'fresh',
    isHot: Boolean(document.isHot),
    assignedTo: document.assignedTo
      ? {
          userId: document.assignedTo.userId,
          name: document.assignedTo.name,
          email: document.assignedTo.email,
        }
      : null,
    salesProfile: {
      budget: document.salesProfile?.budget ?? null,
      travelDate: document.salesProfile?.travelDate ?? null,
      travellers: document.salesProfile?.travellers ?? null,
      requirements: document.salesProfile?.requirements ?? '',
    },
    activities: (document.activities ?? []).map((activity) => ({
      id: activity.id,
      channel: activity.channel,
      summary: activity.summary,
      occurredAt: activity.occurredAt,
      createdBy: { ...activity.createdBy },
      createdAt: activity.createdAt,
    })),
    notes: (document.notes ?? []).map((note) => ({
      id: note.id,
      text: note.text,
      createdBy: { ...note.createdBy },
      createdAt: note.createdAt,
    })),
    bookings: (document.bookings ?? []).map((booking) => ({
      id: booking.id,
      kind: booking.kind,
      tripId: booking.tripId ?? null,
      tripTitle: booking.tripTitle ?? null,
      tripCode: booking.tripCode ?? null,
      title: booking.title,
      destination: booking.destination,
      travellers: booking.travellers,
      startDate: booking.startDate,
      endDate: booking.endDate,
      serviceType: booking.serviceType,
      serviceDate: booking.serviceDate,
      amount: booking.amount,
      notes: booking.notes,
      primaryTraveller: booking.primaryTraveller
        ? {
            name: booking.primaryTraveller.name,
            email: booking.primaryTraveller.email,
            mobileCountryCode: booking.primaryTraveller.mobileCountryCode,
            mobileNumber: booking.primaryTraveller.mobileNumber,
            whatsappNumber: booking.primaryTraveller.whatsappNumber,
          }
        : null,
      pricing: booking.pricing
        ? {
            lineId: booking.pricing.lineId,
            label: booking.pricing.label,
            costToUs: booking.pricing.costToUs,
            baseCost: booking.pricing.baseCost,
            slashedCost: booking.pricing.slashedCost,
            cost: booking.pricing.cost,
          }
        : null,
      discountPerPerson: booking.discountPerPerson ?? null,
      addOns: (booking.addOns ?? []).map((addOn) => ({ ...addOn })),
      deductibles: (booking.deductibles ?? []).map((deductible) => ({ ...deductible })),
      createdBy: { ...booking.createdBy },
      createdAt: booking.createdAt,
    })),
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
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}

export function toDomainOpportunity(document: OpportunityDocument): Opportunity {
  return Opportunity.rehydrate({
    id: document._id,
    leadId: document.leadId ?? null,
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
    leadId: opportunity.leadId,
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
