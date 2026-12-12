import mongoose, { Schema } from 'mongoose';

/**
 * Persistence shape of a user. This is an infrastructure concern and is
 * intentionally decoupled from the domain `User` entity.
 */
export interface UserDocument {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    // Domain-generated UUIDs are used as MongoDB `_id`, so no ObjectId casting.
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  {
    // App-owned accounts. The Atlas database has an unrelated `users`
    // collection that must not be modified.
    collection: 'app_users',
    versionKey: false,
    timestamps: false,
  },
);

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
