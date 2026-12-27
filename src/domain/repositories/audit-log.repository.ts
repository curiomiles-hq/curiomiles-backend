import type { AuditLogProps } from '../entities/audit-log.entity.js';

export interface AuditLogCreateInput {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AuditLogRepository {
  create(entry: AuditLogCreateInput): Promise<AuditLogProps>;
  listRecent(limit: number): Promise<AuditLogProps[]>;
  listByEntity(entityType: string, entityId: string, limit: number): Promise<AuditLogProps[]>;
}
