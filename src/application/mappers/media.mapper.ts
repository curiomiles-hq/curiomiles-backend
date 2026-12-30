import type { MediaAssetDTO, MediaFolderDTO } from '../dtos/media.dto.js';
import type { MediaAsset } from '../../domain/entities/media-asset.entity.js';
import type { MediaFolder } from '../../domain/entities/media-folder.entity.js';

export function toMediaFolderDTO(folder: MediaFolder, assetCount: number): MediaFolderDTO {
  const props = folder.toProps();
  return {
    id: props.id,
    name: props.name,
    description: props.description,
    assetCount,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}

export function toMediaAssetDTO(
  asset: MediaAsset,
  destinationName: string | null = null,
): MediaAssetDTO {
  const props = asset.toProps();
  return {
    id: props.id,
    folderId: props.folderId,
    fileName: props.fileName,
    key: props.key,
    url: props.url,
    mimeType: props.mimeType,
    mediaType: props.mediaType,
    sizeBytes: props.sizeBytes,
    width: props.width,
    height: props.height,
    durationSeconds: props.durationSeconds,
    title: props.title,
    alt: props.alt,
    destinationId: props.destinationId,
    destinationName: props.destinationId ? destinationName : null,
    tags: props.tags,
    source: props.source,
    createdBy: props.createdBy,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
