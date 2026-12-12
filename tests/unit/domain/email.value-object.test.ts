import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { Email } from '../../../src/domain/value-objects/email.value-object.js';

describe('Email', () => {
  it('normalizes whitespace and casing', () => {
    const email = Email.create('  Ada@Example.COM ');

    expect(email.value).toBe('ada@example.com');
  });

  it('compares by normalized value', () => {
    expect(Email.create('ADA@example.com').equals(Email.create('ada@EXAMPLE.com'))).toBe(true);
  });

  it.each(['', '   ', 'not-an-email', 'ada@', '@example.com', 'ada@example'])(
    'rejects invalid address %j',
    (raw) => {
      expect(() => Email.create(raw)).toThrow(DomainError);
    },
  );

  it('rejects addresses longer than 254 characters', () => {
    const raw = `${'a'.repeat(250)}@example.com`;

    expect(() => Email.create(raw)).toThrow(DomainError);
  });
});
