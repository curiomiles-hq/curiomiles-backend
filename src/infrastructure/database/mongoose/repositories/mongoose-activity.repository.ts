import type { QueryFilter } from 'mongoose';
import type { Activity } from '../../../../domain/entities/activity.entity.js';
import type {
  ActivityListPage,
  ActivityListQuery,
  ActivityRepository,
} from '../../../../domain/repositories/activity.repository.js';
import { ActivityModel } from '../models/activity.model.js';
import { toActivityEntity, type ActivityRecord } from '../mappers/activity.mapper.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseActivityRepository implements ActivityRepository {
  async list(query: ActivityListQuery): Promise<ActivityListPage> {
    const filter: QueryFilter<ActivityRecord> = {};

    if (query.q) {
      filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
    }
    if (query.destination) {
      filter.destination = query.destination;
    }
    if (query.categoryId) {
      filter.categoryId = query.categoryId;
    }
    if (query.durationMinutes !== undefined) {
      filter.durationMinutes = query.durationMinutes;
    }

    const skip = (query.page - 1) * query.limit;

    const [docs, total, destinations] = await Promise.all([
      ActivityModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<ActivityRecord[]>(),
      ActivityModel.countDocuments(filter),
      ActivityModel.distinct<string>('destination'),
    ]);

    return {
      items: docs.map(toActivityEntity),
      total,
      facets: {
        destinations: destinations.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        ),
      },
    };
  }

  async findById(id: string): Promise<Activity | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await ActivityModel.findById(objectId).lean<ActivityRecord | null>();
    return doc ? toActivityEntity(doc) : null;
  }

  async save(activity: Activity): Promise<Activity> {
    const { id, ...fields } = activity.toProps();
    if (!id) {
      const created = await ActivityModel.create(fields);
      return toActivityEntity(created.toObject() as unknown as ActivityRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid activity id: ${id}`);
    }
    const updated = await ActivityModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<ActivityRecord | null>();
    if (!updated) {
      throw new Error(`Activity not found while saving: ${id}`);
    }
    return toActivityEntity(updated);
  }
}
