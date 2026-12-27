import { Schema, model } from 'mongoose';

const geoFeatureCodeSchema = new Schema(
  {
    classCode: { type: String, required: true, index: true },
    code: { type: String, required: true },
    fullCode: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
  },
  { collection: 'geoFeatureCodes', timestamps: true },
);

geoFeatureCodeSchema.index({ classCode: 1, code: 1 }, { unique: true });

export const GeoFeatureCodeModel = model('GeoFeatureCode', geoFeatureCodeSchema);
