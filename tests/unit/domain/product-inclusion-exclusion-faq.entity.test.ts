import { describe, expect, it } from 'vitest';
import { Product } from '../../../src/domain/entities/product.entity.js';
import {
  cloneProductInclusionExclusionFaq,
  normalizeProductInclusionExclusionFaq,
  type ProductInclusionExclusionFaqInput,
} from '../../../src/domain/entities/product-inclusion-exclusion-faq.entity.js';

function baseFaqInput(): ProductInclusionExclusionFaqInput {
  return {
    inclusions: {
      sameForAll: false,
      tiers: {
        budget: { items: ['Breakfast'], specialNotes: [] },
        standard: { items: ['Breakfast', 'Wi-Fi'], specialNotes: [] },
        premium: { items: [], specialNotes: [] },
      },
    },
    exclusions: {
      sameForAll: false,
      tiers: {
        budget: { items: ['Flights'], specialNotes: [] },
        standard: { items: [], specialNotes: [] },
        premium: { items: [], specialNotes: [] },
      },
    },
    faqs: {
      sameForAll: false,
      tiers: {
        budget: [{ question: 'Q1?', answer: 'A1.' }],
        standard: [],
        premium: [{ question: 'Q3?', answer: 'A3.' }],
      },
    },
  };
}

describe('Product inclusion, exclusion, and FAQ normalization (BR-033)', () => {
  it('defaults empty sections and mirrors budget content when sameForAll is on', () => {
    const empty = normalizeProductInclusionExclusionFaq({});
    expect(empty).toEqual({
      inclusions: {
        sameForAll: false,
        tiers: {
          budget: { items: [], specialNotes: [] },
          standard: { items: [], specialNotes: [] },
          premium: { items: [], specialNotes: [] },
        },
      },
      exclusions: {
        sameForAll: false,
        tiers: {
          budget: { items: [], specialNotes: [] },
          standard: { items: [], specialNotes: [] },
          premium: { items: [], specialNotes: [] },
        },
      },
      faqs: {
        sameForAll: false,
        tiers: { budget: [], standard: [], premium: [] },
      },
    });

    const shared = normalizeProductInclusionExclusionFaq({
      inclusions: {
        sameForAll: true,
        tiers: {
          budget: {
            items: [' Breakfast ', 'Airport transfer'],
            specialNotes: [{ heading: ' Dates ', summary: ' Valid on select dates. ' }],
          },
          standard: { items: ['Ignored'], specialNotes: [] },
          premium: { items: [], specialNotes: [] },
        },
      },
      exclusions: {
        sameForAll: true,
        tiers: {
          budget: { items: ['Flights'], specialNotes: [] },
          standard: { items: ['Standard only'], specialNotes: [] },
        },
      },
      faqs: {
        sameForAll: true,
        tiers: {
          budget: [{ question: ' Shared Q? ', answer: ' Shared A. ' }],
          standard: [{ question: 'Ignored?', answer: 'Ignored.' }],
          premium: [],
        },
      },
    });

    const expectedInclusion = {
      items: ['Breakfast', 'Airport transfer'],
      specialNotes: [{ heading: 'Dates', summary: 'Valid on select dates.' }],
    };
    expect(shared.inclusions.tiers).toEqual({
      budget: expectedInclusion,
      standard: expectedInclusion,
      premium: expectedInclusion,
    });
    expect(shared.exclusions.tiers).toEqual({
      budget: { items: ['Flights'], specialNotes: [] },
      standard: { items: ['Flights'], specialNotes: [] },
      premium: { items: ['Flights'], specialNotes: [] },
    });
    expect(shared.faqs.tiers).toEqual({
      budget: [{ question: 'Shared Q?', answer: 'Shared A.' }],
      standard: [{ question: 'Shared Q?', answer: 'Shared A.' }],
      premium: [{ question: 'Shared Q?', answer: 'Shared A.' }],
    });
  });

  it('preserves independent per-tier content and order when sameForAll is off', () => {
    const normalized = normalizeProductInclusionExclusionFaq(baseFaqInput());
    expect(normalized.inclusions.tiers.budget.items).toEqual(['Breakfast']);
    expect(normalized.inclusions.tiers.standard.items).toEqual(['Breakfast', 'Wi-Fi']);
    expect(normalized.inclusions.tiers.premium.items).toEqual([]);
    expect(normalized.exclusions.tiers.budget.items).toEqual(['Flights']);
    expect(normalized.exclusions.tiers.standard.items).toEqual([]);
    expect(normalized.faqs.tiers).toEqual({
      budget: [{ question: 'Q1?', answer: 'A1.' }],
      standard: [],
      premium: [{ question: 'Q3?', answer: 'A3.' }],
    });

    const clone = cloneProductInclusionExclusionFaq(normalized);
    clone.inclusions.tiers.budget.items.push('Mutated');
    clone.faqs.tiers.budget[0]!.question = 'Changed?';
    expect(normalized.inclusions.tiers.budget.items).toEqual(['Breakfast']);
    expect(normalized.faqs.tiers.budget[0]!.question).toBe('Q1?');
  });

  it('validates sections, items, special notes, and FAQs', () => {
    const cases: Array<[unknown, string]> = [
      [null, 'PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID'],
      [{ inclusions: 'bad' }, 'PRODUCT_INCLUSION_INVALID'],
      [{ inclusions: { sameForAll: 'yes' } }, 'PRODUCT_INCLUSION_INVALID'],
      [{ inclusions: { tiers: { budget: { items: [''] } } } }, 'PRODUCT_INCLUSION_INVALID'],
      [
        { inclusions: { tiers: { budget: { items: ['x'.repeat(301)] } } } },
        'PRODUCT_INCLUSION_INVALID',
      ],
      [
        {
          inclusions: {
            tiers: { budget: { specialNotes: [{ heading: '', summary: 'Summary' }] } },
          },
        },
        'PRODUCT_INCLUSION_INVALID',
      ],
      [
        {
          inclusions: {
            tiers: { budget: { specialNotes: [{ heading: 'Heading', summary: '' }] } },
          },
        },
        'PRODUCT_INCLUSION_INVALID',
      ],
      [{ exclusions: { tiers: { budget: { items: [''] } } } }, 'PRODUCT_EXCLUSION_INVALID'],
      [{ faqs: { sameForAll: 'yes' } }, 'PRODUCT_FAQ_INVALID'],
      [
        { faqs: { tiers: { budget: [{ question: 'Question?', answer: '' }] } } },
        'PRODUCT_FAQ_INVALID',
      ],
      [
        { faqs: { tiers: { premium: [{ question: '', answer: 'Answer' }] } } },
        'PRODUCT_FAQ_INVALID',
      ],
    ];
    for (const [value, code] of cases) {
      expect(() => normalizeProductInclusionExclusionFaq(value)).toThrowError(
        expect.objectContaining({ code }),
      );
    }
  });

  it('stores, updates, and preserves inclusion/exclusion/FAQ content on Product', () => {
    const input = {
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
    const created = Product.restore({
      ...Product.create(input, 'actor-1').toProps(),
      id: 'product-1',
    });
    expect(created.toProps().inclusionExclusionFaq).toBeNull();

    const updated = Product.updateInclusionExclusionFaq(
      created.toProps(),
      baseFaqInput(),
      'actor-2',
    ).toProps();
    expect(updated.inclusionExclusionFaq?.inclusions.tiers.standard.items).toEqual([
      'Breakfast',
      'Wi-Fi',
    ]);
    expect(updated.updatedBy).toBe('actor-2');

    const preserved = Product.update(
      updated,
      { ...input, title: 'Updated title' },
      'actor-3',
    ).toProps();
    expect(preserved.inclusionExclusionFaq).toEqual(updated.inclusionExclusionFaq);

    const replaced = Product.update(
      updated,
      {
        ...input,
        title: 'Updated title',
        inclusionExclusionFaq: {
          inclusions: { sameForAll: false, tiers: { budget: { items: ['New inclusion'] } } },
        },
      },
      'actor-3',
    ).toProps();
    expect(replaced.inclusionExclusionFaq?.inclusions.tiers.budget.items).toEqual([
      'New inclusion',
    ]);
  });
});
