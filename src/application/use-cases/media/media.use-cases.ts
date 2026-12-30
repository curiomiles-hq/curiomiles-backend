import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../errors/application.error.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import {
  MEDIA_EXTENSIONS,
  MEDIA_STORAGE_PREFIX,
  MEDIA_STORAGE_SERVICE_FOLDER,
  buildMediaObjectKey,
  MediaAsset,
  mediaTypeForMimeType,
  normalizeMediaFileName,
  normalizeMediaDimensions,
  normalizeMediaDuration,
  normalizeMediaKey,
  normalizeMediaMetadata,
  normalizeMediaMimeType,
  normalizeMediaSize,
  type MediaMetadata,
  type MediaSource,
  type MediaType,
} from '../../../domain/entities/media-asset.entity.js';
import {
  MediaFolder,
  type MediaFolderInput,
  type MediaFolderUpdateInput,
} from '../../../domain/entities/media-folder.entity.js';
import type { MediaAssetRepository } from '../../../domain/repositories/media-asset.repository.js';
import type { MediaFolderRepository } from '../../../domain/repositories/media-folder.repository.js';
import { detectMediaType } from '../../../domain/services/media-type.js';
import type { MediaDirectUploadPort } from '../../ports/media-direct-upload.port.js';
import type { MediaStoragePort } from '../../ports/media-storage.port.js';
import type { DestinationReferencePort } from '../../ports/destination-reference.port.js';
import {
  requireResolvedDestination,
  resolveDestinationReferenceMap,
} from '../../services/destination-reference-resolver.js';
import type {
  MediaAssetDTO,
  MediaAssetListMetaDTO,
  MediaFolderDTO,
  MediaTagSummaryDTO,
} from '../../dtos/media.dto.js';
import { toMediaAssetDTO, toMediaFolderDTO } from '../../mappers/media.mapper.js';

const SUPPORTED_TYPES_MESSAGE =
  'Only JPEG, PNG, WebP, GIF images and MP4, WebM, QuickTime videos are supported.';
const DESTINATION_INVALID_CODE = 'MEDIA_ASSET_DESTINATION_INVALID';
const DESTINATION_INVALID_MESSAGE = 'Choose a valid destination.';

interface ResolvedMediaMetadata {
  metadata: MediaMetadata;
  destinationName: string | null;
}

async function canonicalizeTags(assets: MediaAssetRepository, tags: string[]): Promise<string[]> {
  if (tags.length === 0) return [];
  const existing = await assets.listTags();
  const canonical = new Map(existing.map((tag) => [tag.name.toLowerCase(), tag.name]));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of tags) {
    const key = tag.toLowerCase();
    const name = canonical.get(key) ?? tag;
    const nameKey = name.toLowerCase();
    if (seen.has(nameKey)) continue;
    seen.add(nameKey);
    result.push(name);
  }
  return result;
}

async function resolveMediaMetadata(
  assets: MediaAssetRepository,
  destinationReferences: DestinationReferencePort,
  input: {
    title: unknown;
    alt?: unknown;
    destinationId?: unknown;
    tags?: unknown;
    source: unknown;
  },
): Promise<ResolvedMediaMetadata> {
  const normalized = normalizeMediaMetadata(input);
  const tags = await canonicalizeTags(assets, normalized.tags);
  if (!normalized.destinationId) {
    return { metadata: { ...normalized, tags }, destinationName: null };
  }
  const references = await resolveDestinationReferenceMap(destinationReferences, [
    normalized.destinationId,
  ]);
  const reference = requireResolvedDestination(
    references,
    normalized.destinationId,
    DESTINATION_INVALID_CODE,
    DESTINATION_INVALID_MESSAGE,
  );
  return {
    metadata: {
      ...normalized,
      destinationId: reference?.id ?? normalized.destinationId,
      tags,
    },
    destinationName: reference?.name ?? null,
  };
}

function assertWithinLimit(
  mediaType: MediaType,
  sizeBytes: number,
  maxImageBytes: number,
  maxVideoBytes: number,
): void {
  const limit = mediaType === 'video' ? maxVideoBytes : maxImageBytes;
  if (sizeBytes > limit) {
    const label = mediaType === 'video' ? 'Video' : 'Image';
    const maxMb = Math.max(1, Math.round(limit / (1024 * 1024)));
    throw new DomainError(`${label} must be ${maxMb} MB or smaller.`, 'MEDIA_ASSET_SIZE_INVALID');
  }
}

