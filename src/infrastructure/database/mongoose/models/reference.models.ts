import mongoose, { Schema } from 'mongoose';

import type { RegionType } from '../../../../domain/models/reference-data.js';

export interface RegionDocument {
  _id: string;
  name: string;
  type: RegionType;
  parent: string | null;
  lat: number | null;
  lng: number | null;
  countryCount: number;
}

export interface CountryDocument {
  _id: string;
  name: string;
  lat: number;
  lng: number;
  region: string;
  subregion: string | null;
  currencies: string[];
}

export interface CurrencyDocument {
  _id: string;
  name: string;
  native: string;
  symbol: string;
  symbolNative: string;
  numeric: string | null;
  decimals: number;
}

export interface CityDocument {
  _id: string;
  name: string;
  lat: number;
  lng: number;
  country: string;
  region: string;
  subregion: string | null;
  admin1: string | null;
  admin2: string | null;
}

export interface CustomRegionDocument extends RegionDocument {
  createdAt: Date;
}

export interface CustomCurrencyDocument extends CurrencyDocument {
  createdAt: Date;
}

export interface CustomCityDocument extends CityDocument {
  createdAt: Date;
}

const referenceOptions = { versionKey: false, timestamps: false } as const;

const regionSchema = new Schema<RegionDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['continent', 'subregion'], required: true },
    parent: { type: String, default: null },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    countryCount: { type: Number, required: true, default: 0 },
  },
  { ...referenceOptions, collection: 'regions' },
);

const countrySchema = new Schema<CountryDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    region: { type: String, required: true },
    subregion: { type: String, default: null },
    currencies: { type: [String], default: [] },
  },
  { ...referenceOptions, collection: 'countries' },
);

const currencySchema = new Schema<CurrencyDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    native: { type: String, required: true, default: '' },
    symbol: { type: String, required: true, default: '' },
    symbolNative: { type: String, required: true, default: '' },
    numeric: { type: String, default: null },
    decimals: { type: Number, required: true, default: 2 },
  },
  { ...referenceOptions, collection: 'currencies' },
);

const citySchema = new Schema<CityDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    country: { type: String, required: true },
    region: { type: String, required: true },
    subregion: { type: String, default: null },
    admin1: { type: String, default: null },
    admin2: { type: String, default: null },
  },
  { ...referenceOptions, collection: 'cities' },
);

const customRegionSchema = new Schema<CustomRegionDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['continent', 'subregion'], required: true },
    parent: { type: String, default: null },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    countryCount: { type: Number, required: true, default: 0 },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false, timestamps: false, collection: 'custom_regions' },
);

const customCurrencySchema = new Schema<CustomCurrencyDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    native: { type: String, required: true, default: '' },
    symbol: { type: String, required: true, default: '' },
    symbolNative: { type: String, required: true, default: '' },
    numeric: { type: String, default: null },
    decimals: { type: Number, required: true, default: 2 },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false, timestamps: false, collection: 'custom_currencies' },
);

const customCitySchema = new Schema<CustomCityDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    country: { type: String, required: true },
    region: { type: String, required: true },
    subregion: { type: String, default: null },
    admin1: { type: String, default: null },
    admin2: { type: String, default: null },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false, timestamps: false, collection: 'custom_cities' },
);

customRegionSchema.index({ type: 1 });
customRegionSchema.index({ parent: 1 });
customCitySchema.index({ country: 1 });
customCitySchema.index({ region: 1 });
customCitySchema.index({ subregion: 1 });
customCitySchema.index({ name: 1 });
customCitySchema.index({ admin1: 1 });

export const RegionReferenceModel = mongoose.model<RegionDocument>('RegionReference', regionSchema);

export const CountryReferenceModel = mongoose.model<CountryDocument>(
  'CountryReference',
  countrySchema,
);

export const CurrencyReferenceModel = mongoose.model<CurrencyDocument>(
  'CurrencyReference',
  currencySchema,
);

export const CityReferenceModel = mongoose.model<CityDocument>('CityReference', citySchema);

export const CustomRegionModel = mongoose.model<CustomRegionDocument>(
  'CustomRegion',
  customRegionSchema,
);

export const CustomCurrencyModel = mongoose.model<CustomCurrencyDocument>(
  'CustomCurrency',
  customCurrencySchema,
);

export const CustomCityModel = mongoose.model<CustomCityDocument>('CustomCity', customCitySchema);
