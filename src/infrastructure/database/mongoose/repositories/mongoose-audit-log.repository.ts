import type { AuditLogProps } from '../../../../domain/entities/audit-log.entity.js';
import type {
  AuditLogCreateInput,
  AuditLogRepository,
} from '../../../../domain/repositories/audit-log.repository.js';
import { AuditLogModel } from '../models/audit-log.model.js';
import { toAuditLogProps, type AuditLogRecord } from '../mappers/destination.mapper.js';

export class MongooseAuditLogRepository implements AuditLogRepository {
  async create(entry: AuditLogCreateInput): Promise<AuditLogProps> {
    const created = await AuditLogModel.create({
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary,
      metadata: entry.metadata ?? {},
    });
    return toAuditLogProps(created.toObject() as unknown as AuditLogRecord);
  }

  async listRecent(limit: number): Promise<AuditLogProps[]> {
    const docs = await AuditLogModel.find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean<AuditLogRecord[]>();
    return docs.map(toAuditLogProps);
  }

  async listByEntity(
    entityType: string,
    entityId: string,
    limit: number,
  ): Promise<AuditLogProps[]> {
    const docs = await AuditLogModel.find({ entityType, entityId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean<AuditLogRecord[]>();
    return docs.map(toAuditLogProps);
  }
}
