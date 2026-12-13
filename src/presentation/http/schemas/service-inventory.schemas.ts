import { z } from 'zod';

import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_DIFFICULTIES,
  SERVICE_INVENTORY_STATUSES,
  SERVICE_INVENTORY_TYPES,
  SERVICE_RATE_UNITS,
  STAY_MEALS,
  STAY_PROPERTY_TYPES,
  TRANSPORT_MODES,
  VEHICLE_TYPES,
} from '../../../domain/entities/service-inventory.entity.js';

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const optionalText = (maxLength: number) => z.string().trim().max(maxLength).optional();

const destinationInputSchema = z.object({
  cityId: z.string().trim().min(1).max(100),
});

const stayDetailsSchema = z.object({
  propertyType: z.enum(STAY_PROPERTY_TYPES),
  starRating: z.number().int().min(1).max(5).nullable().default(null),
  checkInTime: z.string().trim().max(5).default(''),
  checkOutTime: z.string().trim().max(5).default(''),
  amenities: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  meals: z.array(z.enum(STAY_MEALS)).max(3).default([]),
  images: z.array(z.string().trim().min(1).max(2_000)).max(20).default([]),
});

const transportDetailsSchema = z.object({
  mode: z.enum(TRANSPORT_MODES),
  origin: z.string().trim().max(200).default(''),
  destinationPoint: z.string().trim().max(200).default(''),
  durationHours: z.number().min(0.1).max(500).nullable().default(null),
  capacity: z.number().int().min(1).max(10_000).nullable().default(null),
});

const vehicleDetailsSchema = z.object({
  vehicleType: z.enum(VEHICLE_TYPES),
  model: z.string().trim().max(150).default(''),
  registrationNumber: z.string().trim().max(40).default(''),
  seatCapacity: z.number().int().min(1).max(500).nullable().default(null),
  driverIncluded: z.boolean().default(false),
  airConditioned: z.boolean().default(false),
});

const activityDetailsSchema = z.object({
  category: z.enum(ACTIVITY_CATEGORIES),
  durationHours: z.number().min(0.1).max(500).nullable().default(null),
  difficulty: z.enum(ACTIVITY_DIFFICULTIES),
  minParticipants: z.number().int().min(1).max(10_000).default(1),
  maxParticipants: z.number().int().min(1).max(10_000).nullable().default(null),
  inclusions: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
});

const sharedShape = {
  name: z.string().trim().min(2).max(150).optional(),
  supplierName: z.string().trim().min(2).max(150).optional(),
  destination: destinationInputSchema.nullable().optional(),
  description: optionalText(5_000),
  basePrice: z.number().min(0).max(1_000_000_000).nullable().optional(),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/)
    .optional(),
  rateUnit: z.enum(SERVICE_RATE_UNITS).optional(),
  status: z.enum(SERVICE_INVENTORY_STATUSES).optional(),
  stayDetails: stayDetailsSchema.optional(),
  transportDetails: transportDetailsSchema.optional(),
  vehicleDetails: vehicleDetailsSchema.optional(),
  activityDetails: activityDetailsSchema.optional(),
};

export const createServiceInventorySchema = z.object({
  ...sharedShape,
  type: z.enum(SERVICE_INVENTORY_TYPES),
  name: z.string().trim().min(2).max(150),
  supplierName: z.string().trim().min(2).max(150),
});

export const updateServiceInventorySchema = z
  .object(sharedShape)
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field must be provided',
    path: ['body'],
  });

export const listServiceInventoryQuerySchema = z.object({
  ...paginationShape,
  q: z.string().trim().max(200).optional(),
  type: z.enum(SERVICE_INVENTORY_TYPES).optional(),
  status: z.enum(SERVICE_INVENTORY_STATUSES).optional(),
});
