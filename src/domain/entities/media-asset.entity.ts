import { DomainError } from '../errors/domain.error.js';

export const MEDIA_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;
export type MediaImageMimeType = (typeof MEDIA_IMAGE_MIME_TYPES)[number];

export const MEDIA_VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;
export type MediaVideoMimeType = (typeof MEDIA_VIDEO_MIME_TYPES)[number];

export const MEDIA_MIME_TYPES = [...MEDIA_IMAGE_MIME_TYPES, ...MEDIA_VIDEO_MIME_TYPES] as const;
export type MediaMimeType = (typeof MEDIA_MIME_TYPES)[number];

export type MediaType = 'image' | 'video';

export const MEDIA_SOURCES = ['internal', 'vendor'] as const;
export type MediaSource = (typeof MEDIA_SOURCES)[number];

export const MEDIA_STORAGE_PREFIX = 'website-database-store';
export const MEDIA_STORAGE_SERVICE_FOLDER = 'media-service';

export function sanitizeMediaStorageName(value: string, fallback: string): string {
  return (
    Array.from(value.trim())
      .map((character) => {
        const code = character.charCodeAt(0);
        if (code < 0x20 || code === 0x7f) return '';
        if (character === '/' || character === '\\') return '-';
        return character;
      })
      .join('')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || fallback
  );
}

export function buildMediaFolderKeyPrefix(folder: { id: string; name: string }): string {
  const safeName = sanitizeMediaStorageName(folder.name, 'folder');
  return `${MEDIA_STORAGE_PREFIX}/${MEDIA_STORAGE_SERVICE_FOLDER}/${safeName}-${folder.id}`;
}

export function buildMediaObjectKey(input: {
  folder: { id: string; name: string };
  title: string;
  fileName?: string;
  assetId: string;
  mimeType: MediaMimeType;
}): string {
  const fallbackName = (input.fileName ?? '').replace(/\.[^.]+$/, '').trim() || 'media';
  const safeName = sanitizeMediaStorageName(input.title || fallbackName, 'media');
  return `${buildMediaFolderKeyPrefix(input.folder)}/${safeName}-${input.assetId}${MEDIA_EXTENSIONS[input.mimeType]}`;
}

export const MEDIA_EXTENSIONS: Record<MediaMimeType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

export function mediaTypeForMimeType(mimeType: MediaMimeType): MediaType {
  return (MEDIA_VIDEO_MIME_TYPES as readonly string[]).includes(mimeType) ? 'video' : 'image';
}

export interface MediaAssetProps {
  id: string;
  folderId: string;
  fileName: string;
  key: string;
  url: string;
  mimeType: MediaMimeType;
  mediaType: MediaType;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  title: string;
  alt: string;
  destinationId: string | null;
  tags: string[];
  source: MediaSource;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaMetadataInput {
  title: unknown;
  alt?: unknown;
  destinationId?: unknown;
  tags?: unknown;
  source: unknown;
}

export interface MediaMetadata {
  title: string;
  alt: string;
  destinationId: string | null;
  tags: string[];
  source: MediaSource;
}

export interface MediaAssetInput extends MediaMetadataInput {
  folderId: string;
  fileName: string;
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width?: unknown;
  height?: unknown;
  durationSeconds?: unknown;
}

export interface MediaAssetUpdateInput {
  title?: unknown;
  alt?: unknown;
  destinationId?: unknown;
  tags?: unknown;
  source?: unknown;
}

const HTTP_URL_PATTERN = /^https?:\/\/.+/i;
const MAX_TAGS = 20;

export function normalizeMediaFolderId(value: unknown): string {
  const folderId = typeof value === 'string' ? value.trim() : '';
  if (folderId.length < 1 || folderId.length > 100) {
    throw new DomainError('Choose a valid media folder.', 'MEDIA_ASSET_FOLDER_INVALID');
  }
  return folderId;
}

export function normalizeMediaFileName(value: unknown): string {
  const raw = typeof value === 'string' ? value : '';
  const baseName = raw.split(/[\\/]/).pop() ?? '';
  const cleaned = Array.from(baseName)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join('')
    .trim();
  if (cleaned.length < 1 || cleaned.length > 200) {
    throw new DomainError(
      'File name must be between 1 and 200 characters.',
      'MEDIA_ASSET_FILE_NAME_INVALID',
    );
  }
  return cleaned;
}

export function normalizeMediaKey(value: unknown): string {
  const key = typeof value === 'string' ? value.trim() : '';
  if (
    key.length < 1 ||
    key.length > 500 ||
    !key.startsWith(`${MEDIA_STORAGE_PREFIX}/`) ||
    key.includes('..') ||
    key.includes('\\')
  ) {
    throw new DomainError('Media storage key is invalid.', 'MEDIA_ASSET_KEY_INVALID');
  }
  return key;
}

export function normalizeMediaUrl(value: unknown): string {
  const url = typeof value === 'string' ? value.trim() : '';
  if (url.length > 1000 || !HTTP_URL_PATTERN.test(url)) {
    throw new DomainError('Media URL is invalid.', 'MEDIA_ASSET_URL_INVALID');
  }
  return url;
}

export function normalizeMediaMimeType(value: unknown): MediaMimeType {
  const mimeType = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!MEDIA_MIME_TYPES.includes(mimeType as MediaMimeType)) {
    throw new DomainError(
      'Only JPEG, PNG, WebP, GIF images and MP4, WebM, QuickTime videos are supported.',
      'MEDIA_ASSET_TYPE_INVALID',
    );
  }
  return mimeType as MediaMimeType;
}

