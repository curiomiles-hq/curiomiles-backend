import type { MediaAsset, MediaSource, MediaType } from '../entities/media-asset.entity.js';

export interface MediaAssetListFilter {
  folderId?: string;
  q?: string;
  mediaType?: MediaType;
  source?: MediaSource;
  destinationId?: string;
  tag?: string;
  page: number;
  limit: number;
}

export interface MediaAssetListResult {
  items: MediaAsset[];
  total: number;
}

export interface MediaTagSummary {
  name: string;
  assetCount: number;
}

export interface MediaAssetRepository {
  list(filter: MediaAssetListFilter): Promise<MediaAssetListResult>;
  countByFolder(): Promise<Map<string, number>>;
  listByFolderId(folderId: string): Promise<MediaAsset[]>;
  findById(id: string): Promise<MediaAsset | null>;
  findByIds(ids: string[]): Promise<MediaAsset[]>;
  generateId(): string;
  insert(asset: MediaAsset): Promise<MediaAsset>;
  save(asset: MediaAsset): Promise<MediaAsset>;
  delete(id: string): Promise<void>;
  deleteByFolderId(folderId: string): Promise<void>;
  listTags(q?: string): Promise<MediaTagSummary[]>;
}
