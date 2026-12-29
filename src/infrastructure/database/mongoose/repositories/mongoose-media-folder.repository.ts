import type { MediaFolder } from '../../../../domain/entities/media-folder.entity.js';
import type { MediaFolderRepository } from '../../../../domain/repositories/media-folder.repository.js';
import { MediaFolderModel } from '../models/media-folder.model.js';
import { toMediaFolderEntity, type MediaFolderRecord } from '../mappers/media.mapper.js';
import { stripDocumentMeta } from '../strip-document-meta.js';
import { parseObjectId } from '../object-id.js';

export class MongooseMediaFolderRepository implements MediaFolderRepository {
  async list(): Promise<MediaFolder[]> {
    const docs = await MediaFolderModel.find({})
      .sort({ name: 1, _id: 1 })
      .lean<MediaFolderRecord[]>();
    return docs.map(toMediaFolderEntity);
  }

  async findById(id: string): Promise<MediaFolder | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await MediaFolderModel.findById(objectId).lean<MediaFolderRecord | null>();
    return doc ? toMediaFolderEntity(doc) : null;
  }

  async findByName(nameKey: string): Promise<MediaFolder | null> {
    const doc = await MediaFolderModel.findOne({ nameKey }).lean<MediaFolderRecord | null>();
    return doc ? toMediaFolderEntity(doc) : null;
  }

  async save(folder: MediaFolder): Promise<MediaFolder> {
    const props = folder.toProps();
    const id = props.id;
    const fields = stripDocumentMeta(props);
    if (!id) {
      const created = await MediaFolderModel.create(fields);
      return toMediaFolderEntity(created.toObject() as unknown as MediaFolderRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid media folder id: ${id}`);
    }
    const updated = await MediaFolderModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<MediaFolderRecord | null>();
    if (!updated) {
      throw new Error(`Media folder not found while saving: ${id}`);
    }
    return toMediaFolderEntity(updated);
  }

  async delete(id: string): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) return;
    await MediaFolderModel.findByIdAndDelete(objectId);
  }
}
