import { User } from '../../../../domain/entities/user.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface UserRecord {
  _id: MongooseId;
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designationId?: string;
  departmentId?: string;
  googleId?: string | null;
}

export function toUserEntity(record: UserRecord): User {
  return User.restore({
    id: toIdString(record._id),
    firstName: record.firstName,
    lastName: record.lastName,
    phoneCountryCode: record.phoneCountryCode,
    phoneNumber: record.phoneNumber,
    email: record.email,
    designationId: record.designationId ?? '',
    departmentId: record.departmentId ?? '',
    googleId: record.googleId ?? null,
  });
}
