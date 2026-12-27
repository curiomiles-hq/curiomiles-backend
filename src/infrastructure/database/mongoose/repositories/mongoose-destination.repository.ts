import type { QueryFilter } from 'mongoose';
import type { Destination } from '../../../../domain/entities/destination.entity.js';
import type {
  DestinationListQuery,
  DestinationRepository,
} from '../../../../domain/repositories/destination.repository.js';
import { escapeRegexLiteral, normalizeGeoText } from '../../../../domain/services/geo-text.js';
import { DestinationModel } from '../models/destination.model.js';
import { toDestinationEntity, type DestinationRecord } from '../mappers/destination.mapper.js';
import { stripDocumentMeta } from '../strip-document-meta.js';
import { parseObjectId } from '../object-id.js';

type StatusValue = 'draft' | 'pending_review' | 'verified' | 'published' | 'archived';

function resolveStatusSet(query: DestinationListQuery): StatusValue[] | null {
  let allowed: Set<StatusValue> | null = null;
  const intersect = (values: StatusValue[]) => {
    if (!allowed) {
      allowed = new Set(values);
    } else {
      allowed = new Set(values.filter((value) => allowed?.has(value)));
    }
  };
  if (query.status) {
    intersect([query.status]);
  }
  if (query.verificationStatus === 'unverified') {
    intersect(['draft', 'archived']);
  } else if (query.verificationStatus === 'pending') {
    intersect(['pending_review']);
  } else if (query.verificationStatus === 'verified') {
    intersect(['verified', 'published']);
  }
  if (query.publicationStatus === 'draft') {
    intersect(['draft', 'pending_review', 'verified']);
  } else if (query.publicationStatus === 'published') {
    intersect(['published']);
  } else if (query.publicationStatus === 'archived') {
    intersect(['archived']);
  }
  return allowed ? Array.from(allowed) : null;
}

export class MongooseDestinationRepository implements DestinationRepository {
  async list(query: DestinationListQuery): Promise<{ items: Destination[]; total: number }> {
    const filter: QueryFilter<DestinationRecord> = {};
    if (query.categoryId) filter.categoryId = query.categoryId;
    if (query.subcategoryId) filter.subcategoryId = query.subcategoryId;
    if (query.countryCode) filter.countryCode = query.countryCode.toUpperCase();
    if (query.createdBy) filter.createdBy = query.createdBy;
    const statuses = resolveStatusSet(query);
    if (statuses) {
      filter.status = statuses.length === 0 ? { $in: [] } : { $in: statuses };
    }
    if (query.q?.trim()) {
      const raw = query.q.trim();
      const normalized = normalizeGeoText(raw) || raw.toLowerCase();
      const escapedRaw = escapeRegexLiteral(raw);
      const escapedNorm = escapeRegexLiteral(normalized);
      filter.$or = [
        { nameKey: normalized },
        { nameKey: { $regex: `^${escapedNorm}` } },
        { name: { $regex: `^${escapedRaw}`, $options: 'i' } },
        { admin1Name: { $regex: `^${escapedRaw}`, $options: 'i' } },
        { admin2Name: { $regex: `^${escapedRaw}`, $options: 'i' } },
        { cityName: { $regex: `^${escapedRaw}`, $options: 'i' } },
      ];
    }
    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      DestinationModel.find(filter)
        .sort({ updatedAt: -1, name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<DestinationRecord[]>(),
      DestinationModel.countDocuments(filter),
    ]);
    return { items: docs.map(toDestinationEntity), total };
  }

  async findById(id: string): Promise<Destination | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await DestinationModel.findById(objectId).lean<DestinationRecord | null>();
    return doc ? toDestinationEntity(doc) : null;
  }

  async save(destination: Destination): Promise<Destination> {
    const props = destination.toProps();
    const id = props.id;
    const fields = {
      ...stripDocumentMeta(props),
      location: { type: 'Point' as const, coordinates: [props.longitude, props.latitude] },
    };
    if (!id) {
      const created = await DestinationModel.create(fields);
      return toDestinationEntity(created.toObject() as unknown as DestinationRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid destination id: ${id}`);
    }
    const updated = await DestinationModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<DestinationRecord | null>();
    if (!updated) {
      throw new Error(`Destination not found while saving: ${id}`);
    }
    return toDestinationEntity(updated);
  }

  async findDuplicates(
    nameKey: string,
    countryCode: string,
    excludeId?: string,
  ): Promise<Destination[]> {
    const filter: QueryFilter<DestinationRecord> = {
      nameKey,
      countryCode: countryCode.toUpperCase(),
    };
    if (excludeId) {
      const objectId = parseObjectId(excludeId);
      if (objectId) filter._id = { $ne: objectId };
    }
    const docs = await DestinationModel.find(filter).limit(10).lean<DestinationRecord[]>();
    return docs.map(toDestinationEntity);
  }

  async findGeoPlaceIdsByDestinationCategory(categoryId: string): Promise<string[]> {
    const ids = await DestinationModel.distinct<string>('geoPlaceId', {
      $or: [{ categoryId }, { subcategoryId: categoryId }],
      geoPlaceId: { $ne: null },
    });
    return ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
  }

  async countAll(): Promise<number> {
    return DestinationModel.countDocuments({});
  }

  async countByStatus(status: Destination['status']): Promise<number> {
    return DestinationModel.countDocuments({ status });
  }
}
