import { Schema, model } from 'mongoose';

const geoPlaceNameSchema = new Schema(
  {
    alternateNameId: { type: Number },
    geonameId: { type: Number, default: null, index: true },
    geoPlaceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    normalizedName: { type: String, required: true },
    nameTokens: { type: [String], default: [] },
    languageCode: { type: String, default: '' },
    isPreferred: { type: Boolean, default: false },
    isShort: { type: Boolean, default: false },
    isColloquial: { type: Boolean, default: false },
    isHistoric: { type: Boolean, default: false },
    sourceFile: { type: String, default: 'alternateNamesV2.txt' },
  },
  { collection: 'geoPlaceNames', timestamps: true },
);

geoPlaceNameSchema.index({ alternateNameId: 1 }, { unique: true, sparse: true });
geoPlaceNameSchema.index({ geoPlaceId: 1, languageCode: 1 });
geoPlaceNameSchema.index({ normalizedName: 1 });
geoPlaceNameSchema.index({ nameTokens: 1 });

export const GeoPlaceNameModel = model('GeoPlaceName', geoPlaceNameSchema);
