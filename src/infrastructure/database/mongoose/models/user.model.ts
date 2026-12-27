import { Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    phoneCountryCode: { type: String, required: true },
    phoneNumber: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    designation: { type: String, required: true, index: true },
    department: { type: String, required: true, index: true },
  },
  { collection: 'users', timestamps: true },
);

export const UserModel = model('User', userSchema);
