import type { MediaFolder } from '../entities/media-folder.entity.js';

export interface MediaFolderRepository {
  list(): Promise<MediaFolder[]>;
  findById(id: string): Promise<MediaFolder | null>;
  findByName(nameKey: string): Promise<MediaFolder | null>;
  save(folder: MediaFolder): Promise<MediaFolder>;
  delete(id: string): Promise<void>;
}
