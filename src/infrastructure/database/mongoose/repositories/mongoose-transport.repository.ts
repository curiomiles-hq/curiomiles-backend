import type { QueryFilter } from 'mongoose';
import type { Transport } from '../../../../domain/entities/transport.entity.js';
import type {
  TransportListPage,
  TransportListQuery,
  TransportRepository,
} from '../../../../domain/repositories/transport.repository.js';
import { TransportModel } from '../models/transport.model.js';
import { toTransportEntity, type TransportRecord } from '../mappers/transport.mapper.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseTransportRepository implements TransportRepository {
  async list(query: TransportListQuery): Promise<TransportListPage> {
    const filter: QueryFilter<TransportRecord> = {};

    if (query.q) {
      filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
    }
    if (query.kindId) {
      filter.kindId = query.kindId;
    }
    if (query.drivenById) {
      filter.drivenById = query.drivenById;
    }

    const skip = (query.page - 1) * query.limit;

    const [docs, total] = await Promise.all([
      TransportModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<TransportRecord[]>(),
      TransportModel.countDocuments(filter),
    ]);

    return {
      items: docs.map(toTransportEntity),
      total,
    };
  }

  async findById(id: string): Promise<Transport | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await TransportModel.findById(objectId).lean<TransportRecord | null>();
    return doc ? toTransportEntity(doc) : null;
  }

  async save(transport: Transport): Promise<Transport> {
    const { id, ...fields } = transport.toProps();
    if (!id) {
      const created = await TransportModel.create(fields);
      return toTransportEntity(created.toObject() as unknown as TransportRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid transport id: ${id}`);
    }
    const updated = await TransportModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<TransportRecord | null>();
    if (!updated) {
      throw new Error(`Transport not found while saving: ${id}`);
    }
    return toTransportEntity(updated);
  }
}
