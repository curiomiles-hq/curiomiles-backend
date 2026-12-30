import { describe, expect, it } from 'vitest';
import {
  MEDIA_EXTENSIONS,
  MediaAsset,
  buildMediaFolderKeyPrefix,
  buildMediaObjectKey,
  mediaTypeForMimeType,
} from '../../../src/domain/entities/media-asset.entity.js';
import { MediaFolder } from '../../../src/domain/entities/media-folder.entity.js';
import {
  detectImageMimeType,
  detectMediaType,
  detectVideoMimeType,
} from '../../../src/domain/services/media-type.js';

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const GIF_BYTES = new TextEncoder().encode('GIF89a-data');
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const MP4_BYTES = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
]);
const MOV_BYTES = new Uint8Array([
  0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20, 0x00, 0x00, 0x00, 0x00,
]);
const WEBM_BYTES = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, ...new TextEncoder().encode('webm')]);

describe('MediaFolder entity', () => {
  it('normalizes names, derives a lowercase key, and starts with an empty id (BR-025)', () => {
    const folder = MediaFolder.create(
      { name: '  Stay Photos ', description: '  Rooms ' },
      'actor-1',
    );
    expect(folder.id).toBe('');
    expect(folder.toProps()).toMatchObject({
      name: 'Stay Photos',
      nameKey: 'stay photos',
      description: 'Rooms',
      createdBy: 'actor-1',
    });
  });

  it('validates folder name and description limits (BR-025)', () => {
    expect(() => MediaFolder.create({ name: '   ' }, 'actor')).toThrowError(
      /Folder name must be between 1 and 80/,
    );
    expect(() => MediaFolder.create({ name: 'x'.repeat(81) }, 'actor')).toThrowError(/Folder name/);
    expect(() =>
      MediaFolder.create({ name: 'Valid', description: 'x'.repeat(501) }, 'actor'),
    ).toThrowError(/Folder description/);
  });

  it('updates existing folders while preserving identity', () => {
    const folder = MediaFolder.create({ name: 'Old Name' }, 'actor-1');
    const restored = MediaFolder.restore({ ...folder.toProps(), id: 'folder-1' });
    const updated = MediaFolder.update(restored.toProps(), {
      name: ' New Name ',
      description: 'Updated',
    });
    expect(updated.toProps()).toMatchObject({
      id: 'folder-1',
      name: 'New Name',
      nameKey: 'new name',
      description: 'Updated',
      createdBy: 'actor-1',
    });
  });
});

