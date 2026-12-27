import { Schema, model } from 'mongoose';

const destinationImageSchema = new Schema(
  {
    url: { type: String, required: true },
    alt: { type: String, default: '' },
  },
  { _id: false },
);

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const destinationSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true },
    shortDescription: { type: String, default: '' },
    fullDescription: { type: String, default: '' },
    categoryId: { type: String, required: true, index: true },
    subcategoryId: { type: String, default: '' },
    tags: { type: [String], default: [] },
    countryCode: { type: String, required: true, uppercase: true, index: true },
    admin1Code: { type: String, default: '' },
    admin1Name: { type: String, default: '' },
    admin2Code: { type: String, default: '' },
    admin2Name: { type: String, default: '' },
    cityName: { type: String, default: '' },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    location: { type: pointSchema, required: true },
    address: { type: String, default: '' },
    geoPlaceId: { type: String, default: null, index: true },
    sourceType: { type: String, enum: ['geonames', 'internal', 'external'], required: true },
    externalReference: { type: String, default: '' },
    images: { type: [destinationImageSchema], default: [] },
    highlights: { type: [String], default: [] },
    bestTimeToVisit: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'pending_review', 'verified', 'published', 'archived'],
      required: true,
      default: 'draft',
      index: true,
    },
    createdBy: { type: String, required: true, index: true },
    verifiedBy: { type: String, default: null },
    verifiedAt: { type: Date, default: null },
    publishedBy: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    archivedBy: { type: String, default: null },
    archivedAt: { type: Date, default: null },
  },
  { collection: 'destinations', timestamps: true },
);

destinationSchema.index({ nameKey: 1, countryCode: 1 }, { unique: true });
destinationSchema.index({ status: 1, countryCode: 1 });
destinationSchema.index({ categoryId: 1, status: 1 });
destinationSchema.index({ location: '2dsphere' });

export const DestinationModel = model('Destination', destinationSchema);
