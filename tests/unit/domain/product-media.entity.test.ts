import { describe, expect, it } from 'vitest';
import { Product } from '../../../src/domain/entities/product.entity.js';
import {
  cloneProductMedia,
  normalizeProductMedia,
  type ProductMediaInput,
} from '../../../src/domain/entities/product-media.entity.js';

const IMAGE_IDS = ['desktop-1', 'desktop-2', 'desktop-3'];
const MOBILE_IDS = ['mobile-1', 'mobile-2'];
const VIDEO_ID = 'video-1';

function baseMediaInput(): ProductMediaInput {
  return {
    desktop: {
      items: IMAGE_IDS,
      cover: { type: 'single_image', mediaIds: ['desktop-1'] },
    },
    mobile: {
      items: MOBILE_IDS,
      cover: { type: 'video', mediaIds: [VIDEO_ID] },
    },
  };
}

describe('Product media normalization (BR-034)', () => {
  it('normalizes desktop and mobile images with single, carousel, and video covers', () => {
    const normalized = normalizeProductMedia({
      desktop: {
        items: [' desktop-1 ', 'desktop-2', 'desktop-3'],
        cover: { type: 'image_carousel', mediaIds: ['desktop-2', 'desktop-1'] },
      },
      mobile: {
        items: ['mobile-1', 'mobile-2'],
        cover: { type: 'video', mediaIds: ['video-1'] },
      },
    });
    expect(normalized).toEqual({
      desktop: {
        items: ['desktop-1', 'desktop-2', 'desktop-3'],
        cover: { type: 'image_carousel', mediaIds: ['desktop-2', 'desktop-1'] },
      },
      mobile: {
        items: ['mobile-1', 'mobile-2'],
        cover: { type: 'video', mediaIds: ['video-1'] },
      },
    });

    const cloned = cloneProductMedia(normalized);
    cloned.desktop.items.push('desktop-4');
    cloned.desktop.cover?.mediaIds.push('desktop-3');
    expect(normalized.desktop.items).toEqual(['desktop-1', 'desktop-2', 'desktop-3']);
    expect(normalized.desktop.cover?.mediaIds).toEqual(['desktop-2', 'desktop-1']);
  });

  it('validates missing viewports, empty images, duplicates, and item limits', () => {
    const cases: Array<[unknown, string]> = [
      [null, 'PRODUCT_MEDIA_INVALID'],
      [{}, 'PRODUCT_MEDIA_INVALID'],
      [{ desktop: 'bad', mobile: baseMediaInput().mobile }, 'PRODUCT_MEDIA_INVALID'],
      [
        { desktop: { items: 'bad', cover: null }, mobile: baseMediaInput().mobile },
        'PRODUCT_MEDIA_INVALID',
      ],
      [
        {
          desktop: { items: ['desktop-1', 'desktop-1'], cover: null },
          mobile: baseMediaInput().mobile,
        },
        'PRODUCT_MEDIA_INVALID',
      ],
      [
        {
          desktop: {
            items: Array.from({ length: 31 }, (_, index) => `image-${index}`),
            cover: { type: 'single_image', mediaIds: ['image-0'] },
          },
          mobile: baseMediaInput().mobile,
        },
        'PRODUCT_MEDIA_INVALID',
      ],
      [
        { desktop: { items: [], cover: null }, mobile: baseMediaInput().mobile },
        'PRODUCT_MEDIA_ITEMS_REQUIRED',
      ],
      [
        { desktop: baseMediaInput().desktop, mobile: { items: [], cover: null } },
        'PRODUCT_MEDIA_ITEMS_REQUIRED',
      ],
    ];
    for (const [value, code] of cases) {
      expect(() => normalizeProductMedia(value)).toThrowError(expect.objectContaining({ code }));
    }
  });

  it('validates required covers and single, carousel, and video cover rules', () => {
    const withDesktop = (desktop: unknown) => ({
      desktop,
      mobile: baseMediaInput().mobile,
    });
    const cases: Array<[unknown, string]> = [
      [withDesktop({ items: IMAGE_IDS, cover: null }), 'PRODUCT_MEDIA_COVER_REQUIRED'],
      [withDesktop({ items: IMAGE_IDS }), 'PRODUCT_MEDIA_COVER_REQUIRED'],
      [
        withDesktop({ items: IMAGE_IDS, cover: { type: 'gif', mediaIds: ['desktop-1'] } }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({ items: IMAGE_IDS, cover: { type: 'single_image', mediaIds: 'desktop-1' } }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({ items: IMAGE_IDS, cover: { type: 'single_image', mediaIds: [] } }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'single_image', mediaIds: ['desktop-1', 'desktop-2'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'single_image', mediaIds: ['not-in-items'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'image_carousel', mediaIds: ['desktop-1'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'image_carousel', mediaIds: ['desktop-1', 'not-in-items'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: {
            type: 'image_carousel',
            mediaIds: Array.from({ length: 11 }, (_, index) => `image-${index}`),
          },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'video', mediaIds: ['video-1', 'video-2'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'video', mediaIds: ['video-1', 'video-1'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        withDesktop({
          items: IMAGE_IDS,
          cover: { type: 'single_image', mediaIds: ['desktop-1', 'desktop-1'] },
        }),
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
    ];
    for (const [value, code] of cases) {
      expect(() => normalizeProductMedia(value)).toThrowError(expect.objectContaining({ code }));
    }
  });

  it('stores, updates, preserves, and replaces media on Product', () => {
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
    expect(created.toProps().media).toBeNull();

    const updated = Product.updateMedia(created.toProps(), baseMediaInput(), 'actor-2').toProps();
    expect(updated.media?.desktop.cover).toEqual({
      type: 'single_image',
      mediaIds: ['desktop-1'],
    });
    expect(updated.media?.mobile.cover).toEqual({ type: 'video', mediaIds: ['video-1'] });
    expect(updated.updatedBy).toBe('actor-2');

    const preserved = Product.update(
      updated,
      { ...input, title: 'Updated title' },
      'actor-3',
    ).toProps();
    expect(preserved.media).toEqual(updated.media);

    const replaced = Product.update(
      updated,
      {
        ...input,
        title: 'Updated title',
        media: {
          desktop: {
            items: ['desktop-1', 'desktop-2'],
            cover: { type: 'image_carousel', mediaIds: ['desktop-1', 'desktop-2'] },
          },
          mobile: {
            items: ['mobile-1'],
            cover: { type: 'single_image', mediaIds: ['mobile-1'] },
          },
        },
      },
      'actor-3',
    ).toProps();
    expect(replaced.media?.desktop.cover?.type).toBe('image_carousel');
    expect(replaced.media?.mobile.items).toEqual(['mobile-1']);
  });
});
