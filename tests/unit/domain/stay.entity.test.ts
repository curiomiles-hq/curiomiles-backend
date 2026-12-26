import { describe, expect, it } from 'vitest';
import { Stay, type StayInput } from '../../../src/domain/entities/stay.entity.js';

function makeStayInput(overrides: Partial<StayInput> = {}): StayInput {
  return {
    name: 'The Kasauli Pines',
    destination: 'Himachal',
    location: 'Kasauli',
    typeId: 'stay-type-hotel',
    hotelCategoryId: 'hotel-category-premium',
    starRating: 4,
    roomOptionIds: ['room-option-single', 'room-option-double'],
    mapPinUrl: 'https://maps.google.com/?q=Kasauli',
    amenityIds: ['amenity-wifi', 'amenity-breakfast'],
    photos: [{ url: 'https://example.com/photo.jpg', tag: 'Exterior', alt: 'Exterior' }],
    status: 'Active',
    vendorPocName: 'Rohit Thakur',
    vendorPocCountryCode: '+91',
    vendorPocNumber: '9816044210',
    ...overrides,
  };
}

describe('Stay entity', () => {
  it('normalizes strings and deduplicates option ids and locations', () => {
    const stay = Stay.create(
      makeStayInput({
        name: '  The Kasauli Pines  ',
        destination: '  Himachal ',
        location: '  Kasauli ',
        roomOptionIds: ['room-option-double', 'room-option-double', 'room-option-single'],
        amenityIds: ['amenity-wifi', 'amenity-wifi', 'amenity-bonfire'],
        photos: [{ url: ' https://example.com/photo.jpg ', tag: 'Room', alt: ' Room photo ' }],
      }),
      'stay-1',
    );

    expect(stay.toProps()).toMatchObject({
      id: 'stay-1',
      name: 'The Kasauli Pines',
      destination: 'Himachal',
      location: 'Kasauli',
      roomOptionIds: ['room-option-double', 'room-option-single'],
      amenityIds: ['amenity-wifi', 'amenity-bonfire'],
      photos: [{ url: 'https://example.com/photo.jpg', tag: 'Room', alt: 'Room photo' }],
    });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => Stay.create(makeStayInput({ starRating: 6 }), 'stay-1')).toThrowError(
      /Star rating/,
    );
    expect(() => Stay.create(makeStayInput({ roomOptionIds: [] }), 'stay-1')).toThrowError(
      /room option/i,
    );
    expect(() =>
      Stay.create(makeStayInput({ status: 'Paused' as StayInput['status'] }), 'stay-1'),
    ).toThrowError(/Status/);
    expect(() => Stay.create(makeStayInput({ mapPinUrl: 'not-a-url' }), 'stay-1')).toThrowError(
      /Map pin/,
    );
    expect(() => Stay.create(makeStayInput({ vendorPocNumber: 'abc' }), 'stay-1')).toThrowError(
      /phone number/i,
    );
    expect(() => Stay.create(makeStayInput({ vendorPocCountryCode: '91' }), 'stay-1')).toThrowError(
      /country code/i,
    );
    expect(() => Stay.create(makeStayInput({ location: 'x'.repeat(121) }), 'stay-1')).toThrowError(
      /Location/,
    );
    expect(() => Stay.create(makeStayInput({ typeId: '' }), 'stay-1')).toThrowError(/stay type/i);
    expect(() => Stay.create(makeStayInput({ hotelCategoryId: '' }), 'stay-1')).toThrowError(
      /hotel category/i,
    );
    expect(() => Stay.create(makeStayInput({ amenityIds: [''] }), 'stay-1')).toThrowError(
      /amenities/i,
    );
  });

  it('normalizes vendor phone numbers to national digits', () => {
    const stay = Stay.create(
      makeStayInput({
        vendorPocCountryCode: ' +91 ',
        vendorPocNumber: '98160 44210',
      }),
      'stay-1',
    );

    expect(stay.toProps()).toMatchObject({
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816044210',
    });
  });

  it('keeps the existing id when updating', () => {
    const existing = Stay.create(makeStayInput(), 'stay-1');
    const updated = Stay.update(existing.toProps(), makeStayInput({ name: 'Updated Stay' }));

    expect(updated.id).toBe('stay-1');
    expect(updated.toProps().name).toBe('Updated Stay');
  });
});
