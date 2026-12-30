import type { MediaSource, MediaType } from '../../domain/entities/media-asset.entity.js';

export interface MediaFolderDTO {
  id: string;
  name: string;
  description: string;
  assetCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAssetDTO {
  id: string;
  folderId: string;
  fileName: string;
  key: string;
  url: string;
  mimeType: string;
  mediaType: MediaType;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  title: string;
  alt: string;
  destinationId: string | null;
  destinationName: string | null;
  tags: string[];
  source: MediaSource;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAssetListMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MediaTagSummaryDTO {
  name: string;
  assetCount: number;
}

export interface MediaConfigDTO {
  directUpload: boolean;
  maxImageUploadMb: number;
  maxVideoUploadMb: number;
}
