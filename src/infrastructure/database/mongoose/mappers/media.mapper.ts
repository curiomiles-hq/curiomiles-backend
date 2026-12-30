import {
  MediaAsset,
  type MediaMimeType,
  type MediaSource,
  type MediaType,
} from '../../../../domain/entities/media-asset.entity.js';
import { MediaFolder } from '../../../../domain/entities/media-folder.entity.js';
import type { MongooseId } from '../object-id.js';
import { toIdString } from '../object-id.js';

function iso(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export interface MediaFolderRecord {
  _id: MongooseId;
  name: string;
  nameKey: string;
  description?: string;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function toMediaFolderEntity(record: MediaFolderRecord): MediaFolder {
  return MediaFolder.restore({
    id: toIdString(record._id),
    name: record.name,
    nameKey: record.nameKey,
    description: record.description ?? '',
    createdBy: record.createdBy ?? '',
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
  });
}

export interface MediaAssetRecord {
  _id: MongooseId;
  folderId: string;
  fileName: string;
  key: string;
  url: string;
  mimeType: string;
  mediaType?: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  durationSeconds?: number | null;
  title?: string;
  alt?: string;
  destinationId?: string | null;
  tags?: string[];
  source?: string;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function toMediaAssetEntity(record: MediaAssetRecord): MediaAsset {
  const mimeType = record.mimeType as MediaMimeType;
  return MediaAsset.restore({
    id: toIdString(record._id),
    folderId: record.folderId,
    fileName: record.fileName,
    key: record.key,
    url: record.url,
    mimeType,
    mediaType: (record.mediaType ??
      (mimeType.startsWith('video/') ? 'video' : 'image')) as MediaType,
    sizeBytes: record.sizeBytes,
    width: record.width ?? null,
    height: record.height ?? null,
    durationSeconds: record.durationSeconds ?? null,
    title: record.title ?? record.fileName,
    alt: record.alt ?? '',
    destinationId: record.destinationId ?? null,
    tags: record.tags ?? [],
    source: (record.source ?? 'internal') as MediaSource,
    createdBy: record.createdBy ?? '',
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
  });
}
