import { Schema, model } from 'mongoose';

const countrySchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true, uppercase: true },
    iso3: { type: String, default: '' },
    isoNumeric: { type: String, default: '' },
    name: { type: String, required: true },
    capital: { type: String, default: '' },
    continent: { type: String, default: '' },
    currencyCode: { type: String, default: '' },
    currencyName: { type: String, default: '' },
    phoneCode: { type: String, default: '' },
    population: { type: Number, default: 0 },
    areaSqKm: { type: Number, default: 0 },
    languages: { type: [String], default: [] },
    languageNames: { type: [String], default: [] },
    neighbours: { type: [String], default: [] },
    timezones: { type: [String], default: [] },
    geonameId: { type: Number, default: null, index: true },
    sourceFile: { type: String, default: 'countryInfo.txt' },
  },
  { collection: 'countries', timestamps: true },
);

export const CountryModel = model('Country', countrySchema);
