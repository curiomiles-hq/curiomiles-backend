import { Schema, model } from 'mongoose';

const geoPlaceRelationSchema = new Schema(
  {
    fromPlaceId: { type: String, required: true, index: true },
    toPlaceId: { type: String, required: true, index: true },
    relationType: { type: String, required: true, default: 'admin_parent' },
    source: { type: String, default: 'geonames' },
  },
  { collection: 'geoPlaceRelations', timestamps: true },
);

geoPlaceRelationSchema.index({ fromPlaceId: 1, toPlaceId: 1, relationType: 1 }, { unique: true });

export const GeoPlaceRelationModel = model('GeoPlaceRelation', geoPlaceRelationSchema);