export class ListMediaFoldersUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
  ) {}

  async execute(): Promise<MediaFolderDTO[]> {
    const [folders, counts] = await Promise.all([this.folders.list(), this.assets.countByFolder()]);
    return folders.map((folder) => toMediaFolderDTO(folder, counts.get(folder.id) ?? 0));
  }
}

export class CreateMediaFolderUseCase {
  constructor(private readonly folders: MediaFolderRepository) {}

  async execute(input: MediaFolderInput, actorId: string): Promise<MediaFolderDTO> {
    const folder = MediaFolder.create(input, actorId);
    const existing = await this.folders.findByName(folder.toProps().nameKey);
    if (existing) {
      throw new ConflictError('A folder with this name already exists.', 'MEDIA_FOLDER_NAME_TAKEN');
    }
    const saved = await this.folders.save(folder);
    return toMediaFolderDTO(saved, 0);
  }
}

export class UpdateMediaFolderUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
  ) {}

  async execute(id: string, changes: MediaFolderUpdateInput): Promise<MediaFolderDTO> {
    const existing = await this.folders.findById(id);
    if (!existing) {
      throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
    }
    const updated = MediaFolder.update(existing.toProps(), changes);
    const nextProps = updated.toProps();
    if (nextProps.nameKey !== existing.toProps().nameKey) {
      const duplicate = await this.folders.findByName(nextProps.nameKey);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(
          'A folder with this name already exists.',
          'MEDIA_FOLDER_NAME_TAKEN',
        );
      }
    }
    const saved = await this.folders.save(updated);
    const counts = await this.assets.countByFolder();
    return toMediaFolderDTO(saved, counts.get(saved.id) ?? 0);
  }
}

export class DeleteMediaFolderUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
    private readonly storage: MediaStoragePort,
  ) {}

  async execute(id: string): Promise<{ id: string }> {
    const existing = await this.folders.findById(id);
    if (!existing) {
      throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
    }
    const assetsInFolder = await this.assets.listByFolderId(id);
    if (assetsInFolder.length > 0) {
      await this.storage.deleteObjects(assetsInFolder.map((asset) => asset.toProps().key));
      await this.assets.deleteByFolderId(id);
    }
    await this.folders.delete(id);
    return { id };
  }
}

export interface ListMediaAssetsInput {
  folderId?: string;
  q?: string;
  mediaType?: MediaType;
  source?: MediaSource;
  destinationId?: string;
  tag?: string;
  page: number;
  limit: number;
}

export class ListMediaAssetsUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
    private readonly destinationReferences: DestinationReferencePort,
  ) {}

  async execute(
    input: ListMediaAssetsInput,
  ): Promise<{ items: MediaAssetDTO[]; meta: MediaAssetListMetaDTO }> {
    if (input.folderId) {
      const folder = await this.folders.findById(input.folderId);
      if (!folder) {
        throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
      }
    }
    const result = await this.assets.list(input);
    const references = await resolveDestinationReferenceMap(
      this.destinationReferences,
      result.items.map((asset) => asset.toProps().destinationId),
    );
    return {
      items: result.items.map((asset) => {
        const destinationId = asset.toProps().destinationId;
        return toMediaAssetDTO(
          asset,
          destinationId ? (references.get(destinationId)?.name ?? null) : null,
        );
      }),
      meta: {
        page: input.page,
        limit: input.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / input.limit)),
      },
    };
  }
}

export class ListMediaTagsUseCase {
  constructor(private readonly assets: MediaAssetRepository) {}

  async execute(q?: string): Promise<MediaTagSummaryDTO[]> {
    return this.assets.listTags(q);
  }
}

export interface CreateMediaAssetInput {
  folderId: string;
  fileName: string;
  title: string;
  alt?: string;
  destinationId?: string | null;
  tags?: string[];
  source: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
  data: Uint8Array;
}

