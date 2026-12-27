import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { DomainError } from '../errors/domain.error.js';

export interface UserProps {
  id: string;
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designationId: string;
  departmentId: string;
  googleId: string | null;
}

export type UserInput = Omit<UserProps, 'id' | 'googleId'>;

type UserInputFields = UserInput;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeUserInput(input: UserInputFields): UserInputFields {
  const firstName = typeof input.firstName === 'string' ? input.firstName.trim() : '';
  if (firstName.length < 1 || firstName.length > 60) {
    throw new DomainError('First name is required (max 60 characters).', 'USER_FIRST_NAME_INVALID');
  }

  const lastName = typeof input.lastName === 'string' ? input.lastName.trim() : '';
  if (lastName.length < 1 || lastName.length > 60) {
    throw new DomainError('Last name is required (max 60 characters).', 'USER_LAST_NAME_INVALID');
  }

  const phoneCountryCode =
    typeof input.phoneCountryCode === 'string' ? input.phoneCountryCode.trim() : '';
  if (!/^\+\d{1,4}$/.test(phoneCountryCode)) {
    throw new DomainError('Enter a valid phone country code.', 'USER_PHONE_COUNTRY_CODE_INVALID');
  }

  const rawPhoneNumber = typeof input.phoneNumber === 'string' ? input.phoneNumber.trim() : '';
  if (!/^[\d\s()-]{4,20}$/.test(rawPhoneNumber)) {
    throw new DomainError('Enter a valid phone number.', 'USER_PHONE_NUMBER_INVALID');
  }
  const phoneNumber = rawPhoneNumber.replace(/\D/g, '');
  const parsedPhone = parsePhoneNumberFromString(`${phoneCountryCode}${phoneNumber}`);
  if (
    !parsedPhone ||
    !parsedPhone.isValid() ||
    `+${parsedPhone.countryCallingCode}` !== phoneCountryCode
  ) {
    throw new DomainError(
      'Enter a valid phone number for the selected country code.',
      'USER_PHONE_NUMBER_INVALID',
    );
  }

  const rawEmail = typeof input.email === 'string' ? input.email.trim() : '';
  const email = rawEmail.toLowerCase();
  if (email.length < 1 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new DomainError('Enter a valid email address.', 'USER_EMAIL_INVALID');
  }

  const designationId = typeof input.designationId === 'string' ? input.designationId.trim() : '';
  if (designationId.length < 1 || designationId.length > 100) {
    throw new DomainError('Choose a valid designation.', 'USER_DESIGNATION_INVALID');
  }

  const departmentId = typeof input.departmentId === 'string' ? input.departmentId.trim() : '';
  if (departmentId.length < 1 || departmentId.length > 100) {
    throw new DomainError('Choose a valid department.', 'USER_DEPARTMENT_INVALID');
  }

  return {
    firstName,
    lastName,
    phoneCountryCode,
    phoneNumber,
    email,
    designationId,
    departmentId,
  };
}

export class User {
  private constructor(private readonly props: UserProps) {}

  static create(input: UserInput, id: string): User {
    if (!id.trim()) {
      throw new DomainError('User id is required.', 'USER_ID_INVALID');
    }
    return new User({ ...normalizeUserInput(input), id, googleId: null });
  }

  static update(existing: UserProps, input: UserInput): User {
    return new User({
      ...normalizeUserInput(input),
      id: existing.id,
      googleId: existing.googleId,
    });
  }

  static restore(props: UserProps): User {
    return new User({ ...props, googleId: props.googleId ?? null });
  }

  get id(): string {
    return this.props.id;
  }

  get googleId(): string | null {
    return this.props.googleId;
  }

  linkGoogleAccount(googleId: string): User {
    const normalized = typeof googleId === 'string' ? googleId.trim() : '';
    if (normalized.length < 1 || normalized.length > 255) {
      throw new DomainError('Google account id is invalid.', 'GOOGLE_ID_INVALID');
    }
    if (this.props.googleId !== null && this.props.googleId !== normalized) {
      throw new DomainError(
        'This account is linked to a different Google identity.',
        'GOOGLE_ACCOUNT_MISMATCH',
      );
    }
    if (this.props.googleId === normalized) {
      return this;
    }
    return new User({ ...this.props, googleId: normalized });
  }

  toProps(): UserProps {
    return { ...this.props };
  }
}
