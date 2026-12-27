import { Schema, model } from 'mongoose';

const destinationCategorySchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true, index: true },
    parentId: { type: String, default: null, index: true },
    description: { type: String, default: '' },
    isActive: { type: Boolean, required: true, default: true, index: true },
    sortOrder: { type: Number, required: true, default: 0 },
  },
  { collection: 'destinationCategories', timestamps: true },
);

export const DestinationCategoryModel = model('DestinationCategory', destinationCategorySchema);
