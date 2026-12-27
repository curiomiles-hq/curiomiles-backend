import type { QueryFilter } from 'mongoose';
import type {
  ImportErrorEntry,
  ImportJob,
  ImportJobMutableFields,
} from '../../../../domain/entities/import-job.entity.js';
import type {
  ImportJobListQuery,
  ImportJobRepository,
} from '../../../../domain/repositories/import-job.repository.js';
import { ImportJobModel } from '../models/import-job.model.js';
import { toImportJobEntity, type ImportJobRecord } from '../mappers/destination.mapper.js';
import { stripDocumentMeta } from '../strip-document-meta.js';
import { parseObjectId } from '../object-id.js';

export class MongooseImportJobRepository implements ImportJobRepository {
  async create(job: ImportJob): Promise<ImportJob> {
    const fields = stripDocumentMeta(job.toProps());
    const created = await ImportJobModel.create(fields);
    return toImportJobEntity(created.toObject() as unknown as ImportJobRecord);
  }

  async update(id: string, fields: ImportJobMutableFields): Promise<ImportJob | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const updated = await ImportJobModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<ImportJobRecord | null>();
    return updated ? toImportJobEntity(updated) : null;
  }

  async appendError(id: string, entry: ImportErrorEntry, maxEntries: number): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) return;
    await ImportJobModel.updateOne(
      { _id: objectId },
      { $push: { errorLog: { $each: [entry], $slice: -maxEntries } } },
    );
  }

  async findById(id: string): Promise<ImportJob | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await ImportJobModel.findById(objectId).lean<ImportJobRecord | null>();
    return doc ? toImportJobEntity(doc) : null;
  }

  async list(query: ImportJobListQuery): Promise<{ items: ImportJob[]; total: number }> {
    const filter: QueryFilter<ImportJobRecord> = {};
    if (query.status) filter.status = query.status;
    if (query.countryCode) filter.countryCode = query.countryCode.toUpperCase();
    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      ImportJobModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean<ImportJobRecord[]>(),
      ImportJobModel.countDocuments(filter),
    ]);
    return { items: docs.map(toImportJobEntity), total };
  }

  async listRecent(limit: number): Promise<ImportJob[]> {
    const docs = await ImportJobModel.find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean<ImportJobRecord[]>();
    return docs.map(toImportJobEntity);
  }

  async countFailed(): Promise<number> {
    return ImportJobModel.countDocuments({ status: 'failed' });
  }

  async findRunningByCountry(countryCode: string): Promise<ImportJob | null> {
    const doc = await ImportJobModel.findOne({
      countryCode: countryCode.toUpperCase(),
      status: { $in: ['queued', 'running'] },
    })
      .sort({ createdAt: -1 })
      .lean<ImportJobRecord | null>();
    return doc ? toImportJobEntity(doc) : null;
  }
}
