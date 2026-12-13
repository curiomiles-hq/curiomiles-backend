import { z } from 'zod';

import {
  TRIP_DEPARTURE_MODES,
  TRIP_DAY_KINDS,
  TRIP_ITINERARY_MODES,
  TRIP_LIFECYCLES,
  TRIP_MEALS,
  TRIP_OPERATED_BY,
  TRIP_TRANSFER_MODES,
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

const stayComponentInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  type: z.literal('stay'),
  serviceId: z.string().trim().max(100).nullable().optional(),
  name: z.string().trim().min(1).max(200),
});

const transferComponentInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  type: z.literal('transfer'),
  fromDestinationId: z.string().trim().min(1).max(100),
  toDestinationId: z.string().trim().min(1).max(100),
  travelTimeMinutes: z.number().int().min(1).max(10_080),
  mode: z.enum(TRIP_TRANSFER_MODES),
});

const activityComponentInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  type: z.literal('activity'),
  serviceId: z.string().trim().max(100).nullable().optional(),
  name: z.string().trim().min(1).max(200),
});

const mealComponentInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  type: z.literal('meal'),
  meals: z.array(z.enum(TRIP_MEALS)).min(1).max(3),
  title: z.string().trim().max(200).default(''),
});

const dayComponentInputSchema = z.discriminatedUnion('type', [
  stayComponentInputSchema,
  transferComponentInputSchema,
  activityComponentInputSchema,
  mealComponentInputSchema,
]);

const itineraryDayInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  kind: z.enum(TRIP_DAY_KINDS),
  dayNumber: z.number().int().min(1).nullable().optional(),
  title: optionalText(150),
  overnightIn: optionalText(200),
  description: optionalText(5_000),
  components: z.array(dayComponentInputSchema).max(30).optional(),
});

const heroMediaSchema = z.object({
  desktopImageUrl: z.string().trim().max(2_000).default(''),
  desktopImageAlt: z.string().trim().max(250).default(''),
  mobileImageUrl: z.string().trim().max(2_000).default(''),
  mobileImageAlt: z.string().trim().max(250).default(''),
});

const fomoSchema = z.object({
  womenTravellersInterested: z.boolean().default(false),
  seatsLeft: z.number().int().min(0).max(100_000).nullable().default(null),
  peopleInterested: z.number().int().min(0).max(1_000_000).nullable().default(null),
  almostBooked: z.boolean().default(false),
});

const vibeMeterSchema = z.object({
  rating: z.number().int().min(0).max(5).default(0),
  description: z.string().trim().max(3_000).default(''),
  fomo: fomoSchema.default({
    womenTravellersInterested: false,
    seatsLeft: null,
    peopleInterested: null,
    almostBooked: false,
  }),
});

const reviewInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  reviewerName: z.string().trim().min(2).max(100),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).default(''),
  comment: z.string().trim().min(1).max(3_000),
});

const captainSchema = z.object({
  name: z.string().trim().max(100).default(''),
  phone: z.string().trim().max(40).default(''),
  email: z.string().trim().max(254).default(''),
});

const faqInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  question: z.string().trim().min(3).max(300),
  answer: z.string().trim().min(1).max(3_000),
});

const contentBlockInputSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.string().trim().min(1).max(50),
  data: z.record(z.string(), z.unknown()),
});

const contentInputSchema = z.object({
  time: z.number().nonnegative().nullable().optional(),
  version: z.string().trim().max(20).optional(),
  blocks: z.array(contentBlockInputSchema).max(200).optional(),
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
  heroMedia: heroMediaSchema.optional(),
  vibeMeter: vibeMeterSchema.optional(),
  reviews: z.array(reviewInputSchema).max(50).optional(),
  tripCaptain: captainSchema.nullable().optional(),
  faqs: z.array(faqInputSchema).max(50).optional(),
  content: contentInputSchema.optional(),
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
