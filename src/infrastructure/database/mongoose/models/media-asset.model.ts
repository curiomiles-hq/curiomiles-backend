import { Schema, model } from 'mongoose';

const mediaAssetSchema = new Schema(
  {
    folderId: { type: String, required: true },
    fileName: { type: String, required: true },
    key: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    mimeType: { type: String, required: true },
    mediaType: { type: String, required: true, enum: ['image', 'video'] },
    sizeBytes: { type: Number, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationSeconds: { type: Number, default: null },
    title: { type: String, required: true },
    alt: { type: String, default: '' },
    destinationId: { type: String, default: null },
    tags: { type: [String], default: [] },
    source: { type: String, required: true, enum: ['internal', 'vendor'], default: 'internal' },
    createdBy: { type: String, default: '' },
  },
  { collection: 'mediaAssets', timestamps: true },
);

mediaAssetSchema.index({ folderId: 1, createdAt: -1 });
mediaAssetSchema.index({ mediaType: 1, createdAt: -1 });
mediaAssetSchema.index({ destinationId: 1 });

export const MediaAssetModel = model('MediaAsset', mediaAssetSchema);
