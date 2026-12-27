import { Schema, model } from 'mongoose';

const auditLogSchema = new Schema(
  {
    actorId: { type: String, default: null, index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    summary: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { collection: 'auditLogs', timestamps: true },
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel = model('AuditLog', auditLogSchema);
