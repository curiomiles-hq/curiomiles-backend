import { describe, expect, it } from 'vitest';

import { Destination } from '../../../src/domain/entities/destination.entity.js';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { Slug } from '../../../src/domain/value-objects/slug.value-object.js';

describe('Slug', () => {
  it('normalizes accents, punctuation, and casing', () => {
    expect(Slug.create('  Île-de-France! ').value).toBe('ile-de-france');
  });

  it('rejects slugs that normalize to fewer than two characters', () => {
    expect(() => Slug.create('a')).toThrow(DomainError);
  });
});

describe('Destination', () => {
  const baseProps = {
    id: 'destination-1',
    name: 'Paris City Break',
    countryId: 'FR',
    regionId: 'EU',
    lat: 48.8566,
    lng: 2.3522,
  };

  it('creates a destination with normalized slug and tags', () => {
    const destination = Destination.create({
      ...baseProps,
      tags: ['City', ' city ', 'EUROPE'],
    });

    expect(destination.slug).toBe('paris-city-break');
    expect(destination.tags).toEqual(['city', 'europe']);
    expect(destination.status).toBe('draft');
  });

  it('rejects invalid coordinates', () => {
    expect(() => Destination.create({ ...baseProps, lat: 95 })).toThrow(DomainError);
  });

  it('rejects invalid statuses', () => {
    expect(() =>
      Destination.create({
        ...baseProps,
        status: 'live' as 'published',
      }),
    ).toThrow(DomainError);
  });

  it('updates fields while keeping the slug stable', () => {
    const destination = Destination.create(baseProps);
    const updated = destination.update({
      name: 'Paris Weekend',
      tags: ['Weekend'],
      status: 'published',
    });

    expect(updated.name).toBe('Paris Weekend');
    expect(updated.slug).toBe(destination.slug);
    expect(updated.tags).toEqual(['weekend']);
    expect(updated.status).toBe('published');
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(destination.updatedAt.getTime());
  });

  it('treats an empty description as null', () => {
    const destination = Destination.create({ ...baseProps, description: '   ' });
    expect(destination.description).toBeNull();
  });
});
