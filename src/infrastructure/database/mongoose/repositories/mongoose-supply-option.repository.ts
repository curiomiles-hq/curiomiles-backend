import type {
  SupplyOption,
  SupplyOptionCategory,
} from '../../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../../domain/repositories/supply-option.repository.js';
import { ActivityModel } from '../models/activity.model.js';
import { StayModel } from '../models/stay.model.js';
import { TransportModel } from '../models/transport.model.js';
import { SupplyOptionModel } from '../models/supply-option.model.js';
import { toSupplyOptionEntity, type SupplyOptionRecord } from '../mappers/supply-option.mapper.js';
import { parseObjectId } from '../object-id.js';

export class MongooseSupplyOptionRepository implements SupplyOptionRepository {
  async listAll(): Promise<SupplyOption[]> {
    const docs = await SupplyOptionModel.find()
      .sort({ category: 1, name: 1 })
      .lean<SupplyOptionRecord[]>();
    return docs.map(toSupplyOptionEntity);
  }

  async listByCategory(category: SupplyOptionCategory): Promise<SupplyOption[]> {
    const docs = await SupplyOptionModel.find({ category })
      .sort({ name: 1 })
      .lean<SupplyOptionRecord[]>();
    return docs.map(toSupplyOptionEntity);
  }

  async findById(id: string): Promise<SupplyOption | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await SupplyOptionModel.findById(objectId).lean<SupplyOptionRecord | null>();
    return doc ? toSupplyOptionEntity(doc) : null;
  }

  async findByIds(ids: string[]): Promise<SupplyOption[]> {
    if (ids.length === 0) {
      return [];
    }
    const objectIds = ids
      .map((id) => parseObjectId(id))
      .filter((id): id is NonNullable<typeof id> => id !== null);
    if (objectIds.length === 0) {
      return [];
    }
    const docs = await SupplyOptionModel.find({ _id: { $in: objectIds } }).lean<
      SupplyOptionRecord[]
    >();
    return docs.map(toSupplyOptionEntity);
  }

  async findByName(category: SupplyOptionCategory, name: string): Promise<SupplyOption | null> {
    const doc = await SupplyOptionModel.findOne({
      category,
      nameKey: name.trim().toLowerCase(),
    }).lean<SupplyOptionRecord | null>();
    return doc ? toSupplyOptionEntity(doc) : null;
  }

  async save(option: SupplyOption): Promise<SupplyOption> {
    const { id, ...fields } = option.toProps();
    const documentFields = { ...fields, nameKey: fields.name.trim().toLowerCase() };
    if (!id) {
      const created = await SupplyOptionModel.create(documentFields);
      return toSupplyOptionEntity(created.toObject() as unknown as SupplyOptionRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid supply option id: ${id}`);
    }
    const updated = await SupplyOptionModel.findByIdAndUpdate(
      objectId,
      { $set: documentFields },
      { returnDocument: 'after' },
    ).lean<SupplyOptionRecord | null>();
    if (!updated) {
      throw new Error(`Supply option not found while saving: ${id}`);
    }
    return toSupplyOptionEntity(updated);
  }

  async isInUse(id: string): Promise<boolean> {
    const [stay, transport, activity] = await Promise.all([
      StayModel.exists({
        $or: [{ typeId: id }, { hotelCategoryId: id }, { roomOptionIds: id }, { amenityIds: id }],
      }),
      TransportModel.exists({ $or: [{ kindId: id }, { drivenById: id }] }),
      ActivityModel.exists({ categoryId: id }),
    ]);
    return Boolean(stay || transport || activity);
  }

  async remove(id: string): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return;
    }
    await SupplyOptionModel.deleteOne({ _id: objectId });
  }
}
