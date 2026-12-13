import { z } from 'zod';

import { ACCOMMODATION_SHARINGS } from '../../../domain/entities/trip-departure.entity.js';

const idText = z.string().trim().min(1).max(100);
const amount = z.number().min(0).max(1_000_000_000);
const dateText = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/);

export const tripDepartureParamsSchema = z.object({
  tripId: idText,
});

export const tripBatchParamsSchema = z.object({
  tripId: idText,
  batchId: idText,
});

const accommodationLineInputSchema = z.object({
  id: idText.optional(),
  category: z.literal('accommodation'),
  sharing: z.enum(ACCOMMODATION_SHARINGS),
  label: z.string().trim().max(150).optional(),
  costToUs: amount,
  baseCost: amount,
  slashedCost: amount,
  cost: amount,
});

const transportLineInputSchema = z.object({
  id: idText.optional(),
  category: z.literal('transport'),
  vehicleId: idText,
  vehicleName: z.string().trim().max(150).optional(),
  label: z.string().trim().max(150).optional(),
  costToUs: amount,
  baseCost: amount,
  slashedCost: amount,
  cost: amount,
});

export const costingLineInputSchema = z.discriminatedUnion('category', [
  accommodationLineInputSchema,
  transportLineInputSchema,
]);

export const updateTripCostingSchema = z.object({
  lines: z.array(costingLineInputSchema).max(50),
});

export const createTripBatchSchema = z.object({
  startDate: dateText,
  endDate: dateText,
  lines: z.array(costingLineInputSchema).max(50).optional(),
});

export const updateTripBatchSchema = z
  .object({
    startDate: dateText.optional(),
    endDate: dateText.optional(),
    lines: z.array(costingLineInputSchema).max(50).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided',
    path: ['body'],
  });
