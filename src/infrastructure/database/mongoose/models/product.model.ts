import { Schema, model } from 'mongoose';

const productPackageSchema = new Schema(
  {
    tier: { type: String, required: true, enum: ['budget', 'standard', 'premium'] },
    displayName: { type: String, required: true },
  },
  { _id: false },
);

const productActivityRatingSchema = new Schema(
  {
    categoryId: { type: String, required: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    title: { type: String, required: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    operatedBy: {
      type: String,
      required: true,
      enum: ['in_house', 'partner', 'dmc'],
      index: true,
    },
    dmcName: { type: String, default: '' },
    productLink: { type: String, default: '' },
    visibility: {
      type: String,
      required: true,
      enum: ['public', 'internal'],
      index: true,
    },
    lifecycle: {
      type: String,
      required: true,
      enum: ['draft', 'published'],
      index: true,
    },
    productCode: { type: String, required: true },
    productCodeKey: { type: String, required: true, unique: true, index: true },
    productType: {
      type: String,
      required: true,
      enum: ['community', 'customised'],
      index: true,
    },
    departureMode: {
      type: String,
      required: true,
      enum: ['fixed_dates', 'on_request'],
      index: true,
    },
    destinationIds: { type: [String], default: [], index: true },
    primaryDestinationId: { type: String, required: true, index: true },
    startPoint: { type: String, default: '' },
    endPoint: { type: String, default: '' },
    minAge: { type: Number, required: true },
    maxAge: { type: Number, required: true },
    minGroupSize: { type: Number, required: true },
    maxGroupSize: { type: Number, required: true },
    womenOnly: { type: Boolean, default: false, index: true },
    eventActivityId: { type: String, default: null, index: true },
    audienceIds: { type: [String], default: [], index: true },
    themeIds: { type: [String], default: [], index: true },
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    vibeTitle: { type: String, required: true },
    packages: { type: [productPackageSchema], default: [] },
    activityRatings: { type: [productActivityRatingSchema], default: [] },
    createdBy: { type: String, required: true },
    updatedBy: { type: String, required: true },
    publishedBy: { type: String, default: null },
    publishedAt: { type: String, default: null },
  },
  { collection: 'products', timestamps: true },
);

productSchema.index({ updatedAt: -1, _id: -1 });

export const ProductModel = model('Product', productSchema);
