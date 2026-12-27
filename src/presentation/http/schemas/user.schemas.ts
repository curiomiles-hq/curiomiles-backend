import { z } from 'zod';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const optionIdSchema = z.string().trim().min(1).max(100);

export const userBodySchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  phoneCountryCode: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}$/, 'Must be a country code such as +91'),
  phoneNumber: z
    .string()
    .trim()
    .min(4)
    .max(20)
    .regex(/^[\d\s()-]+$/, 'Must contain only digits, spaces, or phone punctuation'),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((value) => EMAIL_PATTERN.test(value), 'Enter a valid email address'),
  designationId: optionIdSchema,
  departmentId: optionIdSchema,
});

export const userIdParamSchema = z.object({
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

export const listUsersQuerySchema = z.object({
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(50).default(9)),
  q: optionalQueryValue(z.string().trim().max(120)),
  departmentId: optionalQueryValue(optionIdSchema),
  designationId: optionalQueryValue(optionIdSchema),
});
