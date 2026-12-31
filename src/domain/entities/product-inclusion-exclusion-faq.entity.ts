import { DomainError } from '../errors/domain.error.js';
import type { ProductPackageTier } from './product.entity.js';

export const PRODUCT_INCLUSION_EXCLUSION_FAQ_TIERS: readonly ProductPackageTier[] = [
  'budget',
  'standard',
  'premium',
];

export interface ProductSpecialNote {
  heading: string;
  summary: string;
}

export interface ProductInclusionContent {
  items: string[];
  specialNotes: ProductSpecialNote[];
}

export interface ProductInclusionSection {
  sameForAll: boolean;
  tiers: Record<ProductPackageTier, ProductInclusionContent>;
}

export interface ProductFaqItem {
  question: string;
  answer: string;
}

export interface ProductFaqSection {
  sameForAll: boolean;
  tiers: Record<ProductPackageTier, ProductFaqItem[]>;
}

export interface ProductInclusionExclusionFaq {
  inclusions: ProductInclusionSection;
  exclusions: ProductInclusionSection;
  faqs: ProductFaqSection;
}

export interface ProductSpecialNoteInput {
  heading?: string;
  summary?: string;
}

export interface ProductInclusionContentInput {
  items?: string[];
  specialNotes?: ProductSpecialNoteInput[];
}

export interface ProductInclusionSectionInput {
  sameForAll?: boolean;
  tiers?: Partial<Record<ProductPackageTier, ProductInclusionContentInput>>;
}

export interface ProductFaqItemInput {
  question?: string;
  answer?: string;
}

export interface ProductFaqSectionInput {
  sameForAll?: boolean;
  tiers?: Partial<Record<ProductPackageTier, ProductFaqItemInput[]>>;
}

export interface ProductInclusionExclusionFaqInput {
  inclusions?: ProductInclusionSectionInput;
  exclusions?: ProductInclusionSectionInput;
  faqs?: ProductFaqSectionInput;
}

export function emptyInclusionContent(): ProductInclusionContent {
  return { items: [], specialNotes: [] };
}

function emptyInclusionSection(): ProductInclusionSection {
  return {
    sameForAll: false,
    tiers: {
      budget: emptyInclusionContent(),
      standard: emptyInclusionContent(),
      premium: emptyInclusionContent(),
    },
  };
}

function emptyFaqSection(): ProductFaqSection {
  return {
    sameForAll: false,
    tiers: {
      budget: [],
      standard: [],
      premium: [],
    },
  };
}

export function emptyProductInclusionExclusionFaq(): ProductInclusionExclusionFaq {
  return {
    inclusions: emptyInclusionSection(),
    exclusions: emptyInclusionSection(),
    faqs: emptyFaqSection(),
  };
}

function cloneInclusionContent(content: ProductInclusionContent): ProductInclusionContent {
  return {
    items: [...content.items],
    specialNotes: content.specialNotes.map((note) => ({ ...note })),
  };
}

export function cloneProductInclusionExclusionFaq(
  value: ProductInclusionExclusionFaq,
): ProductInclusionExclusionFaq {
  return {
    inclusions: {
      sameForAll: value.inclusions.sameForAll,
      tiers: {
        budget: cloneInclusionContent(value.inclusions.tiers.budget),
        standard: cloneInclusionContent(value.inclusions.tiers.standard),
        premium: cloneInclusionContent(value.inclusions.tiers.premium),
      },
    },
    exclusions: {
      sameForAll: value.exclusions.sameForAll,
      tiers: {
        budget: cloneInclusionContent(value.exclusions.tiers.budget),
        standard: cloneInclusionContent(value.exclusions.tiers.standard),
        premium: cloneInclusionContent(value.exclusions.tiers.premium),
      },
    },
    faqs: {
      sameForAll: value.faqs.sameForAll,
      tiers: {
        budget: value.faqs.tiers.budget.map((faq) => ({ ...faq })),
        standard: value.faqs.tiers.standard.map((faq) => ({ ...faq })),
        premium: value.faqs.tiers.premium.map((faq) => ({ ...faq })),
      },
    },
  };
}

function normalizeStringList(
  value: unknown,
  maxCount: number,
  maxLength: number,
  code: string,
  label: string,
): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new DomainError(`${label} must be a list.`, code);
  }
  if (value.length > maxCount) {
    throw new DomainError(`${label} can have at most ${maxCount} items.`, code);
  }
  return value.map((raw) => {
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (text.length < 1 || text.length > maxLength) {
      throw new DomainError(
        `${label} entries must be between 1 and ${maxLength} characters.`,
        code,
      );
    }
    return text;
  });
}

function normalizeSpecialNotes(value: unknown, code: string, label: string): ProductSpecialNote[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new DomainError(`${label} special notes must be a list.`, code);
  }
  if (value.length > 20) {
    throw new DomainError(`${label} can have at most 20 special notes.`, code);
  }
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new DomainError(`${label} special notes need a heading and summary.`, code);
    }
    const record = raw as Record<string, unknown>;
    const heading = typeof record.heading === 'string' ? record.heading.trim() : '';
    const summary = typeof record.summary === 'string' ? record.summary.trim() : '';
    if (heading.length < 1 || heading.length > 160) {
      throw new DomainError(
        `${label} special note heading is required (max 160 characters).`,
        code,
      );
    }
    if (summary.length < 1 || summary.length > 1000) {
      throw new DomainError(
        `${label} special note summary is required (max 1000 characters).`,
        code,
      );
    }
    return { heading, summary };
  });
}

