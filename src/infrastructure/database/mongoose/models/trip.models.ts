import mongoose, { Schema } from 'mongoose';

import {
  TRIP_DEPARTURE_MODES,
  TRIP_DAY_KINDS,
  TRIP_ITINERARY_MODES,
  TRIP_LIFECYCLES,
  TRIP_OPERATED_BY,
  TRIP_TYPES,
  TRIP_VISIBILITIES,
  type TripDepartureMode,
  type TripDestination,
  type TripItineraryDay,
  type TripItineraryMode,
  type TripLifecycle,
  type TripOperatedBy,
  type TripType,
  type TripVisibility,
} from '../../../../domain/entities/trip.entity.js';

export interface TripDocument {
  _id: string;
  operatedBy: TripOperatedBy;
  title: string;
  slug: string;
  summary: string;
  description: string;
  visibility: TripVisibility;
  lifecycle: TripLifecycle;
  publishVersion: string;
  tripCode: string | null;
  tripType: TripType;
  departureMode: TripDepartureMode;
  destinations: TripDestination[];
  startDestinationId: string | null;
  endDestinationId: string | null;
  startPoint: string;
  endPoint: string;
  itineraryMode: TripItineraryMode;
  durationDays: number;
  itinerary: TripItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const schemaOptions = { versionKey: false, timestamps: false } as const;
const nestedOptions = { _id: false, versionKey: false } as const;

const destinationSchema = new Schema<TripDestination>(
  {
    cityId: { type: String, required: true },
    name: { type: String, default: '', trim: true },
    countryId: { type: String, default: '' },
    countryName: { type: String, default: '', trim: true },
    regionId: { type: String, default: '' },
    regionName: { type: String, default: '', trim: true },
    isPrimary: { type: Boolean, default: false },
  },
  nestedOptions,
);

const itineraryDaySchema = new Schema<TripItineraryDay>(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: TRIP_DAY_KINDS, required: true },
    dayNumber: { type: Number, default: null },
    title: { type: String, default: '', trim: true },
    overnightIn: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const tripSchema = new Schema<TripDocument>(
  {
    _id: { type: String, required: true },
    operatedBy: {
      type: String,
      enum: TRIP_OPERATED_BY,
      required: true,
      default: 'in_house',
    },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    summary: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    visibility: {
      type: String,
      enum: TRIP_VISIBILITIES,
      required: true,
      default: 'internal',
    },
    lifecycle: {
      type: String,
      enum: TRIP_LIFECYCLES,
      required: true,
      default: 'draft',
    },
    publishVersion: { type: String, default: '1', trim: true },
    tripCode: { type: String, default: null, trim: true },
    tripType: { type: String, enum: TRIP_TYPES, required: true, default: 'community' },
    departureMode: {
      type: String,
      enum: TRIP_DEPARTURE_MODES,
      required: true,
      default: 'on_request',
    },
    destinations: { type: [destinationSchema], default: [] },
    startDestinationId: { type: String, default: null },
    endDestinationId: { type: String, default: null },
    startPoint: { type: String, default: '', trim: true },
    endPoint: { type: String, default: '', trim: true },
    itineraryMode: {
      type: String,
      enum: TRIP_ITINERARY_MODES,
      required: true,
      default: 'starts_on_day_1',
    },
    durationDays: { type: Number, required: true, default: 1, min: 1, max: 30 },
    itinerary: { type: [itineraryDaySchema], default: [] },
    inclusions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'trips' },
);

tripSchema.index({ slug: 1 }, { unique: true });
tripSchema.index(
  { tripCode: 1 },
  { unique: true, partialFilterExpression: { tripCode: { $type: 'string' } } },
);
tripSchema.index({ updatedAt: -1, _id: -1 });
tripSchema.index({ lifecycle: 1, visibility: 1, updatedAt: -1 });

export const TripModel = mongoose.model<TripDocument>('Trip', tripSchema);