export function normalizeMediaSize(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new DomainError('Media file size is invalid.', 'MEDIA_ASSET_SIZE_INVALID');
  }
  return value;
}

const MAX_MEDIA_DIMENSION = 100_000;
const MAX_MEDIA_DURATION_SECONDS = 86_400;

export function normalizeMediaDimensions(
  width: unknown,
  height: unknown,
): { width: number | null; height: number | null } {
  const hasWidth = width !== undefined && width !== null;
  const hasHeight = height !== undefined && height !== null;
  if (!hasWidth && !hasHeight) return { width: null, height: null };
  if (!hasWidth || !hasHeight) {
    throw new DomainError(
      'Media width and height must be provided together.',
      'MEDIA_ASSET_DIMENSIONS_INVALID',
    );
  }
  const normalizedWidth = typeof width === 'number' ? width : Number.NaN;
  const normalizedHeight = typeof height === 'number' ? height : Number.NaN;
  if (
    !Number.isInteger(normalizedWidth) ||
    !Number.isInteger(normalizedHeight) ||
    normalizedWidth < 1 ||
    normalizedHeight < 1 ||
    normalizedWidth > MAX_MEDIA_DIMENSION ||
    normalizedHeight > MAX_MEDIA_DIMENSION
  ) {
    throw new DomainError(
      'Media width and height must be positive whole pixels.',
      'MEDIA_ASSET_DIMENSIONS_INVALID',
    );
  }
  return { width: normalizedWidth, height: normalizedHeight };
}

export function normalizeMediaDuration(mediaType: MediaType, value: unknown): number | null {
  if (mediaType !== 'video') return null;
  if (value === undefined || value === null) return null;
  const duration = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_MEDIA_DURATION_SECONDS) {
    throw new DomainError('Video duration is invalid.', 'MEDIA_ASSET_DURATION_INVALID');
  }
  return Math.round(duration * 1000) / 1000;
}

export function normalizeMediaTitle(value: unknown): string {
  const title = typeof value === 'string' ? value.trim() : '';
  if (title.length < 1 || title.length > 160) {
    throw new DomainError(
      'Title must be between 1 and 160 characters.',
      'MEDIA_ASSET_TITLE_INVALID',
    );
  }
  return title;
}

export function normalizeMediaAlt(value: unknown): string {
  const alt = typeof value === 'string' ? value.trim() : '';
  if (alt.length > 160) {
    throw new DomainError('Alt text must be 160 characters or fewer.', 'MEDIA_ASSET_ALT_INVALID');
  }
  return alt;
}

