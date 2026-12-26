import { describe, expect, it } from 'vitest';
import { Transport, type TransportInput } from '../../../src/domain/entities/transport.entity.js';

function makeTransportInput(overrides: Partial<TransportInput> = {}): TransportInput {
  return {
    name: 'Himalayan Tempo Traveller',
    kind: 'Group Vehicle',
    drivenBy: 'Driver',
    capacity: 12,
    description: 'Comfortable group vehicle for hill routes.',
    photoUrl: 'https://example.com/vehicle.jpg',
    ...overrides,
  };
}

describe('Transport entity', () => {
  it('normalizes strings and accepts valid values', () => {
    const transport = Transport.create(
      makeTransportInput({
        name: '  Himalayan Tempo Traveller  ',
        description: '  Comfortable group vehicle.  ',
        photoUrl: ' https://example.com/vehicle.jpg ',
      }),
      'transport-1',
    );

    expect(transport.toProps()).toEqual({
      id: 'transport-1',
      name: 'Himalayan Tempo Traveller',
      kind: 'Group Vehicle',
      drivenBy: 'Driver',
      capacity: 12,
      description: 'Comfortable group vehicle.',
      photoUrl: 'https://example.com/vehicle.jpg',
    });
  });

  it('allows an empty photo and description', () => {
    const transport = Transport.create(
      makeTransportInput({ description: '', photoUrl: '' }),
      'transport-1',
    );

    expect(transport.toProps()).toMatchObject({ description: '', photoUrl: '' });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => Transport.create(makeTransportInput({ name: 'A' }), 'transport-1')).toThrowError(
      /Transport name/,
    );
    expect(() =>
      Transport.create(
        makeTransportInput({ kind: 'Truck' as TransportInput['kind'] }),
        'transport-1',
      ),
    ).toThrowError(/Kind/);
    expect(() =>
      Transport.create(
        makeTransportInput({ drivenBy: 'Pilot' as TransportInput['drivenBy'] }),
        'transport-1',
      ),
    ).toThrowError(/Driven by/);
    expect(() => Transport.create(makeTransportInput({ capacity: 0 }), 'transport-1')).toThrowError(
      /Capacity/,
    );
    expect(() =>
      Transport.create(makeTransportInput({ capacity: 2.5 }), 'transport-1'),
    ).toThrowError(/Capacity/);
    expect(() =>
      Transport.create(makeTransportInput({ description: 'x'.repeat(1001) }), 'transport-1'),
    ).toThrowError(/Description/);
    expect(() =>
      Transport.create(makeTransportInput({ photoUrl: 'not-a-url' }), 'transport-1'),
    ).toThrowError(/Photo/);
    expect(() => Transport.create(makeTransportInput({ capacity: 12 }), '   ')).toThrowError(
      /Transport id/,
    );
  });

  it('keeps the existing id when updating', () => {
    const existing = Transport.create(makeTransportInput(), 'transport-1');
    const updated = Transport.update(
      existing.toProps(),
      makeTransportInput({ name: 'Updated Vehicle', capacity: 6 }),
    );

    expect(updated.id).toBe('transport-1');
    expect(updated.toProps()).toMatchObject({ name: 'Updated Vehicle', capacity: 6 });
  });
});
