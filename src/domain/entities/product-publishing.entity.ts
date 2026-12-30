import type { ProductPackageTier, ProductProps } from './product.entity.js';

export type ProductPublishingCheckKey =
  | 'product_details'
  | 'packages'
  | 'itinerary'
  | 'inclusions'
  | 'exclusions'
  | 'faqs'
  | 'desktop_images'
  | 'mobile_images'
  | 'desktop_cover'
  | 'mobile_cover';

export type ProductPublishingCheckStep = 1 | 2 | 3 | 4 | 5;

export interface ProductPublishingCheck {
  key: ProductPublishingCheckKey;
  label: string;
  step: ProductPublishingCheckStep;
  passed: boolean;
  message: string;
}

export interface ProductPublishingChecklist {
  ready: boolean;
  passed: number;
  total: number;
  checks: ProductPublishingCheck[];
}

const TIER_KEYS = ['budget', 'standard', 'premium'] as const;

const COVER_LABELS: Record<string, string> = {
  single_image: 'single image',
  image_carousel: 'image carousel',
  video: 'video',
};

export const PRODUCT_PUBLISHING_CHECK_ERROR_CODES: Record<ProductPublishingCheckKey, string> = {
  product_details: 'PRODUCT_DETAILS_INCOMPLETE',
  packages: 'PRODUCT_PACKAGES_REQUIRED',
  itinerary: 'PRODUCT_ITINERARY_REQUIRED',
  inclusions: 'PRODUCT_INCLUSIONS_REQUIRED',
  exclusions: 'PRODUCT_EXCLUSIONS_REQUIRED',
  faqs: 'PRODUCT_FAQ_REQUIRED',
  desktop_images: 'PRODUCT_MEDIA_ITEMS_REQUIRED',
  mobile_images: 'PRODUCT_MEDIA_ITEMS_REQUIRED',
  desktop_cover: 'PRODUCT_MEDIA_COVER_REQUIRED',
  mobile_cover: 'PRODUCT_MEDIA_COVER_REQUIRED',
};

function hasCompleteDetails(props: ProductProps): boolean {
  const basicsComplete =
    props.title.trim().length >= 2 &&
    props.title.trim().length <= 160 &&
    props.slug.trim().length >= 2 &&
    ['in_house', 'partner', 'dmc'].includes(props.operatedBy) &&
    ['public', 'internal'].includes(props.visibility) &&
    props.productCode.trim().length > 0 &&
    ['community', 'customised'].includes(props.productType) &&
    props.destinationIds.length > 0 &&
    props.destinationIds.includes(props.primaryDestinationId) &&
    Number.isInteger(props.minAge) &&
    Number.isInteger(props.maxAge) &&
    props.minAge >= 0 &&
    props.maxAge <= 120 &&
    props.minAge <= props.maxAge &&
    Number.isInteger(props.minGroupSize) &&
    Number.isInteger(props.maxGroupSize) &&
    props.minGroupSize >= 1 &&
    props.maxGroupSize <= 1000 &&
    props.minGroupSize <= props.maxGroupSize;
  if (!basicsComplete) return false;
  if (props.operatedBy === 'dmc') {
    return props.dmcName.trim().length > 0 && props.productLink.trim().length > 0;
  }
  return true;
}

interface InclusionSectionLike {
  sameForAll: boolean;
  tiers: Record<(typeof TIER_KEYS)[number], { items: string[] }>;
}

function inclusionItemCount(
  section: InclusionSectionLike | null | undefined,
  selectedTiers: ProductPackageTier[],
): number {
  if (!section || selectedTiers.length === 0) return 0;
  if (section.sameForAll) return section.tiers[selectedTiers[0]!].items.length;
  return selectedTiers.reduce((total, tier) => total + section.tiers[tier].items.length, 0);
}

