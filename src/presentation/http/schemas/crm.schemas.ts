import { z } from 'zod';

import {
  BOOKING_ADD_ON_SERVICES,
  BOOKING_DEDUCTIBLE_SERVICES,
  FRESH_LEAD_STATUSES,
  LEAD_ACTIVITY_CHANNELS,
  LEAD_BOOKING_KINDS,
} from '../../../domain/entities/fresh-lead.entity.js';
import { OPPORTUNITY_STAGES } from '../../../domain/entities/opportunity.entity.js';

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const optionalText = (maxLength: number) =>
  z.preprocess(
    (value) => (value === null || value === undefined ? '' : value),
    z.string().trim().max(maxLength),
  );

const optionalEmail = z
  .preprocess(
    (value) => (value === null || value === undefined ? '' : value),
    z.string().trim().max(254),
  )
  .refine(
    (value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    'Enter a valid email address.',
  );

export const createFreshLeadSchema = z.object({
  leadData: z.object({
    leadInfo: z.object({
      name: z.string().trim().min(1).max(150),
      phoneNumber: optionalText(40),
      destination: optionalText(200),
      email: optionalEmail,
      autoLeadCreationTime: z.string().trim().max(50).optional(),
    }),
    leadSource: z
      .object({
        leadSourceUrl: optionalText(2_000),
        leadSourcePosition: optionalText(200),
      })
      .optional(),
    leadUtmSource: z
      .object({
        utmSource: optionalText(255),
        utmMedium: optionalText(255),
        utmCampaign: optionalText(255),
        utmTerm: optionalText(255),
        utmId: optionalText(255),
        ad: optionalText(255),
        adId: optionalText(255),
        adName: optionalText(255),
        campaignId: optionalText(255),
        campaignName: optionalText(255),
        campaignType: optionalText(255),
      })
      .optional(),
  }),
});

const optionalDateTime = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? undefined : value),
  z.coerce.date().optional(),
);

const optionalBoolean = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return value;
}, z.boolean().optional());

export const listFreshLeadsQuerySchema = z
  .object({
    ...paginationShape,
    q: z.string().trim().max(200).optional(),
    from: optionalDateTime,
    to: optionalDateTime,
    status: z.enum(FRESH_LEAD_STATUSES).optional(),
    isHot: optionalBoolean,
    assignedTo: z.string().trim().min(1).max(100).optional(),
    utmSource: z.string().trim().max(255).optional(),
    utmMedium: z.string().trim().max(255).optional(),
    utmCampaign: z.string().trim().max(255).optional(),
    utmTerm: z.string().trim().max(255).optional(),
    utmId: z.string().trim().max(255).optional(),
    ad: z.string().trim().max(255).optional(),
    adId: z.string().trim().max(255).optional(),
    adName: z.string().trim().max(255).optional(),
    campaignId: z.string().trim().max(255).optional(),
    campaignName: z.string().trim().max(255).optional(),
    campaignType: z.string().trim().max(255).optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'The "to" date must be on or after the "from" date.',
    path: ['to'],
  });

