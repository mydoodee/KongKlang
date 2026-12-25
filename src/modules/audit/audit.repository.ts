import { and, count, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { auditLogs, userProfiles, users } from "@/db/schema";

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

export interface AuditLogFilter {
  organizationId: string;
  fundId?: string;
  action?: string;
  entityType?: string;
  from?: Date;
  to?: Date;
  limit: number;
  offset: number;
}

export interface AuditLogEntryDTO {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  organizationId: string | null;
  fundId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  reason: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditRepository {
  insert(entry: CreateAuditLogInput): Promise<void>;
  list?(
    filter: AuditLogFilter
  ): Promise<{ items: AuditLogEntryDTO[]; total: number }>;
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

  async list(
    filter: AuditLogFilter
  ): Promise<{ items: AuditLogEntryDTO[]; total: number }> {
    const conditions: SQL[] = [
      eq(auditLogs.organizationId, filter.organizationId),
    ];
    if (filter.fundId) {
      conditions.push(eq(auditLogs.fundId, filter.fundId));
    }
    if (filter.action) {
      conditions.push(eq(auditLogs.action, filter.action));
    }
    if (filter.entityType) {
      conditions.push(eq(auditLogs.entityType, filter.entityType));
    }
    if (filter.from) {
      conditions.push(gte(auditLogs.createdAt, filter.from));
    }
    if (filter.to) {
      conditions.push(lte(auditLogs.createdAt, filter.to));
    }

    const whereClause = and(...conditions);

    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          log: auditLogs,
          actorName: userProfiles.displayName,
          actorEmail: users.email,
        })
        .from(auditLogs)
        .leftJoin(users, eq(users.id, auditLogs.actorUserId))
        .leftJoin(userProfiles, eq(userProfiles.userId, auditLogs.actorUserId))
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(filter.limit)
        .offset(filter.offset),
      this.db
        .select({ total: count() })
        .from(auditLogs)
        .where(whereClause),
    ]);

    return {
      total: Number(totalRows[0]?.total ?? 0),
      items: rows.map((r) => ({
        id: r.log.id,
        actorUserId: r.log.actorUserId,
        actorName: r.actorName,
        actorEmail: r.actorEmail,
        organizationId: r.log.organizationId,
        fundId: r.log.fundId,
        action: r.log.action,
        entityType: r.log.entityType,
        entityId: r.log.entityId,
        oldValues: r.log.oldValues,
        newValues: r.log.newValues,
        reason: r.log.reason,
        ipAddress: r.log.ipAddress,
        createdAt: r.log.createdAt.toISOString(),
      })),
    };
  }
}
