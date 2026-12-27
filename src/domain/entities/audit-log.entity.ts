export interface AuditLogProps {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}