const updateEmail = z
  .string()
  .trim()
  .max(254)
  .refine(
    (value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    'Enter a valid email address.',
  )
  .optional();

export const updateFreshLeadSchema = z
  .object({
    leadInfo: z
      .object({
        name: z.string().trim().min(1).max(150).optional(),
        phoneNumber: z.string().trim().max(40).optional(),
        destination: z.string().trim().max(200).optional(),
        email: updateEmail,
      })
      .optional(),
    leadSource: z
      .object({
        leadSourceUrl: z.string().trim().max(2_000).optional(),
        leadSourcePosition: z.string().trim().max(200).optional(),
      })
      .optional(),
    leadUtmSource: z
      .object({
        utmSource: z.string().trim().max(255).optional(),
        utmMedium: z.string().trim().max(255).optional(),
        utmCampaign: z.string().trim().max(255).optional(),
        utmTerm: z.string().trim().max(255).optional(),
        utmId: z.string().trim().max(255).optional(),
        ad: z.string().trim().max(255).optional(),
        adId: z.string().trim().max(255).optional(),
        adName: z.string().trim().max(255).optional(),
        campaignId: z.string().trim().max(255).optional(),
        campaignName: z.string().trim().max(255).optional(),
        campaignType: z.string().trim().max(255).optional(),
      })
      .optional(),
    status: z.enum(FRESH_LEAD_STATUSES).optional(),
    isHot: z.boolean().optional(),
    assignedToId: z.string().trim().min(1).max(100).nullable().optional(),
    salesProfile: z
      .object({
        budget: z.number().min(0).max(1_000_000_000).nullable().optional(),
        travelDate: z.string().trim().max(30).nullable().optional(),
        travellers: z.number().int().min(1).max(100).nullable().optional(),
        requirements: z.string().trim().max(5_000).optional(),
      })
      .optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided',
    path: ['body'],
  });

export const addLeadActivitySchema = z.object({
  channel: z.enum(LEAD_ACTIVITY_CHANNELS),
  summary: z.string().trim().min(1).max(3_000),
  occurredAt: z.string().trim().max(50).optional(),
});

export const addLeadNoteSchema = z.object({
  text: z.string().trim().min(1).max(5_000),
});

const bookingPrimaryTravellerSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().max(254).default(''),
  mobileCountryCode: z.string().trim().max(10).default(''),
  mobileNumber: z.string().trim().max(40).default(''),
  whatsappNumber: z.string().trim().max(40).default(''),
});

const bookingPricingSchema = z.object({
  lineId: z.string().trim().max(100).nullable().optional(),
  label: z.string().trim().min(1).max(150),
  costToUs: z.number().min(0).max(1_000_000_000).nullable().optional(),
  baseCost: z.number().min(0).max(1_000_000_000).nullable().optional(),
  slashedCost: z.number().min(0).max(1_000_000_000).nullable().optional(),
  cost: z.number().min(0).max(1_000_000_000).nullable().optional(),
});

const bookingAddOnSchema = z.object({
  id: z.string().trim().min(1).max(100),
  service: z.enum(BOOKING_ADD_ON_SERVICES),
  travellers: z.number().int().min(1).max(1_000),
  costToUsPerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  sellingAmountPerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  discountPerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  notes: z.string().trim().max(1_000).default(''),
});

const bookingDeductibleSchema = z.object({
  id: z.string().trim().min(1).max(100),
  service: z.enum(BOOKING_DEDUCTIBLE_SERVICES),
  travellers: z.number().int().min(1).max(1_000),
  sellingPricePerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  costToUsPerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  notes: z.string().trim().max(1_000).default(''),
});

export const addLeadBookingSchema = z.object({
  kind: z.enum(LEAD_BOOKING_KINDS),
  tripId: z.string().trim().min(1).max(100).nullable().optional(),
  title: z.string().trim().min(2).max(150),
  destination: optionalText(200),
  travellers: z.number().int().min(1).max(100).nullable().optional(),
  startDate: z.string().trim().max(30).nullable().optional(),
  endDate: z.string().trim().max(30).nullable().optional(),
  serviceType: optionalText(100),
  serviceDate: z.string().trim().max(30).nullable().optional(),
  amount: z.number().min(0).max(1_000_000_000).nullable().optional(),
  notes: optionalText(5_000),
  primaryTraveller: bookingPrimaryTravellerSchema.nullable().optional(),
  pricing: bookingPricingSchema.nullable().optional(),
  discountPerPerson: z.number().min(0).max(1_000_000_000).nullable().optional(),
  addOns: z.array(bookingAddOnSchema).max(20).optional(),
  deductibles: z.array(bookingDeductibleSchema).max(20).optional(),
});

export const createOpportunitySchema = z.object({
  leadId: z.string().trim().min(1).max(100).nullable().optional(),
  name: z.string().trim().min(2).max(150),
  contactName: optionalText(150),
  email: optionalEmail,
  phoneNumber: optionalText(40),
  destination: optionalText(200),
  estimatedValue: z.number().min(0).max(1_000_000_000).nullable().optional(),
  stage: z.enum(OPPORTUNITY_STAGES).optional(),
  notes: optionalText(5_000),
});

export const listOpportunitiesQuerySchema = z.object(paginationShape);
