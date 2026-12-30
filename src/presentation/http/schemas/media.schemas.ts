import { z } from 'zod';
import { MEDIA_SOURCES } from '../../../domain/entities/media-asset.entity.js';

function emptyStringToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
}

function optionalQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema.optional());
}

function defaultedQueryValue<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyStringToUndefined, schema);
}

const tagsFieldSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') return [];
    const entries = Array.isArray(value) ? value : String(value).split(',');
    return entries.map((entry) => String(entry).trim()).filter(Boolean);
  },
  z.array(z.string().trim().min(1).max(40)).max(20),
);

const mediaMetadataBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  alt: z.preprocess(emptyStringToUndefined, z.string().trim().max(160).optional()),
  destinationId: z.preprocess(
    emptyStringToUndefined,
    z.string().trim().max(100).nullable().optional(),
  ),
  tags: tagsFieldSchema.optional().default([]),
  source: z.enum(MEDIA_SOURCES).default('internal'),
  width: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(100_000).optional(),
  ),
  height: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().int().min(1).max(100_000).optional(),
  ),
  durationSeconds: z.preprocess(
    emptyStringToUndefined,
    z.coerce.number().finite().min(0).max(86_400).optional(),
  ),
});

export const mediaFolderCreateBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional().default(''),
});

export const mediaFolderUpdateBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(500).optional(),
});

export const mediaFolderIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const mediaFolderAssetsParamSchema = z.object({
  folderId: z.string().trim().min(1),
});

export const mediaAssetIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const mediaAssetUploadBodySchema = mediaMetadataBodySchema;

export const presignMediaUploadBodySchema = mediaMetadataBodySchema.extend({
  folderId: z.string().trim().min(1).max(100),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(100),
  sizeBytes: z.coerce.number().int().min(1),
});

export const completeMediaUploadBodySchema = mediaMetadataBodySchema.extend({
  folderId: z.string().trim().min(1).max(100),
  key: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(200),
});

export const updateMediaAssetBodySchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  alt: z.string().trim().max(160).optional(),
  destinationId: z.string().trim().max(100).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  source: z.enum(MEDIA_SOURCES).optional(),
});

export const listMediaAssetsQuerySchema = z.object({
  folderId: optionalQueryValue(z.string().trim().min(1).max(100)),
  q: optionalQueryValue(z.string().trim().max(120)),
  mediaType: optionalQueryValue(z.enum(['image', 'video'])),
  source: optionalQueryValue(z.enum(MEDIA_SOURCES)),
  destinationId: optionalQueryValue(z.string().trim().min(1).max(100)),
  tag: optionalQueryValue(z.string().trim().min(1).max(40)),
  page: defaultedQueryValue(z.coerce.number().int().min(1).default(1)),
  limit: defaultedQueryValue(z.coerce.number().int().min(1).max(100).default(24)),
});

export const listMediaTagsQuerySchema = z.object({
  q: optionalQueryValue(z.string().trim().max(40)),
});
