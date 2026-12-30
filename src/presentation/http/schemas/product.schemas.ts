import { z } from 'zod';
import {
  PRODUCT_ITINERARY_DAY_KINDS,
  PRODUCT_ITINERARY_START_END_TYPES,
  PRODUCT_MEAL_TYPES,
  PRODUCT_TRANSFER_MODES,
} from '../../../domain/entities/product-itinerary.entity.js';
import {
  PRODUCT_DEPARTURE_MODES,
  PRODUCT_LIFECYCLES,
  PRODUCT_OPERATED_BY,
  PRODUCT_PACKAGE_TIERS,
  PRODUCT_TYPES,
  PRODUCT_VISIBILITIES,
} from '../../../domain/entities/product.entity.js';
import { PRODUCT_MEDIA_COVER_TYPES } from '../../../domain/entities/product-media.entity.js';

function emptyStringToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

function optionalQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema.optional());
}

function defaultedQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const httpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => isHttpUrl(value), 'Must be a valid http(s) URL');

const idSchema = z.string().trim().min(1).max(100);

const requiredInteger = (min: number, max: number) =>
  z.preprocess(emptyStringToUndefined, z.coerce.number().int().min(min).max(max));

const productSpecialNoteBodySchema = z.object({
  heading: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(1000),
});

const productInclusionContentBodySchema = z.object({
  items: z.array(z.string().trim().min(1).max(300)).max(50).optional().default([]),
  specialNotes: z.array(productSpecialNoteBodySchema).max(20).optional().default([]),
});

const productInclusionSectionBodySchema = z.object({
  sameForAll: z.boolean().optional().default(false),
  tiers: z
    .object({
      budget: productInclusionContentBodySchema.optional(),
      standard: productInclusionContentBodySchema.optional(),
      premium: productInclusionContentBodySchema.optional(),
    })
    .optional(),
});

const productFaqItemBodySchema = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(2000),
});

const productFaqSectionBodySchema = z.object({
  sameForAll: z.boolean().optional().default(false),
  tiers: z
    .object({
      budget: z.array(productFaqItemBodySchema).max(50).optional(),
      standard: z.array(productFaqItemBodySchema).max(50).optional(),
      premium: z.array(productFaqItemBodySchema).max(50).optional(),
    })
    .optional(),
});

export const productInclusionExclusionFaqBodySchema = z.object({
  inclusions: productInclusionSectionBodySchema.optional().default({ sameForAll: false }),
  exclusions: productInclusionSectionBodySchema.optional().default({ sameForAll: false }),
  faqs: productFaqSectionBodySchema.optional().default({ sameForAll: false }),
});

export const updateProductInclusionExclusionFaqBodySchema = productInclusionExclusionFaqBodySchema;

const productMediaCoverBodySchema = z.object({
  type: z.enum(PRODUCT_MEDIA_COVER_TYPES),
  mediaIds: z.array(idSchema).min(1).max(10),
});

const productMediaViewportBodySchema = z.object({
  items: z.array(idSchema).max(30).optional().default([]),
  cover: productMediaCoverBodySchema.nullable().optional().default(null),
});

export const productMediaBodySchema = z.object({
  desktop: productMediaViewportBodySchema,
  mobile: productMediaViewportBodySchema,
});

export const updateProductMediaBodySchema = productMediaBodySchema;

export const productItineraryTransferItemBodySchema = z.object({
  type: z.literal('transfer'),
  startDestinationId: idSchema,
  startName: z.string().trim().min(1).max(160),
  endDestinationId: idSchema,
  endName: z.string().trim().min(1).max(160),
  mode: z.enum(PRODUCT_TRANSFER_MODES),
});

export const productItineraryItemBodySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('stay'), stayId: idSchema }),
  productItineraryTransferItemBodySchema,
  z.object({
    type: z.literal('activity'),
    activityId: idSchema,
    leisure: z.boolean().optional().default(false),
  }),
  z.object({ type: z.literal('note'), note: z.string().trim().min(1).max(500) }),
  z.object({
    type: z.literal('meals'),
    meals: z.array(z.enum(PRODUCT_MEAL_TYPES)).max(3).optional().default([]),
  }),
]);

