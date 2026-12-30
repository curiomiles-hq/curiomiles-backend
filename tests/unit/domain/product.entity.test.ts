import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIBE_TITLE,
  Product,
  type ProductInput,
} from '../../../src/domain/entities/product.entity.js';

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
    const published = Product.publish(packaged, 'actor-3').toProps();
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

    expect(() => Product.create(baseInput({ packages: [] }), 'actor-1')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_PACKAGES_REQUIRED' }),
    );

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

    expect(() => Product.updatePackages(updatedPackages, [], 'actor-3')).toThrowError(
      expect.objectContaining({ code: 'PRODUCT_PACKAGES_REQUIRED' }),
    );
  });
});