function normalizeInclusionContent(
  value: unknown,
  code: string,
  label: string,
): ProductInclusionContent {
  if (value === undefined || value === null) return emptyInclusionContent();
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(`${label} content must be an object.`, code);
  }
  const record = value as Record<string, unknown>;
  return {
    items: normalizeStringList(record.items, 50, 300, code, label),
    specialNotes: normalizeSpecialNotes(record.specialNotes, code, label),
  };
}

function normalizeInclusionSection(
  value: unknown,
  code: string,
  label: string,
): ProductInclusionSection {
  if (value === undefined || value === null) return emptyInclusionSection();
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(`${label} must be an object.`, code);
  }
  const record = value as Record<string, unknown>;
  const sameForAll = record.sameForAll === undefined ? false : record.sameForAll;
  if (typeof sameForAll !== 'boolean') {
    throw new DomainError(`${label} same-for-all toggle must be true or false.`, code);
  }
  if (
    record.tiers !== undefined &&
    record.tiers !== null &&
    (typeof record.tiers !== 'object' || Array.isArray(record.tiers))
  ) {
    throw new DomainError(`${label} tiers must be an object.`, code);
  }
  const rawTiers = (record.tiers ?? {}) as Record<string, unknown>;
  const tiers: Record<ProductPackageTier, ProductInclusionContent> = {
    budget: normalizeInclusionContent(rawTiers.budget, code, label),
    standard: normalizeInclusionContent(rawTiers.standard, code, label),
    premium: normalizeInclusionContent(rawTiers.premium, code, label),
  };
  if (sameForAll) {
    const shared = cloneInclusionContent(tiers.budget);
    tiers.standard = cloneInclusionContent(shared);
    tiers.premium = cloneInclusionContent(shared);
  }
  return { sameForAll, tiers };
}

function normalizeFaqList(value: unknown): ProductFaqItem[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new DomainError('FAQs must be a list.', 'PRODUCT_FAQ_INVALID');
  }
  if (value.length > 50) {
    throw new DomainError('FAQs can have at most 50 entries.', 'PRODUCT_FAQ_INVALID');
  }
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new DomainError('Each FAQ needs a question and answer.', 'PRODUCT_FAQ_INVALID');
    }
    const record = raw as Record<string, unknown>;
    const question = typeof record.question === 'string' ? record.question.trim() : '';
    const answer = typeof record.answer === 'string' ? record.answer.trim() : '';
    if (question.length < 1 || question.length > 300) {
      throw new DomainError(
        'FAQ question is required (max 300 characters).',
        'PRODUCT_FAQ_INVALID',
      );
    }
    if (answer.length < 1 || answer.length > 2000) {
      throw new DomainError('FAQ answer is required (max 2000 characters).', 'PRODUCT_FAQ_INVALID');
    }
    return { question, answer };
  });
}

function normalizeFaqSection(value: unknown): ProductFaqSection {
  if (value === undefined || value === null) return emptyFaqSection();
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError('FAQs must be an object.', 'PRODUCT_FAQ_INVALID');
  }
  const record = value as Record<string, unknown>;
  const sameForAll = record.sameForAll === undefined ? false : record.sameForAll;
  if (typeof sameForAll !== 'boolean') {
    throw new DomainError('FAQ same-for-all toggle must be true or false.', 'PRODUCT_FAQ_INVALID');
  }
  if (
    record.tiers !== undefined &&
    record.tiers !== null &&
    (typeof record.tiers !== 'object' || Array.isArray(record.tiers))
  ) {
    throw new DomainError('FAQ tiers must be an object.', 'PRODUCT_FAQ_INVALID');
  }
  const rawTiers = (record.tiers ?? {}) as Record<string, unknown>;
  const tiers: Record<ProductPackageTier, ProductFaqItem[]> = {
    budget: normalizeFaqList(rawTiers.budget),
    standard: normalizeFaqList(rawTiers.standard),
    premium: normalizeFaqList(rawTiers.premium),
  };
  if (sameForAll) {
    const shared = tiers.budget.map((faq) => ({ ...faq }));
    tiers.standard = shared.map((faq) => ({ ...faq }));
    tiers.premium = shared.map((faq) => ({ ...faq }));
  }
  return { sameForAll, tiers };
}

export function normalizeProductInclusionExclusionFaq(
  value: unknown,
): ProductInclusionExclusionFaq {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(
      'Inclusions, exclusions, and FAQs must be an object.',
      'PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID',
    );
  }
  const record = value as Record<string, unknown>;
  return {
    inclusions: normalizeInclusionSection(
      record.inclusions,
      'PRODUCT_INCLUSION_INVALID',
      'Inclusions',
    ),
    exclusions: normalizeInclusionSection(
      record.exclusions,
      'PRODUCT_EXCLUSION_INVALID',
      'Exclusions',
    ),
    faqs: normalizeFaqSection(record.faqs),
  };
}
