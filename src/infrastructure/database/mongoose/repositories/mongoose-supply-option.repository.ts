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
    const doc = await SupplyOptionModel.findOne({ id }).lean<SupplyOptionRecord | null>();
    return doc ? toSupplyOptionEntity(doc) : null;
  }

  async findByIds(ids: string[]): Promise<SupplyOption[]> {
    if (ids.length === 0) {
      return [];
    }
    const docs = await SupplyOptionModel.find({ id: { $in: ids } }).lean<SupplyOptionRecord[]>();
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
    const props = option.toProps();
    await SupplyOptionModel.updateOne(
      { id: props.id },
      {
        $set: {
          ...props,
          nameKey: props.name.trim().toLowerCase(),
        },
      },
      { upsert: true },
    );
    return option;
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
    await SupplyOptionModel.deleteOne({ id });
  }
}
