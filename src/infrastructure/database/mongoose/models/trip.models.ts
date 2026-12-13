import mongoose, { Schema } from 'mongoose';

import {
  TRIP_DEPARTURE_MODES,
  TRIP_DAY_COMPONENT_TYPES,
  TRIP_DAY_KINDS,
  TRIP_ITINERARY_MODES,
  TRIP_LIFECYCLES,
  TRIP_MEALS,
  TRIP_OPERATED_BY,
  TRIP_TRANSFER_MODES,
  TRIP_TYPES,
  TRIP_VISIBILITIES,
  type TripCaptain,
  type TripContent,
  type TripDayComponent,
  type TripDepartureMode,
  type TripDestination,
  type TripFaq,
  type TripFomoBadges,
  type TripHeroMedia,
  type TripItineraryDay,
  type TripItineraryMode,
  type TripLifecycle,
  type TripOperatedBy,
  type TripReview,
  type TripType,
  type TripVibeMeter,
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
  heroMedia: TripHeroMedia;
  vibeMeter: TripVibeMeter;
  reviews: TripReview[];
  tripCaptain: TripCaptain | null;
  faqs: TripFaq[];
  content: TripContent;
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

const dayComponentSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: TRIP_DAY_COMPONENT_TYPES, required: true },
    serviceId: { type: String, default: null },
    name: { type: String, default: '', trim: true },
    fromDestinationId: { type: String, default: '' },
    toDestinationId: { type: String, default: '' },
    travelTimeMinutes: { type: Number, default: null },
    mode: { type: String, enum: TRIP_TRANSFER_MODES, default: null },
    meals: { type: [String], enum: TRIP_MEALS, default: [] },
    title: { type: String, default: '', trim: true },
  },
  nestedOptions,
) as unknown as Schema<TripDayComponent>;

const itineraryDaySchema = new Schema<TripItineraryDay>(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: TRIP_DAY_KINDS, required: true },
    dayNumber: { type: Number, default: null },
    title: { type: String, default: '', trim: true },
    overnightIn: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    components: { type: [dayComponentSchema], default: [] },
  },
  nestedOptions,
);

const heroMediaSchema = new Schema<TripHeroMedia>(
  {
    desktopImageUrl: { type: String, default: '', trim: true },
    desktopImageAlt: { type: String, default: '', trim: true },
    mobileImageUrl: { type: String, default: '', trim: true },
    mobileImageAlt: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const fomoSchema = new Schema<TripFomoBadges>(
  {
    womenTravellersInterested: { type: Boolean, default: false },
    seatsLeft: { type: Number, default: null },
    peopleInterested: { type: Number, default: null },
    almostBooked: { type: Boolean, default: false },
  },
  nestedOptions,
);

const vibeMeterSchema = new Schema<TripVibeMeter>(
  {
    rating: { type: Number, default: 0, min: 0, max: 5 },
    description: { type: String, default: '', trim: true },
    fomo: {
      type: fomoSchema,
      default: () => ({
        womenTravellersInterested: false,
        seatsLeft: null,
        peopleInterested: null,
        almostBooked: false,
      }),
    },
  },
  nestedOptions,
);

const reviewSchema = new Schema<TripReview>(
  {
    id: { type: String, required: true },
    reviewerName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: '', trim: true },
    comment: { type: String, required: true, trim: true },
  },
  nestedOptions,
);

const captainSchema = new Schema<TripCaptain>(
  {
    name: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
  },
  nestedOptions,
);

const faqSchema = new Schema<TripFaq>(
  {
    id: { type: String, required: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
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
    heroMedia: {
      type: heroMediaSchema,
      default: () => ({
        desktopImageUrl: '',
        desktopImageAlt: '',
        mobileImageUrl: '',
        mobileImageAlt: '',
      }),
    },
    vibeMeter: {
      type: vibeMeterSchema,
      default: () => ({
        rating: 0,
        description: '',
        fomo: {
          womenTravellersInterested: false,
          seatsLeft: null,
          peopleInterested: null,
          almostBooked: false,
        },
      }),
    },
    reviews: { type: [reviewSchema], default: [] },
    tripCaptain: { type: captainSchema, default: null },
    faqs: { type: [faqSchema], default: [] },
    content: {
      type: Schema.Types.Mixed,
      default: () => ({ time: null, version: '', blocks: [] }),
    },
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
