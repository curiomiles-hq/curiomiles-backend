import { Schema, model } from 'mongoose';

const transportSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    kindId: { type: String, required: true, index: true },
    drivenById: { type: String, required: true, index: true },
    capacity: { type: Number, required: true },
    description: { type: String, default: '' },
    photoUrl: { type: String, default: '' },
  },
  { collection: 'supply_transports', timestamps: true },
);

export const TransportModel = model('Transport', transportSchema);
