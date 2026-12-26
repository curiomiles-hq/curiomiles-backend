import type {
  StayOption,
  StayOptionCategory,
} from '../../../../domain/entities/stay-option.entity.js';
import type { StayOptionRepository } from '../../../../domain/repositories/stay-option.repository.js';
import { StayOptionModel } from '../models/stay-option.model.js';
import { toStayOptionEntity, type StayOptionRecord } from '../mappers/stay-option.mapper.js';

export class MongooseStayOptionRepository implements StayOptionRepository {
  async listAll(): Promise<StayOption[]> {
    const docs = await StayOptionModel.find()
      .sort({ category: 1, name: 1 })
      .lean<StayOptionRecord[]>();
    return docs.map(toStayOptionEntity);
  }

  async listByCategory(category: StayOptionCategory): Promise<StayOption[]> {
    const docs = await StayOptionModel.find({ category })
      .sort({ name: 1 })
      .lean<StayOptionRecord[]>();
    return docs.map(toStayOptionEntity);
  }

  async findByIds(ids: string[]): Promise<StayOption[]> {
    if (ids.length === 0) {
      return [];
    }
    const docs = await StayOptionModel.find({ id: { $in: ids } }).lean<StayOptionRecord[]>();
    return docs.map(toStayOptionEntity);
  }

  async findByName(category: StayOptionCategory, name: string): Promise<StayOption | null> {
    const doc = await StayOptionModel.findOne({
      category,
      nameKey: name.trim().toLowerCase(),
    }).lean<StayOptionRecord | null>();
    return doc ? toStayOptionEntity(doc) : null;
  }

  async save(option: StayOption): Promise<StayOption> {
    const props = option.toProps();
    await StayOptionModel.updateOne(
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
}
