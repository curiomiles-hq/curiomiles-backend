import { describe, expect, it } from 'vitest';
import { Transport, type TransportInput } from '../../../src/domain/entities/transport.entity.js';

function makeTransportInput(overrides: Partial<TransportInput> = {}): TransportInput {
  return {
    name: 'Himalayan Tempo Traveller',
    kindId: 'transport-kind-group-vehicle',
    drivenById: 'transport-driven-by-driver',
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
    );

    expect(transport.toProps()).toEqual({
      id: '',
      name: 'Himalayan Tempo Traveller',
      kindId: 'transport-kind-group-vehicle',
      drivenById: 'transport-driven-by-driver',
      capacity: 12,
      description: 'Comfortable group vehicle.',
      photoUrl: 'https://example.com/vehicle.jpg',
    });
  });

  it('allows an empty photo and description', () => {
    const transport = Transport.create(makeTransportInput({ description: '', photoUrl: '' }));

    expect(transport.toProps()).toMatchObject({ description: '', photoUrl: '' });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => Transport.create(makeTransportInput({ name: 'A' }))).toThrowError(
      /Transport name/,
    );
    expect(() => Transport.create(makeTransportInput({ kindId: '' }))).toThrowError(
      /transport kind/i,
    );
    expect(() => Transport.create(makeTransportInput({ drivenById: '' }))).toThrowError(
      /driven by/i,
    );
    expect(() => Transport.create(makeTransportInput({ capacity: 0 }))).toThrowError(/Capacity/);
    expect(() => Transport.create(makeTransportInput({ capacity: 2.5 }))).toThrowError(/Capacity/);
    expect(() =>
      Transport.create(makeTransportInput({ description: 'x'.repeat(1001) })),
    ).toThrowError(/Description/);
    expect(() => Transport.create(makeTransportInput({ photoUrl: 'not-a-url' }))).toThrowError(
      /Photo/,
    );
  });

  it('keeps the existing id when updating', () => {
    const existing = Transport.restore({
      ...Transport.create(makeTransportInput()).toProps(),
      id: 'transport-1',
    });
    const updated = Transport.update(
      existing.toProps(),
      makeTransportInput({ name: 'Updated Vehicle', capacity: 6 }),
    );

    expect(updated.id).toBe('transport-1');
    expect(updated.toProps()).toMatchObject({ name: 'Updated Vehicle', capacity: 6 });
  });
});
