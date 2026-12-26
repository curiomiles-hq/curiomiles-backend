import { Schema, model } from 'mongoose';

const activitySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    destination: { type: String, required: true, index: true },
    categoryId: { type: String, required: true, index: true },
    startLocation: { type: String, required: true },
    endLocation: { type: String, required: true },
    durationMinutes: { type: Number, required: true, index: true },
    description: { type: String, default: '' },
    photos: { type: [String], default: [] },
  },
  { collection: 'supply_activities', timestamps: true },
);

export const ActivityModel = model('Activity', activitySchema);
