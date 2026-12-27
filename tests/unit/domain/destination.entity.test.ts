import { describe, expect, it } from 'vitest';
import { DestinationCategory } from '../../../src/domain/entities/destination-category.entity.js';
import {
  Destination,
  type DestinationInput,
} from '../../../src/domain/entities/destination.entity.js';
import { normalizeGeoText, levenshteinDistance } from '../../../src/domain/services/geo-text.js';

function makeDestinationInput(overrides: Partial<DestinationInput> = {}): DestinationInput {
  return {
    name: '  Manali Mountain Escape  ',
    shortDescription: '  Weekend escape  ',
    fullDescription: '  Curated mountain destination.  ',
    categoryId: 'category-1',
    countryCode: 'in',
    latitude: 32.2396,
    longitude: 77.1887,
    tags: [' Mountain ', 'weekend', 'mountain'],
    highlights: ['Old Manali', 'Old Manali'],
    status: 'draft',
    ...overrides,
  };
}

describe('Destination entity', () => {
  it('normalizes input, derives statuses, and starts with an empty id', () => {
    const destination = Destination.create(makeDestinationInput(), 'actor-1');
    expect(destination.id).toBe('');
    expect(destination.toProps()).toMatchObject({
      name: 'Manali Mountain Escape',
      nameKey: 'manali mountain escape',
      shortDescription: 'Weekend escape',
      fullDescription: 'Curated mountain destination.',
      countryCode: 'IN',
      tags: ['Mountain', 'weekend'],
      highlights: ['Old Manali'],
      status: 'draft',
      createdBy: 'actor-1',
    });
    expect(destination.verificationStatus).toBe('unverified');
    expect(destination.publicationStatus).toBe('draft');
  });

  it('validates required fields and limits', () => {
    expect(() => Destination.create(makeDestinationInput({ name: 'A' }), 'actor')).toThrowError(
      /Destination name/,
    );
    expect(() =>
      Destination.create(makeDestinationInput({ categoryId: '' }), 'actor'),
    ).toThrowError(/category/);
    expect(() =>
      Destination.create(makeDestinationInput({ countryCode: 'India' }), 'actor'),
    ).toThrowError(/country/i);
    expect(() => Destination.create(makeDestinationInput({ latitude: 91 }), 'actor')).toThrowError(
      /Latitude/,
    );
    expect(() =>
      Destination.create(makeDestinationInput({ longitude: 181 }), 'actor'),
    ).toThrowError(/Longitude/);
    expect(() =>
      Destination.create(makeDestinationInput({ images: [{ url: 'not-a-url' }] }), 'actor'),
    ).toThrowError(/image URL/i);
  });

  it('keeps status and metadata on update and enforces workflow transitions', () => {
    const existing = Destination.restore({
      ...Destination.create(
        makeDestinationInput({ status: 'pending_review' }),
        'actor-1',
      ).toProps(),
      id: 'destination-1',
    });
    const updated = Destination.update(existing.toProps(), {
      ...makeDestinationInput({ name: 'Updated Escape' }),
    });
    expect(updated.id).toBe('destination-1');
    expect(updated.status).toBe('pending_review');
    expect(updated.toProps().name).toBe('Updated Escape');
    expect(() => updated.submitForReview()).toThrowError(/draft or archived/);

    const verified = updated.verify('verifier-1');
    expect(verified.status).toBe('verified');
    expect(verified.toProps().verifiedBy).toBe('verifier-1');
    expect(verified.verificationStatus).toBe('verified');

    const published = verified.publish('publisher-1');
    expect(published.status).toBe('published');
    expect(published.publicationStatus).toBe('published');

    const archived = published.archive('archiver-1');
    expect(archived.status).toBe('archived');
    expect(archived.publicationStatus).toBe('archived');

    const draft = Destination.create(makeDestinationInput(), 'actor-1');
    expect(() => draft.publish('actor-1')).toThrowError(/Verify the destination/);
    expect(() => draft.verify('actor-1')).toThrowError(/pending review/);
  });
});

describe('DestinationCategory entity', () => {
  it('normalizes names and prevents self-parenting', () => {
    const category = DestinationCategory.create({
      name: '  Mountain  ',
      parentId: '  ',
      sortOrder: 2,
    });
    expect(category.toProps()).toMatchObject({
      id: '',
      name: 'Mountain',
      nameKey: 'mountain',
      parentId: null,
      isActive: true,
      sortOrder: 2,
    });
    const restored = DestinationCategory.restore({
      ...category.toProps(),
      id: 'category-1',
      parentId: 'parent-1',
    });
    expect(() =>
      DestinationCategory.update(restored.toProps(), { parentId: 'category-1' }),
    ).toThrowError(/own parent/);
  });
});

describe('geo text helpers', () => {
  it('normalizes Latin and Unicode names and computes edit distance', () => {
    expect(normalizeGeoText('  Rāvi River! ')).toBe('ravi river');
    expect(normalizeGeoText('मनाली')).toBe('मनाली');
    expect(levenshteinDistance('manli', 'manali')).toBe(1);
  });
});
