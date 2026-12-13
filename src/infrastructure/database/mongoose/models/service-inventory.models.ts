import mongoose, { Schema } from 'mongoose';

import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_DIFFICULTIES,
  SERVICE_INVENTORY_STATUSES,
  SERVICE_INVENTORY_TYPES,
  STAY_MEALS,
  STAY_PROPERTY_TYPES,
  VEHICLE_TYPES,
  type ActivityCategory,
  type ActivityDetails,
  type ActivityDifficulty,
  type ServiceDestination,
  type ServiceInventoryStatus,
  type ServiceInventoryType,
  type StayDetails,
  type StayPropertyType,
  type VehicleDetails,
  type VehicleType,
} from '../../../../domain/entities/service-inventory.entity.js';

export interface ServiceInventoryDocument {
  _id: string;
  type: ServiceInventoryType;
  name: string;
  supplierName: string;
  destination: ServiceDestination | null;
  description: string;
  status: ServiceInventoryStatus;
  stayDetails: StayDetails | null;
  vehicleDetails: VehicleDetails | null;
  activityDetails: ActivityDetails | null;
  createdAt: Date;
  updatedAt: Date;
}

const nestedOptions = { _id: false, versionKey: false } as const;
const schemaOptions = { versionKey: false, timestamps: false } as const;

const destinationSchema = new Schema<ServiceDestination>(
  {
    cityId: { type: String, required: true },
    name: { type: String, default: '', trim: true },
    countryId: { type: String, default: '' },
    countryName: { type: String, default: '', trim: true },
    regionId: { type: String, default: '' },
    regionName: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const stayDetailsSchema = new Schema<StayDetails>(
  {
    propertyType: { type: String, enum: STAY_PROPERTY_TYPES, required: true },
    starRating: { type: Number, default: null, min: 1, max: 5 },
    checkInTime: { type: String, default: '', trim: true },
    checkOutTime: { type: String, default: '', trim: true },
    amenities: { type: [String], default: [] },
    meals: { type: [String], enum: STAY_MEALS, default: [] },
    images: { type: [String], default: [] },
  },
  nestedOptions,
);

const vehicleDetailsSchema = new Schema<VehicleDetails>(
  {
    vehicleType: { type: String, enum: VEHICLE_TYPES, required: true },
    model: { type: String, default: '', trim: true },
    seatCapacity: { type: Number, default: null },
    driverIncluded: { type: Boolean, default: false },
    airConditioned: { type: Boolean, default: false },
    images: { type: [String], default: [] },
  },
  nestedOptions,
);

const activityDetailsSchema = new Schema<ActivityDetails>(
  {
    category: { type: String, enum: ACTIVITY_CATEGORIES, required: true },
    durationHours: { type: Number, default: null },
    difficulty: { type: String, enum: ACTIVITY_DIFFICULTIES, required: true },
    minParticipants: { type: Number, default: 1 },
    maxParticipants: { type: Number, default: null },
    inclusions: { type: [String], default: [] },
    images: { type: [String], default: [] },
  },
  nestedOptions,
);

const serviceInventorySchema = new Schema<ServiceInventoryDocument>(
  {
    _id: { type: String, required: true },
    type: { type: String, enum: SERVICE_INVENTORY_TYPES, required: true },
    name: { type: String, required: true, trim: true },
    supplierName: { type: String, required: true, trim: true },
    destination: { type: destinationSchema, required: true },
    description: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: SERVICE_INVENTORY_STATUSES,
      required: true,
      default: 'active',
    },
    stayDetails: { type: stayDetailsSchema, default: null },
    vehicleDetails: { type: vehicleDetailsSchema, default: null },
    activityDetails: { type: activityDetailsSchema, default: null },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'service_inventory' },
);

serviceInventorySchema.index({ type: 1, status: 1, updatedAt: -1 });
serviceInventorySchema.index({ updatedAt: -1, _id: -1 });
serviceInventorySchema.index({ 'destination.cityId': 1 });
serviceInventorySchema.index({ name: 1 });

export const ServiceInventoryModel = mongoose.model<ServiceInventoryDocument>(
  'ServiceInventory',
  serviceInventorySchema,
);

export type { ActivityCategory, ActivityDifficulty, StayPropertyType, VehicleType };