describe('MediaAsset entity', () => {
  function makeInput(overrides: Record<string, unknown> = {}) {
    return {
      folderId: 'folder-1',
      fileName: 'photo.png',
      key: 'website-database-store/media-service/folder-1/asset.png',
      url: 'https://bucket.s3.ap-south-1.amazonaws.com/website-database-store/media-service/folder-1/asset.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
      title: ' Beach view ',
      alt: ' Sandy shore ',
      destinationId: 'destination-1',
      tags: ['Beach', 'beach', 'Sunny'],
      source: 'vendor',
      ...overrides,
    };
  }

  it('creates valid image and video assets with normalized metadata (BR-025, BR-027)', () => {
    const asset = MediaAsset.create(
      makeInput({ fileName: 'C:\\fakepath\\beach.png' }) as never,
      'actor-1',
    );
    expect(asset.toProps()).toMatchObject({
      folderId: 'folder-1',
      fileName: 'beach.png',
      mimeType: 'image/png',
      mediaType: 'image',
      title: 'Beach view',
      alt: 'Sandy shore',
      destinationId: 'destination-1',
      tags: ['Beach', 'Sunny'],
      source: 'vendor',
      width: null,
      height: null,
      durationSeconds: null,
      createdBy: 'actor-1',
    });

    const video = MediaAsset.create(
      makeInput({
        fileName: 'clip.mp4',
        key: 'website-database-store/media-service/folder-1/clip.mp4',
        url: 'https://media.test/website-database-store/media-service/folder-1/clip.mp4',
        mimeType: 'video/mp4',
        source: 'internal',
        destinationId: null,
        tags: [],
      }) as never,
      'actor-2',
    );
    expect(video.toProps()).toMatchObject({
      mimeType: 'video/mp4',
      mediaType: 'video',
      source: 'internal',
      destinationId: null,
      tags: [],
    });
    expect(MEDIA_EXTENSIONS).toEqual({
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'video/quicktime': '.mov',
    });
    expect(mediaTypeForMimeType('image/webp')).toBe('image');
    expect(mediaTypeForMimeType('video/webm')).toBe('video');
  });

  it('stores validated dimensions and video duration (BR-025)', () => {
    const image = MediaAsset.create(
      makeInput({ width: 1200, height: 800, durationSeconds: 5 }) as never,
      'actor-1',
    );
    expect(image.toProps()).toMatchObject({
      mediaType: 'image',
      width: 1200,
      height: 800,
      durationSeconds: null,
    });

    const video = MediaAsset.create(
      makeInput({
        fileName: 'clip.mp4',
        key: 'website-database-store/media-service/folder-1/clip.mp4',
        url: 'https://media.test/media/folder-1/clip.mp4',
        mimeType: 'video/mp4',
        width: 1080,
        height: 1920,
        durationSeconds: 12.3456,
      }) as never,
      'actor-1',
    );
    expect(video.toProps()).toMatchObject({
      mediaType: 'video',
      width: 1080,
      height: 1920,
      durationSeconds: 12.346,
    });

    expect(() => MediaAsset.create(makeInput({ width: 100 }) as never, 'actor')).toThrowError(
      /width and height must be provided together/,
    );
    expect(() =>
      MediaAsset.create(makeInput({ width: 0, height: 100 }) as never, 'actor'),
    ).toThrowError(/positive whole pixels/);
    expect(() =>
      MediaAsset.create(makeInput({ width: 100, height: 100.5 }) as never, 'actor'),
    ).toThrowError(/positive whole pixels/);
    expect(() =>
      MediaAsset.create(
        makeInput({
          fileName: 'clip.mp4',
          key: 'website-database-store/media-service/folder-1/clip.mp4',
          url: 'https://media.test/media/folder-1/clip.mp4',
          mimeType: 'video/mp4',
          width: 100,
          height: 100,
          durationSeconds: 0,
        }) as never,
        'actor',
      ),
    ).toThrowError(/Video duration is invalid/);
  });

  it('updates metadata while preserving identity and media fields (BR-027)', () => {
    const asset = MediaAsset.create(makeInput() as never, 'actor-1');
    const props = asset.toProps();
    const existing = {
      ...props,
      id: 'asset-1',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const updated = MediaAsset.update(existing, {
      title: ' New title ',
      alt: '',
      destinationId: null,
      tags: ['Sunny', 'sunny'],
      source: 'internal',
    });
    expect(updated.toProps()).toMatchObject({
      id: 'asset-1',
      folderId: 'folder-1',
      fileName: 'photo.png',
      key: existing.key,
      url: existing.url,
      mimeType: 'image/png',
      mediaType: 'image',
      sizeBytes: 1024,
      title: 'New title',
      alt: '',
      destinationId: null,
      tags: ['Sunny'],
      source: 'internal',
      createdBy: 'actor-1',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(updated.toProps().updatedAt).not.toBe('2026-01-01T00:00:00.000Z');

    const partial = MediaAsset.update(existing, { title: 'Only title' });
    expect(partial.toProps()).toMatchObject({
      title: 'Only title',
      alt: 'Sandy shore',
      destinationId: 'destination-1',
      tags: ['Beach', 'Sunny'],
      source: 'vendor',
    });

    expect(() => MediaAsset.update(existing, { title: '  ' })).toThrowError(
      /Title must be between 1 and 160/,
    );
    expect(() => MediaAsset.update(existing, { source: 'partner' })).toThrowError(
      /Source must be Internal or Vendor/,
    );
  });

  it('rejects invalid asset fields and metadata (BR-025, BR-027)', () => {
    expect(() => MediaAsset.create(makeInput({ folderId: '' }) as never, 'actor')).toThrowError(
      /Choose a valid media folder/,
    );
    expect(() => MediaAsset.create(makeInput({ fileName: '   ' }) as never, 'actor')).toThrowError(
      /File name/,
    );
    expect(() =>
      MediaAsset.create(makeInput({ key: 'other/folder/file.png' }) as never, 'actor'),
    ).toThrowError(/storage key/);
    expect(() =>
      MediaAsset.create(makeInput({ key: 'media/folder-1/file.png' }) as never, 'actor'),
    ).toThrowError(/storage key/);
    expect(() =>
      MediaAsset.create(makeInput({ key: 'website-database-store/../secret' }) as never, 'actor'),
    ).toThrowError(/storage key/);
    expect(() =>
      MediaAsset.create(makeInput({ url: 'ftp://example.com/a.png' }) as never, 'actor'),
    ).toThrowError(/Media URL/);
    expect(() =>
      MediaAsset.create(makeInput({ mimeType: 'image/svg+xml' }) as never, 'actor'),
    ).toThrowError(/Only JPEG, PNG, WebP, GIF images and MP4, WebM, QuickTime videos/);
    expect(() => MediaAsset.create(makeInput({ sizeBytes: 0 }) as never, 'actor')).toThrowError(
      /file size/,
    );
    expect(() => MediaAsset.create(makeInput({ title: '  ' }) as never, 'actor')).toThrowError(
      /Title must be between 1 and 160/,
    );
    expect(() =>
      MediaAsset.create(makeInput({ alt: 'x'.repeat(161) }) as never, 'actor'),
    ).toThrowError(/Alt text/);
    expect(() =>
      MediaAsset.create(makeInput({ destinationId: 'x'.repeat(101) }) as never, 'actor'),
    ).toThrowError(/Choose a valid destination/);
    expect(() =>
      MediaAsset.create(makeInput({ source: 'partner' }) as never, 'actor'),
    ).toThrowError(/Source must be Internal or Vendor/);
    expect(() =>
      MediaAsset.create(makeInput({ tags: ['bad,tag'] }) as never, 'actor'),
    ).toThrowError(/1 to 40 characters/);
    expect(() => MediaAsset.create(makeInput({ tags: ['ok', ''] }) as never, 'actor')).toThrowError(
      /1 to 40 characters/,
    );
    expect(() =>
      MediaAsset.create(
        makeInput({ tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`) }) as never,
        'actor',
      ),
    ).toThrowError(/At most 20 tags/);
  });
});

describe('buildMediaFolderKeyPrefix', () => {
  it('builds a website-database-store prefix using the folder name and id (BR-025)', () => {
    expect(buildMediaFolderKeyPrefix({ id: '6b333ce07d36767c851783d0', name: 'Test' })).toBe(
      'website-database-store/media-service/Test-6b333ce07d36767c851783d0',
    );
    expect(
      buildMediaFolderKeyPrefix({ id: '6b333ce07d36767c851783d0', name: ' Stay Photos ' }),
    ).toBe('website-database-store/media-service/Stay-Photos-6b333ce07d36767c851783d0');
    expect(buildMediaFolderKeyPrefix({ id: '6b333ce07d36767c851783d0', name: 'A/B Name' })).toBe(
      'website-database-store/media-service/A-B-Name-6b333ce07d36767c851783d0',
    );
  });

  it('builds object keys using the sanitized title and asset id (BR-025)', () => {
    expect(
      buildMediaObjectKey({
        folder: { id: 'folder-1', name: 'Stay Photos' },
        title: ' Mountain sunrise ',
        fileName: 'gradient.webp',
        assetId: '6b333ce07d36767c851783d0',
        mimeType: 'image/webp',
      }),
    ).toBe(
      'website-database-store/media-service/Stay-Photos-folder-1/Mountain-sunrise-6b333ce07d36767c851783d0.webp',
    );
    expect(
      buildMediaObjectKey({
        folder: { id: 'folder-1', name: 'Videos' },
        title: '',
        fileName: 'tour.webm',
        assetId: '6b333ce07d36767c851783d1',
        mimeType: 'video/webm',
      }),
    ).toBe(
      'website-database-store/media-service/Videos-folder-1/tour-6b333ce07d36767c851783d1.webm',
    );
  });
});

describe('media type detection', () => {
  it('detects supported images and videos from magic bytes (BR-025, BR-027)', () => {
    expect(detectImageMimeType(JPEG_BYTES)).toBe('image/jpeg');
    expect(detectImageMimeType(PNG_BYTES)).toBe('image/png');
    expect(detectImageMimeType(GIF_BYTES)).toBe('image/gif');
    expect(detectImageMimeType(WEBP_BYTES)).toBe('image/webp');
    expect(detectVideoMimeType(MP4_BYTES)).toBe('video/mp4');
    expect(detectVideoMimeType(MOV_BYTES)).toBe('video/quicktime');
    expect(detectVideoMimeType(WEBM_BYTES)).toBe('video/webm');
    expect(detectMediaType(PNG_BYTES)).toEqual({ mimeType: 'image/png', mediaType: 'image' });
    expect(detectMediaType(MP4_BYTES)).toEqual({ mimeType: 'video/mp4', mediaType: 'video' });
    expect(detectMediaType(new TextEncoder().encode('not media'))).toBeNull();
    expect(detectMediaType(new Uint8Array())).toBeNull();
    expect(
      detectMediaType(
        Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, ...new TextEncoder().encode('matroska')]),
      ),
    ).toBeNull();
  });
});
