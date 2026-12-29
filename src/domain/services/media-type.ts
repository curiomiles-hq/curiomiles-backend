import type {
  MediaImageMimeType,
  MediaMimeType,
  MediaType,
  MediaVideoMimeType,
} from '../entities/media-asset.entity.js';

export interface DetectedMedia {
  mimeType: MediaMimeType;
  mediaType: MediaType;
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let index = 0; index < text.length; index += 1) {
    if (bytes[offset + index] !== text.charCodeAt(index)) return false;
  }
  return true;
}

function asciiSlice(bytes: Uint8Array, offset: number, length: number): string {
  if (bytes.length < offset + length) return '';
  let result = '';
  for (let index = 0; index < length; index += 1) {
    result += String.fromCharCode(bytes[offset + index] ?? 0);
  }
  return result;
}

export function detectImageMimeType(data: Uint8Array): MediaImageMimeType | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (matchesAscii(data, 0, 'GIF87a') || matchesAscii(data, 0, 'GIF89a')) {
    return 'image/gif';
  }
  if (matchesAscii(data, 0, 'RIFF') && matchesAscii(data, 8, 'WEBP')) {
    return 'image/webp';
  }
  return null;
}

const MP4_BRANDS = new Set([
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'avc1',
  'dash',
  'msnv',
  'M4V ',
]);

export function detectVideoMimeType(data: Uint8Array): MediaVideoMimeType | null {
  // ISO Base Media File Format: size(4) + 'ftyp' + major brand(4).
  if (matchesAscii(data, 4, 'ftyp')) {
    const brand = asciiSlice(data, 8, 4);
    if (brand === 'qt  ') return 'video/quicktime';
    if (MP4_BRANDS.has(brand)) return 'video/mp4';
    // Some MP4 files carry compatible brands after the major brand.
    const header = asciiSlice(data, 0, Math.min(data.length, 128));
    if (header.includes('mp41') || header.includes('mp42') || header.includes('isom')) {
      return 'video/mp4';
    }
    return null;
  }
  // WebM/Matroska EBML header. Accept the WebM DocType only (MKV is not browser-friendly).
  if (
    data.length >= 4 &&
    data[0] === 0x1a &&
    data[1] === 0x45 &&
    data[2] === 0xdf &&
    data[3] === 0xa3
  ) {
    const header = asciiSlice(data, 0, Math.min(data.length, 64));
    if (header.includes('webm')) return 'video/webm';
  }
  return null;
}

/** Detects supported image/video formats from magic bytes instead of trusting request MIME types. */
export function detectMediaType(data: Uint8Array): DetectedMedia | null {
  const image = detectImageMimeType(data);
  if (image) return { mimeType: image, mediaType: 'image' };
  const video = detectVideoMimeType(data);
  if (video) return { mimeType: video, mediaType: 'video' };
  return null;
}
