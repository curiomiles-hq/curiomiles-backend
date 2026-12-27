import { describe, expect, it } from 'vitest';
import { User, type UserInput } from '../../../src/domain/entities/user.entity.js';

function makeUserInput(overrides: Partial<UserInput> = {}): UserInput {
  return {
    firstName: 'Rohit',
    lastName: 'Thakur',
    phoneCountryCode: '+91',
    phoneNumber: '9816044210',
    email: 'rohit.thakur@curiomiles.com',
    designationId: 'designation-operations-executive',
    departmentId: 'department-operations',
    ...overrides,
  };
}

describe('User entity', () => {
  it('normalizes strings, lowercases email, and strips phone formatting', () => {
    const user = User.create(
      makeUserInput({
        firstName: '  Rohit ',
        lastName: ' Thakur  ',
        phoneCountryCode: ' +91 ',
        phoneNumber: '98160 44210',
        email: '  Rohit.Thakur@Curiomiles.com ',
        designationId: ' designation-operations-executive ',
        departmentId: ' department-operations ',
      }),
    );

    expect(user.toProps()).toEqual({
      id: '',
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designationId: 'designation-operations-executive',
      departmentId: 'department-operations',
      googleId: null,
    });
  });

  it('links a Google account once and rejects a different Google identity', () => {
    const user = User.create(makeUserInput());
    const linked = user.linkGoogleAccount(' google-sub-1 ');

    expect(linked.googleId).toBe('google-sub-1');
    expect(linked.toProps().googleId).toBe('google-sub-1');
    expect(linked.linkGoogleAccount('google-sub-1')).toBe(linked);
    expect(() => linked.linkGoogleAccount('google-sub-2')).toThrowError(/different Google/);
    expect(() => user.linkGoogleAccount('')).toThrowError(/Google account id/);
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => User.create(makeUserInput({ firstName: '' }))).toThrowError(/First name/);
    expect(() => User.create(makeUserInput({ lastName: '' }))).toThrowError(/Last name/);
    expect(() => User.create(makeUserInput({ email: 'not-an-email' }))).toThrowError(/email/i);
    expect(() => User.create(makeUserInput({ phoneCountryCode: '91' }))).toThrowError(
      /country code/i,
    );
    expect(() => User.create(makeUserInput({ phoneNumber: '98160 4421' }))).toThrowError(
      /phone number/i,
    );
    expect(() => User.create(makeUserInput({ phoneNumber: 'abc' }))).toThrowError(/phone number/i);
    expect(() => User.create(makeUserInput({ designationId: '' }))).toThrowError(/designation/i);
    expect(() => User.create(makeUserInput({ departmentId: '' }))).toThrowError(/department/i);
  });

  it('keeps the existing id when updating', () => {
    const existing = User.restore({
      ...User.create(makeUserInput()).toProps(),
      id: 'user-1',
    });
    const updated = User.update(
      existing.toProps(),
      makeUserInput({
        designationId: 'designation-operations-manager',
        departmentId: 'department-supply',
      }),
    );

    expect(updated.id).toBe('user-1');
    expect(updated.toProps()).toMatchObject({
      designationId: 'designation-operations-manager',
      departmentId: 'department-supply',
    });
  });
});