export class CreateMediaAssetUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
    private readonly storage: MediaStoragePort,
    private readonly destinationReferences: DestinationReferencePort,
    private readonly maxImageBytes: number,
    private readonly maxVideoBytes: number,
  ) {}

  async execute(input: CreateMediaAssetInput, actorId: string): Promise<MediaAssetDTO> {
    const folder = await this.folders.findById(input.folderId);
    if (!folder) {
      throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
    }
    if (input.data.length === 0) {
      throw new DomainError('Choose a file to upload.', 'MEDIA_UPLOAD_INVALID');
    }
    const detected = detectMediaType(input.data);
    if (!detected) {
      throw new DomainError(SUPPORTED_TYPES_MESSAGE, 'MEDIA_ASSET_TYPE_INVALID');
    }
    assertWithinLimit(
      detected.mediaType,
      input.data.length,
      this.maxImageBytes,
      this.maxVideoBytes,
    );
    const resolved = await resolveMediaMetadata(this.assets, this.destinationReferences, input);
    const assetId = this.assets.generateId();
    const key = buildMediaObjectKey({
      folder: folder.toProps(),
      title: resolved.metadata.title,
      fileName: input.fileName,
      assetId,
      mimeType: detected.mimeType,
    });
    const url = this.storage.publicUrl(key);
    const asset = MediaAsset.create(
      {
        folderId: folder.id,
        fileName: input.fileName,
        key,
        url,
        mimeType: detected.mimeType,
        sizeBytes: input.data.length,
        width: input.width,
        height: input.height,
        durationSeconds: input.durationSeconds,
        ...resolved.metadata,
      },
      actorId,
      assetId,
    );
    await this.storage.uploadObject({
      key,
      body: input.data,
      contentType: detected.mimeType,
    });
    try {
      const saved = await this.assets.insert(asset);
      return toMediaAssetDTO(saved, resolved.destinationName);
    } catch (error) {
      await this.storage.deleteObjects([key]).catch(() => undefined);
      throw error;
    }
  }
}

export interface PresignMediaUploadInput {
  folderId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  title: string;
  alt?: string;
  destinationId?: string | null;
  tags?: string[];
  source: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
}

export interface PresignMediaUploadResult {
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  key: string;
  expiresInSeconds: number;
}

export class PresignMediaUploadUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
    private readonly destinationReferences: DestinationReferencePort,
    private readonly directUpload: MediaDirectUploadPort | null,
    private readonly maxImageBytes: number,
    private readonly maxVideoBytes: number,
    private readonly uploadUrlExpiresInSeconds: number,
  ) {}

  async execute(input: PresignMediaUploadInput): Promise<PresignMediaUploadResult> {
    if (!this.directUpload) {
      throw new ServiceUnavailableError(
        'Direct uploads are not available for the configured media storage.',
        'MEDIA_DIRECT_UPLOAD_UNAVAILABLE',
      );
    }
    const folder = await this.folders.findById(input.folderId);
    if (!folder) {
      throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
    }
    const mimeType = normalizeMediaMimeType(input.contentType);
    const mediaType = mediaTypeForMimeType(mimeType);
    const sizeBytes = normalizeMediaSize(input.sizeBytes);
    assertWithinLimit(mediaType, sizeBytes, this.maxImageBytes, this.maxVideoBytes);
    normalizeMediaDimensions(input.width, input.height);
    normalizeMediaDuration(mediaType, input.durationSeconds);
    normalizeMediaFileName(input.fileName);
    const resolved = await resolveMediaMetadata(this.assets, this.destinationReferences, input);
    const assetId = this.assets.generateId();
    const key = buildMediaObjectKey({
      folder: folder.toProps(),
      title: resolved.metadata.title,
      fileName: input.fileName,
      assetId,
      mimeType,
    });
    const target = await this.directUpload.createUploadUrl({
      key,
      contentType: mimeType,
      expiresInSeconds: this.uploadUrlExpiresInSeconds,
    });
    return {
      uploadUrl: target.uploadUrl,
      method: target.method,
      headers: target.headers,
      key,
      expiresInSeconds: target.expiresInSeconds,
    };
  }
}

export interface CompleteMediaUploadInput {
  folderId: string;
  key: string;
  fileName: string;
  title: string;
  alt?: string;
  destinationId?: string | null;
  tags?: string[];
  source: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
}

export class CompleteMediaUploadUseCase {
  constructor(
    private readonly folders: MediaFolderRepository,
    private readonly assets: MediaAssetRepository,
    private readonly storage: MediaStoragePort,
    private readonly destinationReferences: DestinationReferencePort,
    private readonly directUpload: MediaDirectUploadPort | null,
    private readonly maxImageBytes: number,
    private readonly maxVideoBytes: number,
  ) {}

