import { z } from 'zod';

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

const optionIdSchema = z.string().trim().min(1).max(100);
const optionalDestinationIdSchema = z.string().trim().max(100).nullable().optional();

export const activityBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  destinationId: optionalDestinationIdSchema,
  destination: z.string().trim().min(1).max(160),
  categoryId: optionIdSchema,
  startLocationId: optionalDestinationIdSchema,
  startLocation: z.string().trim().min(1).max(160),
  endLocationId: optionalDestinationIdSchema,
  endLocation: z.string().trim().min(1).max(160),
  durationMinutes: z.number().int().min(1).max(1440),
  description: z.string().trim().max(1000).default(''),
  photos: z.array(httpUrlSchema).max(20).default([]),
});

export const activityIdParamSchema = z.object({
  id: z.string().trim().min(1),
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

export const listActivitiesQuerySchema = z.object({
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(50).default(9)),
  q: optionalQueryValue(z.string().trim().max(120)),
  destination: optionalQueryValue(z.string().trim().max(80)),
  categoryId: optionalQueryValue(optionIdSchema),
  durationMinutes: optionalQueryValue(z.coerce.number().int().min(1).max(1440)),
});
