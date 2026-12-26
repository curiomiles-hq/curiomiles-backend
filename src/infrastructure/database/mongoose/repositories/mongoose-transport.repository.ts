import type { QueryFilter } from 'mongoose';
import type { Transport } from '../../../../domain/entities/transport.entity.js';
import type {
  TransportListPage,
  TransportListQuery,
  TransportRepository,
} from '../../../../domain/repositories/transport.repository.js';
import { TransportModel } from '../models/transport.model.js';
import { toTransportEntity, type TransportRecord } from '../mappers/transport.mapper.js';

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
        .sort({ name: 1, id: 1 })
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
    const doc = await TransportModel.findOne({ id }).lean<TransportRecord | null>();
    return doc ? toTransportEntity(doc) : null;
  }

  async save(transport: Transport): Promise<Transport> {
    const props = transport.toProps();
    await TransportModel.updateOne({ id: props.id }, { $set: props }, { upsert: true });
    return transport;
  }
}
