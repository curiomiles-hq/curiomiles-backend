import { Types } from 'mongoose';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export type MongooseId = Types.ObjectId;

export function toIdString(value: MongooseId | string): string {
  return value.toString();
}

export function parseObjectId(value: string): Types.ObjectId | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!OBJECT_ID_PATTERN.test(trimmed)) {
    return null;
  }
  return new Types.ObjectId(trimmed);
}