export function normalizeMediaDestinationId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new DomainError('Choose a valid destination.', 'MEDIA_ASSET_DESTINATION_INVALID');
  }
  const destinationId = value.trim();
  if (destinationId.length === 0) return null;
  if (destinationId.length > 100) {
    throw new DomainError('Choose a valid destination.', 'MEDIA_ASSET_DESTINATION_INVALID');
  }
  return destinationId;
}

export function normalizeMediaTags(value: unknown): string[] {
  if (value === undefined || value === null || value === '') return [];
  if (!Array.isArray(value)) {
    throw new DomainError('Tags must be a list.', 'MEDIA_ASSET_TAGS_INVALID');
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') {
      throw new DomainError(
        'Each tag must be 1 to 40 characters and cannot contain commas.',
        'MEDIA_ASSET_TAG_INVALID',
      );
    }
    const tag = raw.trim();
    if (tag.length < 1 || tag.length > 40 || tag.includes(',')) {
      throw new DomainError(
        'Each tag must be 1 to 40 characters and cannot contain commas.',
        'MEDIA_ASSET_TAG_INVALID',
      );
    }
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  if (tags.length > MAX_TAGS) {
    throw new DomainError(`At most ${MAX_TAGS} tags are allowed.`, 'MEDIA_ASSET_TAGS_INVALID');
  }
  return tags;
}

export function normalizeMediaSource(value: unknown): MediaSource {
  if (typeof value !== 'string' || !MEDIA_SOURCES.includes(value as MediaSource)) {
    throw new DomainError('Source must be Internal or Vendor.', 'MEDIA_ASSET_SOURCE_INVALID');
  }
  return value as MediaSource;
}

export function normalizeMediaMetadata(input: MediaMetadataInput): MediaMetadata {
  return {
    title: normalizeMediaTitle(input.title),
    alt: normalizeMediaAlt(input.alt),
    destinationId: normalizeMediaDestinationId(input.destinationId),
    tags: normalizeMediaTags(input.tags),
    source: normalizeMediaSource(input.source),
  };
}

export class MediaAsset {
  private constructor(private readonly props: MediaAssetProps) {}

  static create(input: MediaAssetInput, actorId: string, id = ''): MediaAsset {
    const mimeType = normalizeMediaMimeType(input.mimeType);
    const mediaType = mediaTypeForMimeType(mimeType);
    const metadata = normalizeMediaMetadata(input);
    const dimensions = normalizeMediaDimensions(input.width, input.height);
    const durationSeconds = normalizeMediaDuration(mediaType, input.durationSeconds);
    const now = new Date().toISOString();
    return new MediaAsset({
      id,
      folderId: normalizeMediaFolderId(input.folderId),
      fileName: normalizeMediaFileName(input.fileName),
      key: normalizeMediaKey(input.key),
      url: normalizeMediaUrl(input.url),
      mimeType,
      mediaType,
      sizeBytes: normalizeMediaSize(input.sizeBytes),
      width: dimensions.width,
      height: dimensions.height,
      durationSeconds,
      title: metadata.title,
      alt: metadata.alt,
      destinationId: metadata.destinationId,
      tags: metadata.tags,
      source: metadata.source,
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    });
  }

  static update(existing: MediaAssetProps, changes: MediaAssetUpdateInput): MediaAsset {
    const metadata = normalizeMediaMetadata({
      title: changes.title === undefined ? existing.title : changes.title,
      alt: changes.alt === undefined ? existing.alt : changes.alt,
      destinationId:
        changes.destinationId === undefined ? existing.destinationId : changes.destinationId,
      tags: changes.tags === undefined ? existing.tags : changes.tags,
      source: changes.source === undefined ? existing.source : changes.source,
    });
    return new MediaAsset({
      ...existing,
      ...metadata,
      updatedAt: new Date().toISOString(),
    });
  }

  static restore(props: MediaAssetProps): MediaAsset {
    return new MediaAsset({ ...props, tags: [...props.tags] });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): MediaAssetProps {
    return { ...this.props, tags: [...this.props.tags] };
  }
}
