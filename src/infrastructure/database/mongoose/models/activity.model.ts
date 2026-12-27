import { Schema, model } from 'mongoose';

const activitySchema = new Schema(
  {
    name: { type: String, required: true },
    destinationId: { type: String, default: null, index: true },
    destination: { type: String, required: true, index: true },
    categoryId: { type: String, required: true, index: true },
    startLocationId: { type: String, default: null, index: true },
    startLocation: { type: String, required: true },
    endLocationId: { type: String, default: null, index: true },
    endLocation: { type: String, required: true },
    durationMinutes: { type: Number, required: true, index: true },
    description: { type: String, default: '' },
    photos: { type: [String], default: [] },
  },
  { collection: 'supply_activities', timestamps: true },
);

export const ActivityModel = model('Activity', activitySchema);
