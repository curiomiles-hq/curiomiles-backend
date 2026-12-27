import { Schema, model } from 'mongoose';

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const geoPlaceSchema = new Schema(
  {
    geonameId: { type: Number },
    name: { type: String, required: true },
    asciiName: { type: String, default: '' },
    normalizedName: { type: String, required: true },
    normalizedAsciiName: { type: String, default: '' },
    nameTokens: { type: [String], default: [] },
    featureClass: { type: String, required: true },
    featureCode: { type: String, required: true },
    countryCode: { type: String, required: true, uppercase: true },
    admin1Code: { type: String, default: '' },
    admin2Code: { type: String, default: '' },
    admin3Code: { type: String, default: '' },
    admin4Code: { type: String, default: '' },
    admin1Name: { type: String, default: '' },
    admin2Name: { type: String, default: '' },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    location: { type: pointSchema, required: true },
    elevation: { type: Number, default: null },
    population: { type: Number, default: 0 },
    timezone: { type: String, default: '' },
    modificationDate: { type: String, default: null },
    dataSource: {
      type: String,
      enum: ['geonames', 'internal'],
      required: true,
      default: 'geonames',
    },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'verified', 'rejected'],
      required: true,
      default: 'unverified',
    },
    sourceFile: { type: String, default: '' },
    importJobId: { type: String, default: null },
    createdBy: { type: String, default: null },
  },
  { collection: 'geoPlaces', timestamps: true },
);

geoPlaceSchema.index({ geonameId: 1 }, { unique: true, sparse: true });
geoPlaceSchema.index({ countryCode: 1, featureClass: 1, featureCode: 1 });
geoPlaceSchema.index({ countryCode: 1, admin1Code: 1, admin2Code: 1 });
geoPlaceSchema.index({ countryCode: 1, population: -1, name: 1 });
geoPlaceSchema.index({ featureClass: 1, featureCode: 1 });
geoPlaceSchema.index({ normalizedName: 1 });
geoPlaceSchema.index({ normalizedAsciiName: 1 });
geoPlaceSchema.index({ nameTokens: 1 });
geoPlaceSchema.index({ location: '2dsphere' });
geoPlaceSchema.index({ dataSource: 1, verificationStatus: 1 });
geoPlaceSchema.index({ name: 1 });

export const GeoPlaceModel = model('GeoPlace', geoPlaceSchema);
