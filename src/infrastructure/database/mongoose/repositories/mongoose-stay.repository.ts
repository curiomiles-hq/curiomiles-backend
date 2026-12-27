import type { QueryFilter } from 'mongoose';
import type { Stay } from '../../../../domain/entities/stay.entity.js';
import type {
  StayListPage,
  StayListQuery,
  StayRepository,
} from '../../../../domain/repositories/stay.repository.js';
import { StayModel } from '../models/stay.model.js';
import { toStayEntity, type StayRecord } from '../mappers/stay.mapper.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseStayRepository implements StayRepository {
  async list(query: StayListQuery): Promise<StayListPage> {
    const filter: QueryFilter<StayRecord> = {};

    if (query.q) {
      filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
    }
    if (query.destination) {
      filter.destination = query.destination;
    }
    if (query.location) {
      filter.location = query.location;
    }
    if (query.typeId) {
      filter.typeId = query.typeId;
    }
    if (query.hotelCategoryId) {
      filter.hotelCategoryId = query.hotelCategoryId;
    }
    if (query.starRating !== undefined) {
      filter.starRating = query.starRating;
    }
    if (query.status) {
      filter.status = query.status;
    }
    if (query.roomOptionIds?.length) {
      filter.roomOptionIds = { $in: query.roomOptionIds };
    }
    if (query.amenityIds?.length) {
      filter.amenityIds = { $in: query.amenityIds };
    }

    const skip = (query.page - 1) * query.limit;

    const [docs, total, destinations, locations] = await Promise.all([
      StayModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<StayRecord[]>(),
      StayModel.countDocuments(filter),
      StayModel.distinct<string>('destination'),
      StayModel.distinct<string>('location'),
    ]);

    return {
      items: docs.map(toStayEntity),
      total,
      facets: {
        destinations: destinations.filter((value): value is string => typeof value === 'string'),
        locations: locations.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        ),
      },
    };
  }

  async findById(id: string): Promise<Stay | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await StayModel.findById(objectId).lean<StayRecord | null>();
    return doc ? toStayEntity(doc) : null;
  }

  async save(stay: Stay): Promise<Stay> {
    const { id, ...fields } = stay.toProps();
    if (!id) {
      const created = await StayModel.create(fields);
      return toStayEntity(created.toObject() as unknown as StayRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid stay id: ${id}`);
    }
    const updated = await StayModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<StayRecord | null>();
    if (!updated) {
      throw new Error(`Stay not found while saving: ${id}`);
    }
    return toStayEntity(updated);
  }
}
