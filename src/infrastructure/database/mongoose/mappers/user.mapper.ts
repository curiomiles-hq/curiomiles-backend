import { User } from '../../../../domain/entities/user.entity.js';

export interface UserRecord {
  id: string;
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designation: string;
  department: string;
}

export function toUserEntity(record: UserRecord): User {
  return User.restore({
    id: record.id,
    firstName: record.firstName,
    lastName: record.lastName,
    phoneCountryCode: record.phoneCountryCode,
    phoneNumber: record.phoneNumber,
    email: record.email,
    designation: record.designation,
    department: record.department,
  });
}
