import { Schema, model } from 'mongoose';

const geoFeatureClassSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
  },
  { collection: 'geoFeatureClasses', timestamps: true },
);

export const GeoFeatureClassModel = model('GeoFeatureClass', geoFeatureClassSchema);
