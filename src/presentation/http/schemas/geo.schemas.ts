import { z } from 'zod';

const pageSchema = z.coerce.number().int().min(1).default(1);
const limitSchema = z.coerce.number().int().min(1).max(100).default(20);
const optionalTrimmed = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const geoFiltersQuerySchema = z.object({
  q: optionalTrimmed,
  featureClass: optionalTrimmed,
  featureCode: optionalTrimmed,
  countryCode: optionalTrimmed,
  admin1Code: optionalTrimmed,
  admin2Code: optionalTrimmed,
  dataSource: optionalTrimmed,
  verificationStatus: optionalTrimmed,
  categoryId: optionalTrimmed,
});

export const listGeoPlacesQuerySchema = geoFiltersQuerySchema.extend({
  page: pageSchema,
  limit: limitSchema,
});

export const searchGeoQuerySchema = geoFiltersQuerySchema.extend({
  page: pageSchema,
  limit: limitSchema,
});

export const suggestGeoQuerySchema = geoFiltersQuerySchema.extend({
  q: z.string().trim().min(1).max(120),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export const nearbyGeoQuerySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(0.1).max(500).default(25),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  featureClass: optionalTrimmed,
  featureCode: optionalTrimmed,
  countryCode: optionalTrimmed,
});

export const geoIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const geoNamesQuerySchema = z.object({
  page: pageSchema,
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const geoChildrenQuerySchema = z.object({
  page: pageSchema,
  limit: z.coerce.number().int().min(1).max(100).default(20),
  featureClass: optionalTrimmed,
});

export const listCountriesQuerySchema = z.object({
  q: optionalTrimmed,
  page: pageSchema,
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const countryAdminAreasQuerySchema = z.object({
  level: z.coerce.number().int().min(1).max(2).default(1),
  parentAdmin1Code: optionalTrimmed,
  page: pageSchema,
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const featureCodesQuerySchema = z.object({
  featureClass: optionalTrimmed,
});
