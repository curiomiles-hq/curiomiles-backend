import { Schema, model } from 'mongoose';

const mediaFolderSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    createdBy: { type: String, default: '' },
  },
  { collection: 'mediaFolders', timestamps: true },
);

export const MediaFolderModel = model('MediaFolder', mediaFolderSchema);
