import { Schema, model } from 'mongoose';

const stayOptionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true },
    name: { type: String, required: true },
    nameKey: { type: String, required: true },
  },
  { collection: 'supply_options', timestamps: true },
);

stayOptionSchema.index({ category: 1, nameKey: 1 }, { unique: true });

export const StayOptionModel = model('StayOption', stayOptionSchema);
