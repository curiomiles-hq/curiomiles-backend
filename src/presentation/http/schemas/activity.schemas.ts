import { z } from 'zod';
import { ACTIVITY_CATEGORIES } from '../../../domain/entities/activity.entity.js';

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

export const activityBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  destination: z.string().trim().min(1).max(80),
  category: z.enum(ACTIVITY_CATEGORIES),
  startLocation: z.string().trim().min(1).max(120),
  endLocation: z.string().trim().min(1).max(120),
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
  category: optionalQueryValue(z.enum(ACTIVITY_CATEGORIES)),
  durationMinutes: optionalQueryValue(z.coerce.number().int().min(1).max(1440)),
});