  async execute(input: CompleteMediaUploadInput, actorId: string): Promise<MediaAssetDTO> {
    if (!this.directUpload) {
      throw new ServiceUnavailableError(
        'Direct uploads are not available for the configured media storage.',
        'MEDIA_DIRECT_UPLOAD_UNAVAILABLE',
      );
    }
    const folder = await this.folders.findById(input.folderId);
    if (!folder) {
      throw new NotFoundError('Media folder not found.', 'MEDIA_FOLDER_NOT_FOUND');
    }
    const key = normalizeMediaKey(input.key);
    const keySegments = key.split('/');
    const keyFileName = keySegments[3] ?? '';
    const assetIdMatch = keyFileName.match(/-([a-f0-9]{24})\.[a-z0-9]+$/);
    if (
      keySegments.length !== 4 ||
      keySegments[0] !== MEDIA_STORAGE_PREFIX ||
      keySegments[1] !== MEDIA_STORAGE_SERVICE_FOLDER ||
      !keySegments[2]?.endsWith(`-${folder.id}`) ||
      !assetIdMatch?.[1]
    ) {
      throw new DomainError('Media storage key is invalid.', 'MEDIA_ASSET_KEY_INVALID');
    }
    const assetId = assetIdMatch[1];
    const fileName = normalizeMediaFileName(input.fileName);
    const resolved = await resolveMediaMetadata(this.assets, this.destinationReferences, input);
    const info = await this.directUpload.inspectObject(key);
    if (!info) {
      throw new ValidationError(
        'Uploaded file was not found in storage.',
        'MEDIA_UPLOAD_OBJECT_NOT_FOUND',
      );
    }
    const cleanup = async (): Promise<void> => {
      await this.storage.deleteObjects([key]).catch(() => undefined);
    };
    try {
      const head = await this.directUpload.readObjectHead(key, 256);
      if (!head || head.length === 0) {
        throw new ValidationError(
          'Uploaded file was not found in storage.',
          'MEDIA_UPLOAD_OBJECT_NOT_FOUND',
        );
      }
      const detected = detectMediaType(head);
      if (!detected) {
        throw new DomainError(SUPPORTED_TYPES_MESSAGE, 'MEDIA_ASSET_TYPE_INVALID');
      }
      if (!key.endsWith(MEDIA_EXTENSIONS[detected.mimeType])) {
        throw new DomainError(
          'Uploaded file content does not match its file type.',
          'MEDIA_ASSET_TYPE_INVALID',
        );
      }
      const sizeBytes = normalizeMediaSize(info.sizeBytes);
      assertWithinLimit(detected.mediaType, sizeBytes, this.maxImageBytes, this.maxVideoBytes);
      const url = this.storage.publicUrl(key);
      const asset = MediaAsset.create(
        {
          folderId: folder.id,
          fileName,
          key,
          url,
          mimeType: detected.mimeType,
          sizeBytes,
          width: input.width,
          height: input.height,
          durationSeconds: input.durationSeconds,
          ...resolved.metadata,
        },
        actorId,
        assetId,
      );
      const saved = await this.assets.insert(asset);
      return toMediaAssetDTO(saved, resolved.destinationName);
    } catch (error) {
      await cleanup();
      throw error;
    }
  }
}

export interface UpdateMediaAssetInput {
  title?: string;
  alt?: string;
  destinationId?: string | null;
  tags?: string[];
  source?: string;
}

export class UpdateMediaAssetUseCase {
  constructor(
    private readonly assets: MediaAssetRepository,
    private readonly destinationReferences: DestinationReferencePort,
  ) {}

  async execute(id: string, input: UpdateMediaAssetInput): Promise<MediaAssetDTO> {
    const existing = await this.assets.findById(id);
    if (!existing) {
      throw new NotFoundError('Media asset not found.', 'MEDIA_ASSET_NOT_FOUND');
    }
    const props = existing.toProps();
    const resolved = await resolveMediaMetadata(this.assets, this.destinationReferences, {
      title: input.title === undefined ? props.title : input.title,
      alt: input.alt === undefined ? props.alt : input.alt,
      destinationId: input.destinationId === undefined ? props.destinationId : input.destinationId,
      tags: input.tags === undefined ? props.tags : input.tags,
      source: input.source === undefined ? props.source : input.source,
    });
    const updated = MediaAsset.update(props, resolved.metadata);
    const saved = await this.assets.save(updated);
    return toMediaAssetDTO(saved, resolved.destinationName);
  }
}

export class DeleteMediaAssetUseCase {
  constructor(
    private readonly assets: MediaAssetRepository,
    private readonly storage: MediaStoragePort,
  ) {}

  async execute(id: string): Promise<{ id: string }> {
    const asset = await this.assets.findById(id);
    if (!asset) {
      throw new NotFoundError('Media asset not found.', 'MEDIA_ASSET_NOT_FOUND');
    }
    await this.storage.deleteObjects([asset.toProps().key]);
    await this.assets.delete(id);
    return { id };
  }
}
