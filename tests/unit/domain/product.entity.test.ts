import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIBE_TITLE,
  Product,
  type ProductInput,
} from '../../../src/domain/entities/product.entity.js';
import type { ProductItineraryInput } from '../../../src/domain/entities/product-itinerary.entity.js';

function baseInput(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    title: 'Kasauli Weekend Escape',
    slug: 'kasauli-weekend-escape',
    operatedBy: 'in_house',
    visibility: 'public',
    productCode: 'CM-KASAULI-01',
    productType: 'community',
    destinationIds: ['dest-1', 'dest-2'],
    primaryDestinationId: 'dest-1',
    startPoint: 'Delhi',
    endPoint: 'Delhi',
    minAge: 18,
    maxAge: 60,
    minGroupSize: 2,
    maxGroupSize: 12,
    ...overrides,
  };
}

const EMPTY_TIER = { items: [] };

function baseItineraryInput(
  overrides: Partial<ProductItineraryInput> & Record<string, unknown> = {},
): ProductItineraryInput {
  return {
    startEndType: 'starts_day_1',
    days: [
      {
        kind: 'day',
        dayNumber: 1,
        title: 'Arrival in Kasauli',
        overnightDestinationId: 'dest-1',
        description: 'Settle in.',
        tiers: {
          budget: { ...EMPTY_TIER },
          standard: { ...EMPTY_TIER },
          premium: { ...EMPTY_TIER },
        },
      },
    ],
    ...overrides,
  };
}

function completeInclusionExclusionFaq() {
  return {
    inclusions: {
      sameForAll: true,
      tiers: { budget: { items: ['Breakfast'] } },
    },
    exclusions: {
      sameForAll: true,
      tiers: { budget: { items: ['Flights'] } },
    },
    faqs: {
      sameForAll: true,
      tiers: { budget: [{ question: 'Is breakfast included?', answer: 'Yes.' }] },
    },
  };
}

function completeMedia() {
  return {
    desktop: {
      items: ['image-1'],
      cover: { type: 'single_image', mediaIds: ['image-1'] },
    },
    mobile: {
      items: ['image-2'],
      cover: { type: 'video', mediaIds: ['video-1'] },
    },
  };
}

