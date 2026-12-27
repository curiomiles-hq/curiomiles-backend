import { z } from 'zod';
import { PHOTO_TAGS, STAY_STATUSES } from '../../../domain/entities/stay.entity.js';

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

const stayPhotoSchema = z.object({
  url: httpUrlSchema,
  tag: z.enum(PHOTO_TAGS),
  alt: z.string().trim().max(160).optional(),
});

const optionIdSchema = z.string().trim().min(1).max(100);
const optionalDestinationIdSchema = z.string().trim().max(100).nullable().optional();

export const stayBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  destinationId: optionalDestinationIdSchema,
  destination: z.string().trim().min(1).max(160),
  locationId: optionalDestinationIdSchema,
  location: z.string().trim().max(160).default(''),
  typeId: optionIdSchema,
  hotelCategoryId: optionIdSchema,
  starRating: z.number().int().min(1).max(5),
  roomOptionIds: z.array(optionIdSchema).min(1),
  mapPinUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === '' || isHttpUrl(value), 'Must be a valid http(s) URL')
    .default(''),
  amenityIds: z.array(optionIdSchema).max(50).default([]),
  photos: z.array(stayPhotoSchema).max(20).default([]),
  status: z.enum(STAY_STATUSES).default('Active'),
  vendorPocName: z.string().trim().min(2).max(120),
  vendorPocCountryCode: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}$/, 'Must be a country code such as +91'),
  vendorPocNumber: z
    .string()
    .trim()
    .min(4)
    .max(20)
    .regex(/^[\d\s()-]+$/, 'Must contain only digits, spaces, or phone punctuation'),
});

export const createAmenityBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
});

function emptyStringToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

function optionalQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema.optional());
}

function defaultedQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema);
}

function queryList<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.preprocess((value) => {
    if (value === undefined || value === '') {
      return undefined;
    }
    const entries = Array.isArray(value) ? value : [value];
    return entries
      .flatMap((entry) => String(entry).split(','))
      .map((entry) => entry.trim())
      .filter(Boolean);
  }, z.array(itemSchema).optional());
}

export const stayIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const listStaysQuerySchema = z.object({
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(50).default(9)),
  q: optionalQueryValue(z.string().trim().max(120)),
  destination: optionalQueryValue(z.string().trim().max(80)),
  location: optionalQueryValue(z.string().trim().max(120)),
  typeId: optionalQueryValue(optionIdSchema),
  hotelCategoryId: optionalQueryValue(optionIdSchema),
  starRating: optionalQueryValue(z.coerce.number().int().min(1).max(5)),
  status: optionalQueryValue(z.enum(STAY_STATUSES)),
  roomOptionIds: queryList(optionIdSchema),
  amenityIds: queryList(optionIdSchema),
});
