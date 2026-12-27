import { describe, expect, it } from 'vitest';
import { User, type UserInput } from '../../../src/domain/entities/user.entity.js';

function makeUserInput(overrides: Partial<UserInput> = {}): UserInput {
  return {
    firstName: 'Rohit',
    lastName: 'Thakur',
    phoneCountryCode: '+91',
    phoneNumber: '9816044210',
    email: 'rohit.thakur@curiomiles.com',
    designation: 'Operations Executive',
    department: 'Operations',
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
        designation: '  Operations Executive ',
        department: '  Operations ',
      }),
      'user-1',
    );

    expect(user.toProps()).toEqual({
      id: 'user-1',
      firstName: 'Rohit',
      lastName: 'Thakur',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'rohit.thakur@curiomiles.com',
      designation: 'Operations Executive',
      department: 'Operations',
    });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => User.create(makeUserInput({ firstName: '' }), 'user-1')).toThrowError(
      /First name/,
    );
    expect(() => User.create(makeUserInput({ lastName: '' }), 'user-1')).toThrowError(/Last name/);
    expect(() => User.create(makeUserInput({ email: 'not-an-email' }), 'user-1')).toThrowError(
      /email/i,
    );
    expect(() => User.create(makeUserInput({ phoneCountryCode: '91' }), 'user-1')).toThrowError(
      /country code/i,
    );
    expect(() => User.create(makeUserInput({ phoneNumber: '98160 4421' }), 'user-1')).toThrowError(
      /phone number/i,
    );
    expect(() => User.create(makeUserInput({ phoneNumber: 'abc' }), 'user-1')).toThrowError(
      /phone number/i,
    );
    expect(() => User.create(makeUserInput({ designation: '' }), 'user-1')).toThrowError(
      /Designation/,
    );
    expect(() => User.create(makeUserInput({ department: '' }), 'user-1')).toThrowError(
      /Department/,
    );
    expect(() => User.create(makeUserInput(), '   ')).toThrowError(/User id/);
  });

  it('keeps the existing id when updating', () => {
    const existing = User.create(makeUserInput(), 'user-1');
    const updated = User.update(
      existing.toProps(),
      makeUserInput({ designation: 'Operations Manager', department: 'Supply' }),
    );

    expect(updated.id).toBe('user-1');
    expect(updated.toProps()).toMatchObject({
      designation: 'Operations Manager',
      department: 'Supply',
    });
  });
});
