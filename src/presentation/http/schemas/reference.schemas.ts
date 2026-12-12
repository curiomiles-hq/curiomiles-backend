import { z } from 'zod';

const identifier = z.string().trim().min(1).max(100);
const search = z.string().trim().min(1).max(100).optional();
const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const idParamsSchema = z.object({
  id: identifier,
});

export const listRegionsQuerySchema = z.object({
  ...paginationShape,
  type: z.enum(['continent', 'subregion']).optional(),
  q: search,
});

export const listCountriesQuerySchema = z.object({
  ...paginationShape,
  region: identifier.optional(),
  subregion: identifier.optional(),
  q: search,
});

export const listCitiesQuerySchema = z.object({
  ...paginationShape,
  country: identifier.optional(),
  region: identifier.optional(),
  subregion: identifier.optional(),
  admin1: z.string().trim().min(1).max(150).optional(),
  q: search,
});

export const nearbyCitiesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().positive().max(1_000).default(50),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listCurrenciesQuerySchema = z.object({
  ...paginationShape,
  q: search,
});

export const createCurrencySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/),
  name: z.string().trim().min(1).max(100),
  native: z.string().trim().min(1).max(100).optional(),
  symbol: z.string().trim().min(1).max(10).optional(),
  symbolNative: z.string().trim().min(1).max(10).optional(),
  numeric: z
    .string()
    .trim()
    .regex(/^\d{3}$/)
    .optional(),
  decimals: z.number().int().min(0).max(4).optional(),
});

export const createRegionSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    type: z.enum(['continent', 'subregion']),
    parent: z.string().trim().min(1).max(100).nullable().optional(),
    lat: latitude.optional(),
    lng: longitude.optional(),
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'lat and lng must be provided together',
    path: ['lat'],
  });

export const createCitySchema = z.object({
  name: z.string().trim().min(2).max(120),
  country: identifier,
  lat: latitude,
  lng: longitude,
  admin1: z.string().trim().min(1).max(150).nullable().optional(),
  admin2: z.string().trim().min(1).max(150).nullable().optional(),
});

export const updateCitySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    country: identifier.optional(),
    lat: latitude.optional(),
    lng: longitude.optional(),
    admin1: z.string().trim().min(1).max(150).nullable().optional(),
    admin2: z.string().trim().min(1).max(150).nullable().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided',
    path: ['body'],
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'lat and lng must be provided together',
    path: ['lat'],
  });
