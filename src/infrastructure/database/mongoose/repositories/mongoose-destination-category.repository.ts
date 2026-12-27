import type { DestinationCategory } from '../../../../domain/entities/destination-category.entity.js';
import type { DestinationCategoryRepository } from '../../../../domain/repositories/destination-category.repository.js';
import { DestinationCategoryModel } from '../models/destination-category.model.js';
import {
  toDestinationCategoryEntity,
  type DestinationCategoryRecord,
} from '../mappers/destination.mapper.js';
import { stripDocumentMeta } from '../strip-document-meta.js';
import { parseObjectId } from '../object-id.js';

export class MongooseDestinationCategoryRepository implements DestinationCategoryRepository {
  async list(includeInactive: boolean): Promise<DestinationCategory[]> {
    const filter = includeInactive ? {} : { isActive: true };
    const docs = await DestinationCategoryModel.find(filter)
      .sort({ sortOrder: 1, name: 1, _id: 1 })
      .lean<DestinationCategoryRecord[]>();
    return docs.map(toDestinationCategoryEntity);
  }

  async findById(id: string): Promise<DestinationCategory | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await DestinationCategoryModel.findById(
      objectId,
    ).lean<DestinationCategoryRecord | null>();
    return doc ? toDestinationCategoryEntity(doc) : null;
  }

  async findByName(nameKey: string): Promise<DestinationCategory | null> {
    const doc = await DestinationCategoryModel.findOne({
      nameKey,
    }).lean<DestinationCategoryRecord | null>();
    return doc ? toDestinationCategoryEntity(doc) : null;
  }

  async save(category: DestinationCategory): Promise<DestinationCategory> {
    const props = category.toProps();
    const id = props.id;
    const fields = stripDocumentMeta(props);
    if (!id) {
      const created = await DestinationCategoryModel.create(fields);
      return toDestinationCategoryEntity(
        created.toObject() as unknown as DestinationCategoryRecord,
      );
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid destination category id: ${id}`);
    }
    const updated = await DestinationCategoryModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<DestinationCategoryRecord | null>();
    if (!updated) {
      throw new Error(`Destination category not found while saving: ${id}`);
    }
    return toDestinationCategoryEntity(updated);
  }
}
