import { getDb, type Database } from "@/db";
import { auditLogs } from "@/db/schema";

export interface CreateAuditLogInput {
  actorUserId?: string | null;
  organizationId?: string | null;
  fundId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditRepository {
  insert(entry: CreateAuditLogInput): Promise<void>;
}

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: Database = getDb()) {}

  async insert(entry: CreateAuditLogInput): Promise<void> {
    await this.db.insert(auditLogs).values({
      actorUserId: entry.actorUserId ?? null,
      organizationId: entry.organizationId ?? null,
      fundId: entry.fundId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      oldValues: entry.oldValues ?? null,
      newValues: entry.newValues ?? null,
      reason: entry.reason ?? null,
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
    });
  }
}
