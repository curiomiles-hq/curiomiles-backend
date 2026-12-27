import { Schema, model } from 'mongoose';

const designationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
  },
  { collection: 'designations', timestamps: true },
);

export const DesignationModel = model('Designation', designationSchema);