function faqItemCount(
  section: ProductProps['inclusionExclusionFaq'],
  selectedTiers: ProductPackageTier[],
): number {
  if (!section || selectedTiers.length === 0) return 0;
  if (section.faqs.sameForAll) return section.faqs.tiers[selectedTiers[0]!].length;
  return selectedTiers.reduce((total, tier) => total + section.faqs.tiers[tier].length, 0);
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function evaluateProductPublishingChecks(props: ProductProps): ProductPublishingChecklist {
  const selectedTiers = TIER_KEYS.filter((tier) => props.packages.some((pkg) => pkg.tier === tier));
  const inclusionCount = inclusionItemCount(props.inclusionExclusionFaq?.inclusions, selectedTiers);
  const exclusionCount = inclusionItemCount(props.inclusionExclusionFaq?.exclusions, selectedTiers);
  const faqCount = faqItemCount(props.inclusionExclusionFaq, selectedTiers);

  const desktopItems = props.media?.desktop.items.length ?? 0;
  const mobileItems = props.media?.mobile.items.length ?? 0;
  const desktopCover = props.media?.desktop.cover ?? null;
  const mobileCover = props.media?.mobile.cover ?? null;
  const desktopCoverPassed = Boolean(
    desktopCover && desktopCover.mediaIds.length > 0 && desktopItems > 0,
  );
  const mobileCoverPassed = Boolean(
    mobileCover && mobileCover.mediaIds.length > 0 && mobileItems > 0,
  );

  const checks: ProductPublishingCheck[] = [
    {
      key: 'product_details',
      label: 'Product Details',
      step: 1,
      passed: hasCompleteDetails(props),
      message: hasCompleteDetails(props)
        ? 'Required product details are complete.'
        : 'Complete the required product details.',
    },
    {
      key: 'packages',
      label: 'Packages',
      step: 2,
      passed: props.packages.length > 0,
      message:
        props.packages.length > 0
          ? `${plural(props.packages.length, 'package tier', 'package tiers')} configured.`
          : 'Add at least one package tier.',
    },
    {
      key: 'itinerary',
      label: 'Itinerary',
      step: 3,
      passed: Boolean(props.itinerary && props.itinerary.days.length > 0),
      message:
        props.itinerary && props.itinerary.days.length > 0
          ? `Itinerary saved with ${plural(props.itinerary.days.length, 'day', 'days')}.`
          : 'Save an itinerary with at least one day.',
    },
    {
      key: 'inclusions',
      label: 'Inclusions',
      step: 4,
      passed: inclusionCount > 0,
      message:
        inclusionCount > 0
          ? `${plural(inclusionCount, 'inclusion', 'inclusions')} added.`
          : 'Add at least one inclusion.',
    },
    {
      key: 'exclusions',
      label: 'Exclusions',
      step: 4,
      passed: exclusionCount > 0,
      message:
        exclusionCount > 0
          ? `${plural(exclusionCount, 'exclusion', 'exclusions')} added.`
          : 'Add at least one exclusion.',
    },
    {
      key: 'faqs',
      label: 'FAQs',
      step: 4,
      passed: faqCount > 0,
      message: faqCount > 0 ? `${plural(faqCount, 'FAQ', 'FAQs')} added.` : 'Add at least one FAQ.',
    },
    {
      key: 'desktop_images',
      label: 'Desktop Images',
      step: 5,
      passed: desktopItems > 0,
      message:
        desktopItems > 0
          ? `${plural(desktopItems, 'desktop image', 'desktop images')} added.`
          : 'Add at least one desktop image.',
    },
    {
      key: 'mobile_images',
      label: 'Mobile Images',
      step: 5,
      passed: mobileItems > 0,
      message:
        mobileItems > 0
          ? `${plural(mobileItems, 'mobile image', 'mobile images')} added.`
          : 'Add at least one mobile image.',
    },
    {
      key: 'desktop_cover',
      label: 'Desktop Cover',
      step: 5,
      passed: desktopCoverPassed,
      message:
        desktopCoverPassed && desktopCover
          ? `Desktop cover selected: ${COVER_LABELS[desktopCover.type] ?? desktopCover.type} cover.`
          : 'Select a desktop cover.',
    },
    {
      key: 'mobile_cover',
      label: 'Mobile Cover',
      step: 5,
      passed: mobileCoverPassed,
      message:
        mobileCoverPassed && mobileCover
          ? `Mobile cover selected: ${COVER_LABELS[mobileCover.type] ?? mobileCover.type} cover.`
          : 'Select a mobile cover.',
    },
  ];

  const passed = checks.filter((check) => check.passed).length;
  return {
    ready: passed === checks.length,
    passed,
    total: checks.length,
    checks,
  };
}
