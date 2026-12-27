import { Schema, model } from 'mongoose';

const departmentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
  },
  { collection: 'departments', timestamps: true },
);

export const DepartmentModel = model('Department', departmentSchema);
