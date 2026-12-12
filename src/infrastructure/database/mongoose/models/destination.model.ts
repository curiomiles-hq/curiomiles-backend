import mongoose, { Schema } from 'mongoose';

import type { DestinationStatus } from '../../../../domain/entities/destination.entity.js';

export interface DestinationDocument {
  _id: string;
  name: string;
  slug: string;
  description: string | null;
  cityId: string | null;
  countryId: string;
  regionId: string;
  subregionId: string | null;
  lat: number;
  lng: number;
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  images: string[];
  tags: string[];
  status: DestinationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const destinationSchema = new Schema<DestinationDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    cityId: { type: String, default: null },
    countryId: { type: String, required: true },
    regionId: { type: String, required: true },
    subregionId: { type: String, default: null },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    location: { type: pointSchema, required: true },
    images: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      required: true,
      default: 'draft',
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  {
    collection: 'destinations',
    versionKey: false,
    timestamps: false,
  },
);

destinationSchema.index({ slug: 1 }, { unique: true });
destinationSchema.index({ countryId: 1 });
destinationSchema.index({ regionId: 1 });
destinationSchema.index({ subregionId: 1 });
destinationSchema.index({ cityId: 1 });
destinationSchema.index({ status: 1 });
destinationSchema.index({ tags: 1 });
destinationSchema.index({ location: '2dsphere' });

export const DestinationModel = mongoose.model<DestinationDocument>(
  'Destination',
  destinationSchema,
);