export const productItineraryTierBodySchema = z.object({
  items: z.array(productItineraryItemBodySchema).max(50).optional().default([]),
});

export const productItineraryDayBodySchema = z.object({
  kind: z.enum(PRODUCT_ITINERARY_DAY_KINDS),
  dayNumber: z.number().int().min(1).max(60).nullable().optional(),
  title: z.string().trim().min(1).max(160),
  overnightDestinationId: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(100).nullable().optional().default(null),
  ),
  description: z.string().trim().max(2000).optional().default(''),
  tiers: z
    .object({
      budget: productItineraryTierBodySchema.optional(),
      standard: productItineraryTierBodySchema.optional(),
      premium: productItineraryTierBodySchema.optional(),
    })
    .optional(),
});

export const productItineraryBodySchema = z.object({
  startEndType: z.enum(PRODUCT_ITINERARY_START_END_TYPES),
  days: z.array(productItineraryDayBodySchema).max(60),
});

export const updateProductItineraryBodySchema = productItineraryBodySchema;

export const productPackageBodySchema = z.object({
  tier: z.enum(PRODUCT_PACKAGE_TIERS),
  displayName: z.string().trim().max(60).optional(),
});

export const updateProductPackagesBodySchema = z.object({
  packages: z.array(productPackageBodySchema).max(3),
});

const productBodyBaseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(160).optional().default(''),
  operatedBy: z.enum(PRODUCT_OPERATED_BY),
  dmcName: z.string().trim().max(120).optional().default(''),
  productLink: z.preprocess(emptyStringToUndefined, httpUrlSchema.optional().default('')),
  visibility: z.enum(PRODUCT_VISIBILITIES),
  productCode: z.string().trim().min(1).max(60),
  productType: z.enum(PRODUCT_TYPES),
  destinationIds: z.array(idSchema).min(1).max(100),
  primaryDestinationId: z.string().trim().max(100),
  startPoint: z.string().trim().max(160).optional().default(''),
  endPoint: z.string().trim().max(160).optional().default(''),
  minAge: requiredInteger(0, 120),
  maxAge: requiredInteger(0, 120),
  minGroupSize: requiredInteger(1, 1000),
  maxGroupSize: requiredInteger(1, 1000),
  womenOnly: z.boolean().optional().default(false),
  eventActivityId: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().max(100).nullable().optional(),
  ),
  audienceIds: z.array(idSchema).max(50).optional().default([]),
  themeIds: z.array(idSchema).max(50).optional().default([]),
  metaTitle: z.string().trim().max(160).optional().default(''),
  metaDescription: z.string().trim().max(320).optional().default(''),
  vibeTitle: z.string().trim().min(1).max(160).optional(),
  packages: z.array(productPackageBodySchema).max(3).optional(),
  itinerary: productItineraryBodySchema.optional(),
  inclusionExclusionFaq: productInclusionExclusionFaqBodySchema.optional(),
  media: productMediaBodySchema.optional(),
  activityRatings: z
    .array(
      z.object({
        categoryId: idSchema,
        stars: z.coerce.number().int().min(1).max(5),
      }),
    )
    .max(50)
    .optional()
    .default([]),
});

export const createProductBodySchema = productBodyBaseSchema;
export const updateProductBodySchema = productBodyBaseSchema;

export const productIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const productOptionBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const listProductsQuerySchema = z.object({
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(50).default(12)),
  q: optionalQueryValue(z.string().trim().max(160)),
  lifecycle: optionalQueryValue(z.enum(PRODUCT_LIFECYCLES)),
  visibility: optionalQueryValue(z.enum(PRODUCT_VISIBILITIES)),
  operatedBy: optionalQueryValue(z.enum(PRODUCT_OPERATED_BY)),
  productType: optionalQueryValue(z.enum(PRODUCT_TYPES)),
  departureMode: optionalQueryValue(z.enum(PRODUCT_DEPARTURE_MODES)),
  destinationId: optionalQueryValue(idSchema),
  audienceId: optionalQueryValue(idSchema),
  themeId: optionalQueryValue(idSchema),
});
