import { describe, expect, it } from 'vitest';
import { Product } from '../../../src/domain/entities/product.entity.js';
import { evaluateProductPublishingChecks } from '../../../src/domain/entities/product-publishing.entity.js';

const BASE_INPUT = {
  title: 'Kasauli Weekend Escape',
  slug: 'kasauli-weekend-escape',
  operatedBy: 'in_house',
  visibility: 'public',
  productCode: 'CM-KASAULI-01',
  productType: 'community',
  destinationIds: ['dest-1'],
  primaryDestinationId: 'dest-1',
  minAge: 18,
  maxAge: 60,
  minGroupSize: 2,
  maxGroupSize: 12,
};

const ITINERARY = {
  startEndType: 'starts_day_1',
  days: [
    {
      kind: 'day',
      dayNumber: 1,
      title: 'Arrival',
      tiers: { budget: { items: [] }, standard: { items: [] }, premium: { items: [] } },
    },
  ],
};

const CONTENT = {
  inclusions: { sameForAll: true, tiers: { budget: { items: ['Breakfast'] } } },
  exclusions: { sameForAll: true, tiers: { budget: { items: ['Flights'] } } },
  faqs: {
    sameForAll: true,
    tiers: { budget: [{ question: 'Included meals?', answer: 'Breakfast.' }] },
  },
};

const MEDIA = {
  desktop: {
    items: ['image-1'],
    cover: { type: 'single_image', mediaIds: ['image-1'] },
  },
  mobile: {
    items: ['image-2', 'image-3'],
    cover: { type: 'image_carousel', mediaIds: ['image-2', 'image-3'] },
  },
};

describe('Product publishing checks (BR-035)', () => {
  it('reports each incomplete step in order and becomes ready when all data exists', () => {
    let props = Product.create(BASE_INPUT, 'actor').toProps();
    let checklist = evaluateProductPublishingChecks(props);
    expect(checklist.ready).toBe(false);
    expect(checklist.total).toBe(10);
    expect(checklist.passed).toBe(1);
    expect(checklist.checks.map((check) => [check.key, check.step, check.passed])).toEqual([
      ['product_details', 1, true],
      ['packages', 2, false],
      ['itinerary', 3, false],
      ['inclusions', 4, false],
      ['exclusions', 4, false],
      ['faqs', 4, false],
      ['desktop_images', 5, false],
      ['mobile_images', 5, false],
      ['desktop_cover', 5, false],
      ['mobile_cover', 5, false],
    ]);

    props = Product.updatePackages(props, [{ tier: 'budget' }], 'actor').toProps();
    expect(evaluateProductPublishingChecks(props).passed).toBe(2);

    props = Product.updateItinerary(props, ITINERARY, 'actor').toProps();
    expect(evaluateProductPublishingChecks(props).passed).toBe(3);

    props = Product.updateInclusionExclusionFaq(
      props,
      {
        inclusions: CONTENT.inclusions,
        exclusions: { sameForAll: false, tiers: { budget: { items: ['Flights'] } } },
        faqs: { sameForAll: false, tiers: { budget: CONTENT.faqs.tiers.budget } },
      },
      'actor',
    ).toProps();
    const contentChecklist = evaluateProductPublishingChecks(props);
    expect(contentChecklist.passed).toBe(6);
    expect(contentChecklist.checks.find((check) => check.key === 'inclusions')?.message).toBe(
      '1 inclusion added.',
    );
    expect(contentChecklist.checks.find((check) => check.key === 'faqs')?.message).toBe(
      '1 FAQ added.',
    );

    props = Product.updateMedia(props, MEDIA, 'actor').toProps();
    checklist = evaluateProductPublishingChecks(props);
    expect(checklist.ready).toBe(true);
    expect(checklist.passed).toBe(10);
    expect(checklist.checks.find((check) => check.key === 'desktop_cover')?.message).toBe(
      'Desktop cover selected: single image cover.',
    );
    expect(checklist.checks.find((check) => check.key === 'mobile_cover')?.message).toBe(
      'Mobile cover selected: image carousel cover.',
    );
  });

  it('counts shared and per-tier content without double-counting shared tiers', () => {
    const props = Product.create(
      {
        ...BASE_INPUT,
        packages: [{ tier: 'budget' }, { tier: 'standard' }, { tier: 'premium' }],
        itinerary: ITINERARY,
        inclusionExclusionFaq: {
          inclusions: {
            sameForAll: false,
            tiers: {
              budget: { items: ['A', 'B'] },
              standard: { items: ['C'] },
              premium: { items: [] },
            },
          },
          exclusions: {
            sameForAll: true,
            tiers: {
              budget: { items: ['X', 'Y'] },
              standard: { items: [] },
              premium: { items: [] },
            },
          },
          faqs: {
            sameForAll: false,
            tiers: {
              budget: [{ question: 'Q1?', answer: 'A1.' }],
              standard: [],
              premium: [{ question: 'Q2?', answer: 'A2.' }],
            },
          },
        },
        media: MEDIA,
      },
      'actor',
    ).toProps();
    const checklist = evaluateProductPublishingChecks(props);
    expect(checklist.ready).toBe(true);
    expect(checklist.checks.find((check) => check.key === 'inclusions')?.message).toBe(
      '3 inclusions added.',
    );
    expect(checklist.checks.find((check) => check.key === 'exclusions')?.message).toBe(
      '2 exclusions added.',
    );
    expect(checklist.checks.find((check) => check.key === 'faqs')?.message).toBe('2 FAQs added.');

    const budgetOnly = Product.create(
      {
        ...BASE_INPUT,
        packages: [{ tier: 'budget' }],
        itinerary: ITINERARY,
        inclusionExclusionFaq: {
          inclusions: {
            sameForAll: false,
            tiers: {
              budget: { items: ['A', 'B'] },
              standard: { items: ['Hidden C'] },
              premium: { items: ['Hidden D'] },
            },
          },
          exclusions: {
            sameForAll: true,
            tiers: {
              budget: { items: ['X', 'Y'] },
              standard: { items: [] },
              premium: { items: [] },
            },
          },
          faqs: {
            sameForAll: false,
            tiers: {
              budget: [{ question: 'Q1?', answer: 'A1.' }],
              standard: [{ question: 'Hidden?', answer: 'Hidden.' }],
              premium: [],
            },
          },
        },
        media: MEDIA,
      },
      'actor',
    ).toProps();
    const budgetChecklist = evaluateProductPublishingChecks(budgetOnly);
    expect(budgetChecklist.ready).toBe(true);
    expect(budgetChecklist.checks.find((check) => check.key === 'inclusions')?.message).toBe(
      '2 inclusions added.',
    );
    expect(budgetChecklist.checks.find((check) => check.key === 'exclusions')?.message).toBe(
      '2 exclusions added.',
    );
    expect(budgetChecklist.checks.find((check) => check.key === 'faqs')?.message).toBe(
      '1 FAQ added.',
    );
  });
});
