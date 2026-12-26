import { z } from 'zod';
import { TRANSPORT_DRIVEN_BY, TRANSPORT_KINDS } from '../../../domain/entities/transport.entity.js';

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export const transportBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  kind: z.enum(TRANSPORT_KINDS),
  drivenBy: z.enum(TRANSPORT_DRIVEN_BY),
  capacity: z.number().int().min(1).max(1000),
  description: z.string().trim().max(1000).default(''),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === '' || isHttpUrl(value), 'Must be a valid http(s) URL')
    .default(''),
});

export const transportIdParamSchema = z.object({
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

export const listTransportsQuerySchema = z.object({
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(50).default(9)),
  q: optionalQueryValue(z.string().trim().max(120)),
  kind: optionalQueryValue(z.enum(TRANSPORT_KINDS)),
  drivenBy: optionalQueryValue(z.enum(TRANSPORT_DRIVEN_BY)),
});
