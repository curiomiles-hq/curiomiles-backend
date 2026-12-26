import { Schema, model } from 'mongoose';

const transportSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    kind: { type: String, required: true, index: true },
    drivenBy: { type: String, required: true, index: true },
    capacity: { type: Number, required: true },
    description: { type: String, default: '' },
    photoUrl: { type: String, default: '' },
  },
  { collection: 'supply_transports', timestamps: true },
);

export const TransportModel = model('Transport', transportSchema);
