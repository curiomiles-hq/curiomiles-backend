import { z } from 'zod';
import { DESTINATION_STATUSES_FOR_UI, DESTINATION_SOURCE_TYPES } from './destination-constants.js';

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const destinationImageSchema = z.object({
  url: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((value) => /^https?:\/\//i.test(value), {
      message: 'Image URL must start with http:// or https://.',
    }),
  alt: z.string().trim().max(160).optional(),
});

export const destinationBodySchema = z.object({
  name: z.string().trim().min(2).max(160),
  shortDescription: optionalText(300),
  fullDescription: optionalText(5000),
  categoryId: z.string().trim().min(1).max(100),
  subcategoryId: z.string().trim().max(100).optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, 'Use a 2-letter country code.')
    .transform((value) => value.toUpperCase()),
  admin1Code: z.string().trim().max(40).optional(),
  admin1Name: optionalText(120),
  admin2Code: z.string().trim().max(40).optional(),
  admin2Name: optionalText(120),
  cityName: optionalText(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: optionalText(300),
  geoPlaceId: z.string().trim().max(100).nullable().optional(),
  sourceType: z.enum(DESTINATION_SOURCE_TYPES).optional(),
  externalReference: optionalText(300),
  images: z.array(destinationImageSchema).max(20).optional(),
  highlights: z.array(z.string().trim().max(160)).max(30).optional(),
  bestTimeToVisit: optionalText(120),
  notes: optionalText(2000),
  status: z.enum(['draft', 'pending_review']).optional(),
});

export const updateDestinationBodySchema = destinationBodySchema.omit({ status: true });

export const destinationIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const listDestinationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
  categoryId: z.string().trim().optional(),
  subcategoryId: z.string().trim().optional(),
  countryCode: z.string().trim().optional(),
  status: z.enum(DESTINATION_STATUSES_FOR_UI).optional(),
  verificationStatus: z.enum(['unverified', 'pending', 'verified']).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
  createdBy: z.string().trim().optional(),
});

export const destinationCategoryBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  parentId: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(-100000).max(100000).optional(),
});

export const updateDestinationCategoryBodySchema = destinationCategoryBodySchema.partial();

export const destinationCategoryIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const listDestinationCategoriesQuerySchema = z.object({
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
});
