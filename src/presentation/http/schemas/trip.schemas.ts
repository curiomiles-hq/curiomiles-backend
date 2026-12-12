import { z } from 'zod';

import {
  TRIP_DEPARTURE_MODES,
  TRIP_DAY_KINDS,
  TRIP_ITINERARY_MODES,
  TRIP_LIFECYCLES,
  TRIP_OPERATED_BY,
  TRIP_TYPES,
  TRIP_VISIBILITIES,
} from '../../../domain/entities/trip.entity.js';

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const optionalText = (maxLength: number) => z.string().trim().max(maxLength).optional();

const destinationInputSchema = z.object({
  cityId: z.string().trim().min(1).max(100),
  isPrimary: z.boolean().optional(),
});

const itineraryDayInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  kind: z.enum(TRIP_DAY_KINDS),
  dayNumber: z.number().int().min(1).nullable().optional(),
  title: optionalText(150),
  overnightIn: optionalText(200),
  description: optionalText(5_000),
});

const sharedTripShape = {
  operatedBy: z.enum(TRIP_OPERATED_BY).optional(),
  summary: optionalText(1_000),
  description: optionalText(20_000),
  visibility: z.enum(TRIP_VISIBILITIES).optional(),
  lifecycle: z.enum(TRIP_LIFECYCLES).optional(),
  publishVersion: optionalText(50),
  tripCode: z.string().trim().max(50).nullable().optional(),
  tripType: z.enum(TRIP_TYPES).optional(),
  departureMode: z.enum(TRIP_DEPARTURE_MODES).optional(),
  destinations: z.array(destinationInputSchema).max(20).optional(),
  startDestinationId: z.string().trim().max(100).nullable().optional(),
  endDestinationId: z.string().trim().max(100).nullable().optional(),
  startPoint: optionalText(300),
  endPoint: optionalText(300),
  itineraryMode: z.enum(TRIP_ITINERARY_MODES).optional(),
  durationDays: z.number().int().min(1).max(30).optional(),
  itinerary: z.array(itineraryDayInputSchema).max(32).optional(),
  inclusions: z.array(z.string().trim().min(1).max(500)).max(50).optional(),
  exclusions: z.array(z.string().trim().min(1).max(500)).max(50).optional(),
};

export const createTripSchema = z.object({
  ...sharedTripShape,
  title: z.string().trim().min(2).max(200),
  slug: z.string().trim().min(2).max(200),
});

export const updateTripSchema = z
  .object({
    ...sharedTripShape,
    title: z.string().trim().min(2).max(200).optional(),
    slug: z.string().trim().min(2).max(200).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided',
    path: ['body'],
  });

export const listTripsQuerySchema = z.object({
  ...paginationShape,
  q: z.string().trim().max(200).optional(),
  lifecycle: z.enum(TRIP_LIFECYCLES).optional(),
  visibility: z.enum(TRIP_VISIBILITIES).optional(),
});
