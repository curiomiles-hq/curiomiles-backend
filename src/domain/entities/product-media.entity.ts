import { DomainError } from '../errors/domain.error.js';

export const PRODUCT_MEDIA_VIEWPORTS = ['desktop', 'mobile'] as const;
export type ProductMediaViewportKey = (typeof PRODUCT_MEDIA_VIEWPORTS)[number];

export const PRODUCT_MEDIA_COVER_TYPES = ['single_image', 'image_carousel', 'video'] as const;
export type ProductMediaCoverType = (typeof PRODUCT_MEDIA_COVER_TYPES)[number];

export const PRODUCT_MEDIA_MAX_IMAGES = 30;
export const PRODUCT_MEDIA_MAX_CAROUSEL_IMAGES = 10;

export interface ProductMediaCover {
  type: ProductMediaCoverType;
  mediaIds: string[];
}

export interface ProductMediaViewportContent {
  items: string[];
  cover: ProductMediaCover | null;
}

export interface ProductMedia {
  desktop: ProductMediaViewportContent;
  mobile: ProductMediaViewportContent;
}

export interface ProductMediaCoverInput {
  type?: unknown;
  mediaIds?: unknown;
}

export interface ProductMediaViewportInput {
  items?: unknown;
  cover?: unknown;
}

export interface ProductMediaInput {
  desktop?: unknown;
  mobile?: unknown;
}

export function cloneProductMediaCover(cover: ProductMediaCover): ProductMediaCover {
  return { type: cover.type, mediaIds: [...cover.mediaIds] };
}

export function cloneProductMediaViewport(
  viewport: ProductMediaViewportContent,
): ProductMediaViewportContent {
  return {
    items: [...viewport.items],
    cover: viewport.cover ? cloneProductMediaCover(viewport.cover) : null,
  };
}

export function cloneProductMedia(media: ProductMedia): ProductMedia {
  return {
    desktop: cloneProductMediaViewport(media.desktop),
    mobile: cloneProductMediaViewport(media.mobile),
  };
}

function normalizeMediaIdList(
  value: unknown,
  label: string,
  maxCount: number,
  code: string,
): string[] {
  if (!Array.isArray(value)) {
    throw new DomainError(`${label} must be a list of media ids.`, code);
  }
  if (value.length > maxCount) {
    throw new DomainError(`${label} can have at most ${maxCount} entries.`, code);
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const raw of value) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (id.length < 1 || id.length > 100) {
      throw new DomainError(`${label} contains an invalid media id.`, code);
    }
    if (seen.has(id)) {
      throw new DomainError(`${label} contains a duplicate media item.`, code);
    }
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

function normalizeMediaCover(value: unknown, itemIds: string[], label: string): ProductMediaCover {
  if (value === null || value === undefined) {
    throw new DomainError(`Select a ${label.toLowerCase()} cover.`, 'PRODUCT_MEDIA_COVER_REQUIRED');
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(
      `The ${label.toLowerCase()} cover must be an object.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  const record = value as Record<string, unknown>;
  const type = typeof record.type === 'string' ? record.type.trim() : '';
  if (!(PRODUCT_MEDIA_COVER_TYPES as readonly string[]).includes(type)) {
    throw new DomainError(
      `${label} cover type must be single_image, image_carousel, or video.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  const mediaIds = normalizeMediaIdList(
    record.mediaIds,
    `${label} cover media`,
    PRODUCT_MEDIA_MAX_CAROUSEL_IMAGES,
    'PRODUCT_MEDIA_COVER_INVALID',
  );
  if (mediaIds.length === 0) {
    throw new DomainError(
      `Select at least one media item for the ${label.toLowerCase()} cover.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  if (type === 'video') {
    if (mediaIds.length !== 1) {
      throw new DomainError(
        `A ${label.toLowerCase()} video cover must reference exactly one video.`,
        'PRODUCT_MEDIA_COVER_INVALID',
      );
    }
    return { type, mediaIds };
  }
  const itemSet = new Set(itemIds);
  if (mediaIds.some((id) => !itemSet.has(id))) {
    throw new DomainError(
      `The ${label.toLowerCase()} cover must use images added to ${label.toLowerCase()}.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  if (type === 'single_image' && mediaIds.length !== 1) {
    throw new DomainError(
      `A single image ${label.toLowerCase()} cover must reference exactly one image.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  if (type === 'image_carousel' && mediaIds.length < 2) {
    throw new DomainError(
      `An image carousel ${label.toLowerCase()} cover needs at least two images.`,
      'PRODUCT_MEDIA_COVER_INVALID',
    );
  }
  return { type: type as ProductMediaCoverType, mediaIds };
}

function normalizeViewport(value: unknown, label: string): ProductMediaViewportContent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(
      `${label} media must be an object with images and a cover.`,
      'PRODUCT_MEDIA_INVALID',
    );
  }
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.items)) {
    throw new DomainError(`${label} images must be a list.`, 'PRODUCT_MEDIA_INVALID');
  }
  const items = normalizeMediaIdList(
    record.items,
    `${label} images`,
    PRODUCT_MEDIA_MAX_IMAGES,
    'PRODUCT_MEDIA_INVALID',
  );
  if (items.length === 0) {
    throw new DomainError(
      `Add at least one ${label.toLowerCase()} image.`,
      'PRODUCT_MEDIA_ITEMS_REQUIRED',
    );
  }
  const cover = normalizeMediaCover(record.cover, items, label);
  return { items, cover };
}

export function normalizeProductMedia(value: unknown): ProductMedia {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(
      'Product media must contain desktop and mobile media.',
      'PRODUCT_MEDIA_INVALID',
    );
  }
  const record = value as Record<string, unknown>;
  return {
    desktop: normalizeViewport(record.desktop, 'Desktop'),
    mobile: normalizeViewport(record.mobile, 'Mobile'),
  };
}
