import { z } from 'zod';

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

export const listFreshLeadsQuerySchema = z.object(paginationShape);

export const createOpportunitySchema = z.object({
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
