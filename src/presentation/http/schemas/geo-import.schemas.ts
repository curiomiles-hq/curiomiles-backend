import { z } from 'zod';
import { IMPORT_JOB_STATUSES } from '../../../domain/entities/import-job.entity.js';

const countryCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2}$/, 'Use a 2-letter country code.')
  .transform((value) => value.toUpperCase());

export const validateGeoImportBodySchema = z.object({
  countryCode: countryCodeSchema,
});

export const createGeoImportBodySchema = z.object({
  countryCode: countryCodeSchema,
  dryRun: z.boolean().optional().default(false),
});

export const geoImportIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const listGeoImportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(IMPORT_JOB_STATUSES).optional(),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .optional(),
});
