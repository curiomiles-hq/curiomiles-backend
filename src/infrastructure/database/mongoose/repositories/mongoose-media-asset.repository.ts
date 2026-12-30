import { Types, type PipelineStage } from 'mongoose';
import type { MediaAsset } from '../../../../domain/entities/media-asset.entity.js';
import type {
  MediaAssetListFilter,
  MediaAssetListResult,
  MediaAssetRepository,
  MediaTagSummary,
} from '../../../../domain/repositories/media-asset.repository.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import { toMediaAssetEntity, type MediaAssetRecord } from '../mappers/media.mapper.js';
import { stripDocumentMeta } from '../strip-document-meta.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseMediaAssetRepository implements MediaAssetRepository {
  async list(filter: MediaAssetListFilter): Promise<MediaAssetListResult> {
    const query: Record<string, unknown> = {};
    if (filter.folderId) {
      query.folderId = filter.folderId;
    }
    const andClauses: Array<Record<string, unknown>> = [];
    if (filter.mediaType) {
      const mimePrefix = filter.mediaType === 'video' ? 'video/' : 'image/';
      andClauses.push({
        $or: [
          { mediaType: filter.mediaType },
          { mediaType: { $exists: false }, mimeType: { $regex: `^${mimePrefix}` } },
        ],
      });
    }
    if (filter.source === 'internal') {
      andClauses.push({ $or: [{ source: 'internal' }, { source: { $exists: false } }] });
    } else if (filter.source) {
      query.source = filter.source;
    }
    if (andClauses.length > 0) {
      query.$and = andClauses;
    }
    if (filter.destinationId) {
      query.destinationId = filter.destinationId;
    }
    if (filter.tag) {
      query.tags = { $regex: `^${escapeRegex(filter.tag)}$`, $options: 'i' };
    }
    if (filter.q) {
      const pattern = escapeRegex(filter.q);
      query.$or = [
        { title: { $regex: pattern, $options: 'i' } },
        { fileName: { $regex: pattern, $options: 'i' } },
        { alt: { $regex: pattern, $options: 'i' } },
      ];
    }
    const [docs, total] = await Promise.all([
      MediaAssetModel.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip((filter.page - 1) * filter.limit)
        .limit(filter.limit)
        .lean<MediaAssetRecord[]>(),
      MediaAssetModel.countDocuments(query),
    ]);
    return { items: docs.map(toMediaAssetEntity), total };
  }

  async countByFolder(): Promise<Map<string, number>> {
    const rows = await MediaAssetModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$folderId', count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [row._id, row.count]));
  }

  async listByFolderId(folderId: string): Promise<MediaAsset[]> {
    const docs = await MediaAssetModel.find({ folderId }).lean<MediaAssetRecord[]>();
    return docs.map(toMediaAssetEntity);
  }

  async findById(id: string): Promise<MediaAsset | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await MediaAssetModel.findById(objectId).lean<MediaAssetRecord | null>();
    return doc ? toMediaAssetEntity(doc) : null;
  }

  async findByIds(ids: string[]): Promise<MediaAsset[]> {
    const objectIds = ids
      .map((id) => parseObjectId(id))
      .filter((objectId): objectId is Types.ObjectId => objectId !== null);
    if (objectIds.length === 0) return [];
    const docs = await MediaAssetModel.find({ _id: { $in: objectIds } }).lean<MediaAssetRecord[]>();
    return docs.map(toMediaAssetEntity);
  }

  generateId(): string {
    return new Types.ObjectId().toHexString();
  }

  async insert(asset: MediaAsset): Promise<MediaAsset> {
    const props = asset.toProps();
    const objectId = parseObjectId(props.id);
    if (!objectId) {
      throw new Error(`Invalid media asset id: ${props.id}`);
    }
    const fields = stripDocumentMeta(props);
    const created = await MediaAssetModel.create({ _id: objectId, ...fields });
    return toMediaAssetEntity(created.toObject() as unknown as MediaAssetRecord);
  }

  async save(asset: MediaAsset): Promise<MediaAsset> {
    const props = asset.toProps();
    const id = props.id;
    const fields = stripDocumentMeta(props);
    if (!id) {
      const created = await MediaAssetModel.create(fields);
      return toMediaAssetEntity(created.toObject() as unknown as MediaAssetRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid media asset id: ${id}`);
    }
    const updated = await MediaAssetModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<MediaAssetRecord | null>();
    if (!updated) {
      throw new Error(`Media asset not found while saving: ${id}`);
    }
    return toMediaAssetEntity(updated);
  }

  async delete(id: string): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) return;
    await MediaAssetModel.findByIdAndDelete(objectId);
  }

  async deleteByFolderId(folderId: string): Promise<void> {
    await MediaAssetModel.deleteMany({ folderId });
  }

  async listTags(q?: string): Promise<MediaTagSummary[]> {
    const query = q?.trim() ?? '';
    const pipeline: PipelineStage[] = [
      { $unwind: '$tags' },
      {
        $group: {
          _id: { $toLower: '$tags' },
          name: { $min: '$tags' },
          assetCount: { $sum: 1 },
        },
      },
      ...(query
        ? [
            {
              $match: { _id: { $regex: `^${escapeRegex(query)}`, $options: 'i' } },
            } as PipelineStage,
          ]
        : []),
      { $sort: { assetCount: -1, name: 1 } },
      { $project: { _id: 0, name: 1, assetCount: 1 } },
    ];
    return MediaAssetModel.aggregate<MediaTagSummary>(pipeline);
  }
}
