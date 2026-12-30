import { z } from 'zod';
import {
  PRODUCT_DEPARTURE_MODES,
  PRODUCT_LIFECYCLES,
  PRODUCT_OPERATED_BY,
  PRODUCT_PACKAGE_TIERS,
  PRODUCT_TYPES,
  PRODUCT_VISIBILITIES,
} from '../../../domain/entities/product.entity.js';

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
