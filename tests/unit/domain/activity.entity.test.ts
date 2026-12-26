import { describe, expect, it } from 'vitest';
import { Activity, type ActivityInput } from '../../../src/domain/entities/activity.entity.js';

function makeActivityInput(overrides: Partial<ActivityInput> = {}): ActivityInput {
  return {
    name: 'Kasauli Heritage Walk',
    destination: 'Himachal',
    category: 'Sightseeing',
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
      'activity-1',
    );

    expect(halfDay.toProps()).toEqual({
      id: 'activity-1',
      name: 'Kasauli Heritage Walk',
      destination: 'Himachal',
      category: 'Sightseeing',
      startLocation: 'Mall Road, Kasauli',
      endLocation: 'Gilbert Trail, Kasauli',
      durationMinutes: 240,
      description: 'Guided ridge walk.',
      photos: ['https://example.com/activity.jpg'],
    });

    const fullDay = Activity.create(
      makeActivityInput({ durationMinutes: 480, description: '', photos: [] }),
      'activity-2',
    );
    expect(fullDay.toProps()).toMatchObject({
      durationMinutes: 480,
      description: '',
      photos: [],
    });
  });

  it('rejects invalid business values with stable error codes', () => {
    expect(() => Activity.create(makeActivityInput({ name: 'A' }), 'activity-1')).toThrowError(
      /Activity name/,
    );
    expect(() =>
      Activity.create(makeActivityInput({ destination: '' }), 'activity-1'),
    ).toThrowError(/Destination/);
    expect(() =>
      Activity.create(
        makeActivityInput({ category: 'Shopping' as ActivityInput['category'] }),
        'activity-1',
      ),
    ).toThrowError(/category/);
    expect(() =>
      Activity.create(makeActivityInput({ startLocation: '' }), 'activity-1'),
    ).toThrowError(/Start location/);
    expect(() =>
      Activity.create(makeActivityInput({ endLocation: '' }), 'activity-1'),
    ).toThrowError(/End location/);
    expect(() =>
      Activity.create(makeActivityInput({ durationMinutes: 300 }), 'activity-1'),
    ).toThrowError(/Duration/);
    expect(() =>
      Activity.create(makeActivityInput({ durationMinutes: 2.5 }), 'activity-1'),
    ).toThrowError(/Duration/);
    expect(() =>
      Activity.create(makeActivityInput({ description: 'x'.repeat(1001) }), 'activity-1'),
    ).toThrowError(/Description/);
    expect(() =>
      Activity.create(makeActivityInput({ photos: ['not-a-url'] }), 'activity-1'),
    ).toThrowError(/photo/i);
    expect(() =>
      Activity.create(
        makeActivityInput({
          photos: Array.from({ length: 21 }, () => 'https://example.com/a.jpg'),
        }),
        'activity-1',
      ),
    ).toThrowError(/at most 20/);
    expect(() => Activity.create(makeActivityInput(), '   ')).toThrowError(/Activity id/);
  });

  it('keeps the existing id when updating and copies photos', () => {
    const existing = Activity.create(makeActivityInput(), 'activity-1');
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