describe('Product entity', () => {
  it('starts in draft and derives departure mode and defaults (BR-028)', () => {
    const community = Product.create(baseInput(), 'actor-1').toProps();
    expect(community).toMatchObject({
      lifecycle: 'draft',
      departureMode: 'fixed_dates',
      dmcName: '',
      productLink: '',
      womenOnly: false,
      eventActivityId: null,
      audienceIds: [],
      themeIds: [],
      metaTitle: '',
      metaDescription: '',
      vibeTitle: DEFAULT_VIBE_TITLE,
      packages: [],
      itinerary: null,
      activityRatings: [],
      publishedBy: null,
      publishedAt: null,
      createdBy: 'actor-1',
      updatedBy: 'actor-1',
    });

    const customised = Product.create(
      baseInput({
        productType: 'customised',
        departureMode: 'fixed_dates',
      } as unknown as ProductInput),
      'actor-1',
    ).toProps();
    expect(customised.departureMode).toBe('on_request');
  });

  it('normalizes slug, product code key, destinations, and metadata', () => {
    const product = Product.create(
      baseInput({
        title: '  Café & Ridge Walk  ',
        slug: '  Café Ridge Walk!  ',
        productCode: ' cm-kasauli-01 ',
        destinationIds: ['dest-2', 'dest-1', 'dest-2'],
        primaryDestinationId: 'dest-2',
        audienceIds: ['a-1', 'a-1'],
        themeIds: ['t-1'],
        activityRatings: [{ categoryId: 'cat-1', stars: 4 }],
        metaTitle: '  Meta title ',
        metaDescription: ' Meta description ',
      }),
      'actor-1',
    ).toProps();

    expect(product).toMatchObject({
      title: 'Café & Ridge Walk',
      slug: 'cafe-ridge-walk',
      productCode: 'cm-kasauli-01',
      productCodeKey: 'CM-KASAULI-01',
      destinationIds: ['dest-2', 'dest-1'],
      primaryDestinationId: 'dest-2',
      audienceIds: ['a-1'],
      themeIds: ['t-1'],
      activityRatings: [{ categoryId: 'cat-1', stars: 4 }],
      metaTitle: 'Meta title',
      metaDescription: 'Meta description',
    });

    const derivedSlug = Product.create(
      baseInput({ title: 'Private Desert Trail', slug: '' }),
      'actor-1',
    ).toProps();
    expect(derivedSlug.slug).toBe('private-desert-trail');
  });

  it('requires DMC details only when operated by a DMC', () => {
    expect(() =>
      Product.create(
        baseInput({ operatedBy: 'dmc', dmcName: '', productLink: 'https://dmc.example.com' }),
        'actor-1',
      ),
    ).toThrowError(/DMC name/);

    expect(() =>
      Product.create(
        baseInput({ operatedBy: 'dmc', dmcName: 'Desert DMC', productLink: 'not-a-url' }),
        'actor-1',
      ),
    ).toThrowError(/Product link/);

    const dmc = Product.create(
      baseInput({
        operatedBy: 'dmc',
        dmcName: ' Desert DMC ',
        productLink: 'https://dmc.example.com/trip',
      }),
      'actor-1',
    ).toProps();
    expect(dmc).toMatchObject({
      operatedBy: 'dmc',
      dmcName: 'Desert DMC',
      productLink: 'https://dmc.example.com/trip',
    });

    const partner = Product.create(
      baseInput({ operatedBy: 'partner', dmcName: 'Ignored', productLink: 'https://ignored.test' }),
      'actor-1',
    ).toProps();
    expect(partner).toMatchObject({ operatedBy: 'partner', dmcName: '', productLink: '' });
  });

  it('validates required selections, primary destination, ranges, and ratings (BR-028)', () => {
    const cases: Array<[Partial<ProductInput>, string]> = [
      [{ operatedBy: '' }, 'PRODUCT_OPERATED_BY_INVALID'],
      [{ visibility: 'private' }, 'PRODUCT_VISIBILITY_INVALID'],
      [{ productType: '' }, 'PRODUCT_TYPE_INVALID'],
      [{ destinationIds: [] }, 'PRODUCT_DESTINATION_INVALID'],
      [{ primaryDestinationId: '' }, 'PRODUCT_PRIMARY_DESTINATION_REQUIRED'],
      [{ primaryDestinationId: 'not-selected' }, 'PRODUCT_PRIMARY_DESTINATION_INVALID'],
      [{ minAge: 60, maxAge: 18 }, 'PRODUCT_AGE_RANGE_INVALID'],
      [{ minGroupSize: 12, maxGroupSize: 2 }, 'PRODUCT_GROUP_SIZE_INVALID'],
      [{ minGroupSize: 0 }, 'PRODUCT_GROUP_SIZE_INVALID'],
      [{ productCode: 'bad code' }, 'PRODUCT_CODE_INVALID'],
      [{ title: 'A' }, 'PRODUCT_TITLE_INVALID'],
      [{ slug: 'x' }, 'PRODUCT_SLUG_INVALID'],
      [{ womenOnly: 'yes' as unknown as boolean }, 'PRODUCT_WOMEN_ONLY_INVALID'],
      [{ activityRatings: [{ categoryId: 'cat', stars: 6 }] }, 'PRODUCT_ACTIVITY_RATING_INVALID'],
      [{ activityRatings: [{ categoryId: 'cat', stars: 0 }] }, 'PRODUCT_ACTIVITY_RATING_INVALID'],
      [
        {
          activityRatings: [
            { categoryId: 'cat', stars: 4 },
            { categoryId: 'cat', stars: 5 },
          ],
        },
        'PRODUCT_ACTIVITY_RATING_INVALID',
      ],
      [{ vibeTitle: '' }, 'PRODUCT_VIBE_TITLE_INVALID'],
      [{ vibeTitle: 'x'.repeat(161) }, 'PRODUCT_VIBE_TITLE_INVALID'],
      [{ metaTitle: 'x'.repeat(161) }, 'PRODUCT_META_TITLE_INVALID'],
      [{ metaDescription: 'x'.repeat(321) }, 'PRODUCT_META_DESCRIPTION_INVALID'],
    ];
    for (const [overrides, code] of cases) {
      expect(() => Product.create(baseInput(overrides), 'actor-1')).toThrowError(
        expect.objectContaining({ code }),
      );
    }
  });

  it('updates while preserving lifecycle and publishes once (BR-028)', () => {
    const created = Product.restore({
      ...Product.create(baseInput(), 'actor-1').toProps(),
      id: 'product-1',
    });
    const updated = Product.update(
      created.toProps(),
      baseInput({ title: 'Updated Escape', productType: 'customised' }),
      'actor-2',
    ).toProps();
    expect(updated).toMatchObject({
      id: 'product-1',
      title: 'Updated Escape',
      departureMode: 'on_request',
      lifecycle: 'draft',
      createdBy: 'actor-1',
      updatedBy: 'actor-2',
      publishedBy: null,
    });

    expect(() => Product.publish(updated, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_PACKAGES_REQUIRED' }),
    );
    const packaged = Product.updatePackages(
      updated,
      [{ tier: 'standard', displayName: 'Comfort' }],
      'actor-2',
    ).toProps();
    expect(() => Product.publish(packaged, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_ITINERARY_REQUIRED' }),
    );
    const withItinerary = Product.updateItinerary(
      packaged,
      baseItineraryInput(),
      'actor-2',
    ).toProps();
    expect(() => Product.publish(withItinerary, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_INCLUSIONS_REQUIRED' }),
    );
    const withContent = Product.updateInclusionExclusionFaq(
      withItinerary,
      completeInclusionExclusionFaq(),
      'actor-2',
    ).toProps();
    expect(() => Product.publish(withContent, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_MEDIA_ITEMS_REQUIRED' }),
    );
    const withMedia = Product.updateMedia(withContent, completeMedia(), 'actor-2').toProps();
    const draftSaved = Product.saveDraft(withMedia, 'actor-5').toProps();
    expect(draftSaved).toMatchObject({
      lifecycle: 'draft',
      updatedBy: 'actor-5',
      createdBy: 'actor-1',
    });
    const published = Product.publish(withMedia, 'actor-3').toProps();
    expect(published).toMatchObject({
      lifecycle: 'published',
      updatedBy: 'actor-3',
      publishedBy: 'actor-3',
      packages: [{ tier: 'standard', displayName: 'Comfort' }],
    });
    expect(published.publishedAt).toEqual(expect.any(String));

    expect(() => Product.publish(published, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_LIFECYCLE_INVALID' }),
    );
    expect(() => Product.saveDraft(published, 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_LIFECYCLE_INVALID' }),
    );

    const editedAfterPublish = Product.update(
      published,
      baseInput({ title: 'Edited After Publish' }),
      'actor-4',
    ).toProps();
    expect(editedAfterPublish.lifecycle).toBe('published');
    expect(editedAfterPublish.publishedBy).toBe('actor-3');
  });

  it('normalizes package tiers, keeps canonical mapping, and requires at least one (BR-031)', () => {
    const withPackages = Product.create(
      baseInput({
        packages: [
          { tier: 'premium', displayName: ' Signature ' },
          { tier: 'budget' },
          { tier: 'standard', displayName: 'Comfort' },
        ],
      }),
      'actor-1',
    ).toProps();
    expect(withPackages.packages).toEqual([
      { tier: 'budget', displayName: 'Budget' },
      { tier: 'standard', displayName: 'Comfort' },
      { tier: 'premium', displayName: 'Signature' },
    ]);

    expect(Product.create(baseInput(), 'actor-1').toProps().packages).toEqual([]);

    expect(Product.create(baseInput({ packages: [] }), 'actor-1').toProps().packages).toEqual([]);

    const invalidCases: Array<[ProductInput['packages'], string]> = [
      [[{ tier: 'luxury' }], 'PRODUCT_PACKAGE_TIER_INVALID'],
      [[{ tier: 'budget' }, { tier: 'budget' }], 'PRODUCT_PACKAGE_TIER_DUPLICATE'],
      [[{ tier: 'standard', displayName: '   ' }], 'PRODUCT_PACKAGE_NAME_INVALID'],
      [[{ tier: 'premium', displayName: 'x'.repeat(61) }], 'PRODUCT_PACKAGE_NAME_INVALID'],
    ];
    for (const [packages, code] of invalidCases) {
      expect(() => Product.create(baseInput({ packages }), 'actor-1')).toThrowError(
        expect.objectContaining({ code }),
      );
    }

    const draft = Product.restore({
      ...Product.create(baseInput(), 'actor-1').toProps(),
      id: 'product-packages',
    });
    expect(() => Product.publish(draft.toProps(), 'actor-1')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_PACKAGES_REQUIRED' }),
    );
    const updatedPackages = Product.updatePackages(
      draft.toProps(),
      [{ tier: 'premium', displayName: 'Luxury' }],
      'actor-2',
    ).toProps();
    expect(updatedPackages).toMatchObject({
      id: 'product-packages',
      updatedBy: 'actor-2',
      packages: [{ tier: 'premium', displayName: 'Luxury' }],
    });

    const preserved = Product.update(
      updatedPackages,
      baseInput({ title: 'Updated Escape' }),
      'actor-3',
    ).toProps();
    expect(preserved.packages).toEqual([{ tier: 'premium', displayName: 'Luxury' }]);

    const replaced = Product.update(
      updatedPackages,
      baseInput({ title: 'Updated Escape', packages: [{ tier: 'budget' }] }),
      'actor-3',
    ).toProps();
    expect(replaced.packages).toEqual([{ tier: 'budget', displayName: 'Budget' }]);

    expect(Product.updatePackages(updatedPackages, [], 'actor-3').toProps().packages).toEqual([]);
  });

  it('normalizes shared day-wise itinerary and per-tier content (BR-032)', () => {
    const richItinerary: ProductItineraryInput = {
      startEndType: 'overnight_start_end_day',
      days: [
        {
          kind: 'start',
          title: ' Start Day ',
          overnightDestinationId: '  dest-2  ',
          description: ' Overnight coach. ',
          tiers: {},
        },
        {
          kind: 'day',
          dayNumber: 1,
          title: 'Arrival',
          tiers: {
            budget: {
              items: [
                {
                  type: 'transfer',
                  startDestinationId: 'dest-1',
                  startName: ' Airport ',
                  endDestinationId: 'dest-2',
                  endName: ' Mall Road ',
                  mode: 'ROADWAYS',
                },
                { type: 'stay', stayId: 'stay-1' },
                { type: 'activity', activityId: 'act-2', leisure: true },
                { type: 'activity', activityId: 'act-1' },
                { type: 'note', note: ' Carry a jacket. ' },
                { type: 'meals', meals: ['dinner', 'breakfast'] },
              ],
            },
            premium: {
              items: [
                { type: 'note', note: 'Premium note' },
                { type: 'meals', meals: ['lunch', 'breakfast'] },
              ],
            },
          },
        },
        {
          kind: 'end',
          title: 'End Day',
          tiers: {},
        },
      ],
    };

    const created = Product.create(baseInput({ itinerary: richItinerary }), 'actor-1').toProps();
    expect(created.itinerary?.startEndType).toBe('overnight_start_end_day');
    expect(created.itinerary?.days.map((day) => day.kind)).toEqual(['start', 'day', 'end']);
    expect(created.itinerary?.days[0]).toMatchObject({
      title: 'Start Day',
      overnightDestinationId: 'dest-2',
      description: 'Overnight coach.',
      tiers: {
        budget: { items: [] },
        standard: { items: [] },
        premium: { items: [] },
      },
    });
    expect(created.itinerary?.days[1]!.tiers.budget).toEqual({
      items: [
        {
          type: 'transfer',
          startDestinationId: 'dest-1',
          startName: 'Airport',
          endDestinationId: 'dest-2',
          endName: 'Mall Road',
          mode: 'roadways',
        },
        { type: 'stay', stayId: 'stay-1' },
        { type: 'activity', activityId: 'act-2', leisure: true },
        { type: 'activity', activityId: 'act-1', leisure: false },
        { type: 'note', note: 'Carry a jacket.' },
        { type: 'meals', meals: ['breakfast', 'dinner'] },
      ],
    });
    expect(created.itinerary?.days[1]!.tiers.premium.items).toEqual([
      { type: 'note', note: 'Premium note' },
      { type: 'meals', meals: ['breakfast', 'lunch'] },
    ]);
    expect(created.itinerary?.days[2]!.tiers.standard.items).toEqual([]);

    const invalidCases: Array<[Record<string, unknown>, string]> = [
      [
        { ...baseItineraryInput(), startEndType: 'bad' },
        'PRODUCT_ITINERARY_START_END_TYPE_INVALID',
      ],
      [{ ...baseItineraryInput(), days: [] }, 'PRODUCT_ITINERARY_DAYS_REQUIRED'],
      [
        { ...baseItineraryInput(), startEndType: 'overnight_start' },
        'PRODUCT_ITINERARY_STRUCTURE_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [{ kind: 'day', dayNumber: 2, title: 'Bad order' }],
        },
        'PRODUCT_ITINERARY_DAY_ORDER_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [{ kind: 'day', dayNumber: 1, title: '   ' }],
        },
        'PRODUCT_ITINERARY_DAY_TITLE_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad transfer',
              tiers: {
                budget: {
                  items: [
                    {
                      type: 'transfer',
                      startDestinationId: 'dest-1',
                      startName: 'Start',
                      endDestinationId: 'dest-2',
                      endName: 'End',
                      mode: 'teleport',
                    },
                  ],
                },
              },
            },
          ],
        },
        'PRODUCT_ITINERARY_TRANSFER_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad note',
              tiers: { budget: { items: [{ type: 'note', note: '   ' }] } },
            },
          ],
        },
        'PRODUCT_ITINERARY_NOTE_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad meal',
              tiers: { budget: { items: [{ type: 'meals', meals: ['brunch'] }] } },
            },
          ],
        },
        'PRODUCT_ITINERARY_MEAL_INVALID',
      ],
      [
        {
          ...baseItineraryInput(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad leisure flag',
              tiers: {
                budget: {
                  items: [{ type: 'activity', activityId: 'act-1', leisure: 'yes' }],
                },
              },
            },
          ],
        },
        'PRODUCT_ITINERARY_ACTIVITY_INVALID',
      ],
    ];
    for (const [itinerary, code] of invalidCases) {
      expect(() =>
        Product.create(
          baseInput({ itinerary: itinerary as unknown as ProductItineraryInput }),
          'actor-1',
        ),
      ).toThrowError(expect.objectContaining({ code }));
    }

    const draft = Product.restore({
      ...Product.create(baseInput({ packages: [{ tier: 'budget' }] }), 'actor-1').toProps(),
      id: 'product-itinerary',
    });
    const withItinerary = Product.updateItinerary(
      draft.toProps(),
      baseItineraryInput(),
      'actor-2',
    ).toProps();
    expect(withItinerary.itinerary?.startEndType).toBe('starts_day_1');
    expect(withItinerary.updatedBy).toBe('actor-2');

    const preserved = Product.update(
      withItinerary,
      baseInput({ title: 'Updated Without Itinerary' }),
      'actor-3',
    ).toProps();
    expect(preserved.itinerary).toEqual(withItinerary.itinerary);

    const replaced = Product.update(
      withItinerary,
      baseInput({
        title: 'Updated With Itinerary',
        itinerary: {
          ...baseItineraryInput(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Replaced Day',
              tiers: {},
            },
          ],
        },
      }),
      'actor-3',
    ).toProps();
    expect(replaced.itinerary?.days[0]!.title).toBe('Replaced Day');
  });
});
