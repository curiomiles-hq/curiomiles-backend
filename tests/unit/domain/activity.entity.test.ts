import { describe, expect, it } from 'vitest';
import { Activity, type ActivityInput } from '../../../src/domain/entities/activity.entity.js';

function makeActivityInput(overrides: Partial<ActivityInput> = {}): ActivityInput {
  return {
    name: 'Kasauli Heritage Walk',
    destination: 'Himachal',
    categoryId: 'activity-category-sightseeing',
    startLocation: 'Mall Road, Kasauli',
    endLocation: 'Gilbert Trail, Kasauli',
    durationMinutes: 240,
    description: 'Guided ridge walk.',
    photos: ['https://example.com/activity.jpg'],
    ...overrides,
  };
}

describe('Activity entity', () => {
  it('normalizes strings and photos, and accepts stored minute durations', () => {
    const halfDay = Activity.create(
      makeActivityInput({
        name: '  Kasauli Heritage Walk  ',
        destination: '  Himachal ',
        startLocation: ' Mall Road, Kasauli ',
        endLocation: ' Gilbert Trail, Kasauli ',
        description: '  Guided ridge walk.  ',
        photos: [' https://example.com/activity.jpg '],
      }),
    );

    expect(halfDay.toProps()).toEqual({
      id: '',
      name: 'Kasauli Heritage Walk',
      destinationId: null,
      destination: 'Himachal',
      categoryId: 'activity-category-sightseeing',
      startLocationId: null,
      startLocation: 'Mall Road, Kasauli',
      endLocationId: null,
      endLocation: 'Gilbert Trail, Kasauli',
      durationMinutes: 240,
      description: 'Guided ridge walk.',
      photos: ['https://example.com/activity.jpg'],
    });

    const fullDay = Activity.create(
      makeActivityInput({ durationMinutes: 480, description: '', photos: [] }),
    );
    expect(fullDay.toProps()).toMatchObject({
      durationMinutes: 480,
      description: '',
      photos: [],
    });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => Activity.create(makeActivityInput({ name: 'A' }))).toThrowError(/Activity name/);
    expect(() => Activity.create(makeActivityInput({ destination: '' }))).toThrowError(
      /Destination/,
    );
    expect(() => Activity.create(makeActivityInput({ categoryId: '' }))).toThrowError(/category/);
    expect(() => Activity.create(makeActivityInput({ startLocation: '' }))).toThrowError(
      /Start location/,
    );
    expect(() => Activity.create(makeActivityInput({ endLocation: '' }))).toThrowError(
      /End location/,
    );
    expect(() => Activity.create(makeActivityInput({ durationMinutes: 300 }))).toThrowError(
      /Duration/,
    );
    expect(() => Activity.create(makeActivityInput({ durationMinutes: 2.5 }))).toThrowError(
      /Duration/,
    );
    expect(() =>
      Activity.create(makeActivityInput({ description: 'x'.repeat(1001) })),
    ).toThrowError(/Description/);
    expect(() => Activity.create(makeActivityInput({ photos: ['not-a-url'] }))).toThrowError(
      /photo/i,
    );
    expect(() =>
      Activity.create(
        makeActivityInput({
          photos: Array.from({ length: 21 }, () => 'https://example.com/a.jpg'),
        }),
      ),
    ).toThrowError(/at most 20/);
  });

  it('keeps the existing id when updating and copies photos', () => {
    const existing = Activity.restore({
      ...Activity.create(makeActivityInput()).toProps(),
      id: 'activity-1',
    });
    const updated = Activity.update(
      existing.toProps(),
      makeActivityInput({ name: 'Updated Activity', durationMinutes: 480 }),
    );

    expect(updated.id).toBe('activity-1');
    expect(updated.toProps()).toMatchObject({
      name: 'Updated Activity',
      durationMinutes: 480,
    });

    const props = updated.toProps();
    props.photos.push('https://example.com/extra.jpg');
    expect(updated.toProps().photos).toHaveLength(1);
  });
});
