import { Schema, model } from 'mongoose';

const designationSchema = new Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
  },
  { collection: 'designations', timestamps: true },
);

export const DesignationModel = model('Designation', designationSchema);
