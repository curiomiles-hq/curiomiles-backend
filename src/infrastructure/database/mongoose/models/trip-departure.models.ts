import mongoose, { Schema } from 'mongoose';

import {
  ACCOMMODATION_SHARINGS,
  TRIP_COSTING_CATEGORIES,
  type TripCostingLine,
} from '../../../../domain/entities/trip-departure.entity.js';

export interface TripCostingDocument {
  _id: string;
  lines: TripCostingLine[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TripBatchDocument {
  _id: string;
  tripId: string;
  startDate: string;
  endDate: string;
  lines: TripCostingLine[];
  createdAt: Date;
  updatedAt: Date;
}

const schemaOptions = { versionKey: false, timestamps: false } as const;
const nestedOptions = { _id: false, versionKey: false } as const;

const costingLineSchema = new Schema(
  {
    id: { type: String, required: true },
    category: { type: String, enum: TRIP_COSTING_CATEGORIES, required: true },
    label: { type: String, required: true, trim: true },
    sharing: { type: String, enum: ACCOMMODATION_SHARINGS, default: null },
    vehicleId: { type: String, default: null },
    vehicleName: { type: String, default: '', trim: true },
    costToUs: { type: Number, required: true, min: 0 },
    baseCost: { type: Number, required: true, min: 0 },
    slashedCost: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, min: 0 },
  },
  nestedOptions,
) as unknown as Schema<TripCostingLine>;

const tripCostingSchema = new Schema<TripCostingDocument>(
  {
    _id: { type: String, required: true },
    lines: { type: [costingLineSchema], default: [] },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'trip_costings' },
);

const tripBatchSchema = new Schema<TripBatchDocument>(
  {
    _id: { type: String, required: true },
    tripId: { type: String, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    lines: { type: [costingLineSchema], default: [] },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'trip_batches' },
);

tripBatchSchema.index({ tripId: 1, startDate: 1, endDate: 1 }, { unique: true });
tripBatchSchema.index({ tripId: 1, startDate: 1 });

export const TripCostingModel = mongoose.model<TripCostingDocument>(
  'TripCosting',
  tripCostingSchema,
);

export const TripBatchModel = mongoose.model<TripBatchDocument>('TripBatch', tripBatchSchema);
