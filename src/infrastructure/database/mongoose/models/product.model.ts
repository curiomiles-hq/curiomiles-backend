import { Schema, model } from 'mongoose';

const productItineraryItemSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['stay', 'transfer', 'activity', 'note', 'meals'],
    },
    stayId: { type: String },
    startDestinationId: { type: String },
    startName: { type: String },
    endDestinationId: { type: String },
    endName: { type: String },
    mode: { type: String },
    activityId: { type: String },
    leisure: { type: Boolean, default: false },
    note: { type: String },
    meals: { type: [String], default: undefined },
  },
  { _id: false },
);

const productItineraryTierContentSchema = new Schema(
  {
    items: { type: [productItineraryItemSchema], default: [] },
  },
  { _id: false },
);

const productItineraryTiersSchema = new Schema(
  {
    budget: { type: productItineraryTierContentSchema, required: true },
    standard: { type: productItineraryTierContentSchema, required: true },
    premium: { type: productItineraryTierContentSchema, required: true },
  },
  { _id: false },
);

const productItineraryDaySchema = new Schema(
  {
    kind: { type: String, required: true, enum: ['start', 'day', 'end'] },
    dayNumber: { type: Number, default: null },
    title: { type: String, required: true },
    overnightDestinationId: { type: String, default: null },
    description: { type: String, default: '' },
    tiers: { type: productItineraryTiersSchema, required: true },
  },
  { _id: false },
);

const productItinerarySchema = new Schema(
  {
    startEndType: {
      type: String,
      required: true,
      enum: ['starts_day_1', 'starts_day_1_end_day', 'overnight_start_end_day', 'overnight_start'],
    },
    days: { type: [productItineraryDaySchema], default: [] },
  },
  { _id: false },
);

const productSpecialNoteSchema = new Schema(
  {
    heading: { type: String, required: true },
    summary: { type: String, required: true },
  },
  { _id: false },
);

const productInclusionContentSchema = new Schema(
  {
    items: { type: [String], default: [] },
    specialNotes: { type: [productSpecialNoteSchema], default: [] },
  },
  { _id: false },
);

const productInclusionSectionSchema = new Schema(
  {
    sameForAll: { type: Boolean, default: false },
    tiers: {
      type: {
        budget: productInclusionContentSchema,
        standard: productInclusionContentSchema,
        premium: productInclusionContentSchema,
      },
      required: true,
    },
  },
  { _id: false },
);

const productFaqItemSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false },
);

const productFaqSectionSchema = new Schema(
  {
    sameForAll: { type: Boolean, default: false },
    tiers: {
      type: {
        budget: [productFaqItemSchema],
        standard: [productFaqItemSchema],
        premium: [productFaqItemSchema],
      },
      required: true,
    },
  },
  { _id: false },
);

const productInclusionExclusionFaqSchema = new Schema(
  {
    inclusions: { type: productInclusionSectionSchema, required: true },
    exclusions: { type: productInclusionSectionSchema, required: true },
    faqs: { type: productFaqSectionSchema, required: true },
  },
  { _id: false },
);

const productMediaCoverSchema = new Schema(
  {
    type: { type: String, required: true, enum: ['single_image', 'image_carousel', 'video'] },
    mediaIds: { type: [String], default: [] },
  },
  { _id: false },
);

const productMediaViewportSchema = new Schema(
  {
    items: { type: [String], default: [] },
    cover: { type: productMediaCoverSchema, default: null },
  },
  { _id: false },
);

const productMediaSchema = new Schema(
  {
    desktop: { type: productMediaViewportSchema, required: true },
    mobile: { type: productMediaViewportSchema, required: true },
  },
  { _id: false },
);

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
    itinerary: { type: productItinerarySchema, default: null },
    inclusionExclusionFaq: { type: productInclusionExclusionFaqSchema, default: null },
    media: { type: productMediaSchema, default: null },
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
