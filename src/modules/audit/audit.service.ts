import { logger, sanitizeForLog } from "@/lib/logger";
import {
  DrizzleAuditRepository,
  type AuditLogEntryDTO,
  type AuditRepository,
  type CreateAuditLogInput,
} from "@/modules/audit/audit.repository";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";
import type { AuditLogQueryInput } from "@/modules/reports/reports.validation";

export type { AuditLogEntryDTO };

export class AuditService {
  constructor(
    private readonly repository: AuditRepository,
    private permissions?: PermissionService
  ) {}

  private getPermissions(): PermissionService {
    if (!this.permissions) {
      this.permissions = createPermissionService();
    }
    return this.permissions;
  }

  async record(input: CreateAuditLogInput): Promise<void> {
    try {
      await this.repository.insert({
        ...input,
        oldValues: input.oldValues
          ? (sanitizeForLog(input.oldValues) as Record<string, unknown>)
          : null,
        newValues: input.newValues
          ? (sanitizeForLog(input.newValues) as Record<string, unknown>)
          : null,
      });
    } catch (error) {
      logger.error("Failed to persist audit log", {
        action: input.action,
        entityType: input.entityType,
        error,
      });
    }
  }

  async listOrganizationAuditLogs(
    actorUserId: string,
    organizationId: string,
    query: AuditLogQueryInput
  ): Promise<{ items: AuditLogEntryDTO[]; total: number }> {
    await this.getPermissions().assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.AUDIT_VIEW
    );

    if (!this.repository.list) {
      return { items: [], total: 0 };
    }

    return this.repository.list({
      organizationId,
      action: query.action,
      entityType: query.entityType,
      from: query.from ? new Date(`${query.from}T00:00:00.000+07:00`) : undefined,
      to: query.to ? new Date(`${query.to}T23:59:59.999+07:00`) : undefined,
      limit: query.limit,
      offset: query.offset,
    });
  }

  async listFundAuditLogs(
    actorUserId: string,
    fundId: string,
    query: AuditLogQueryInput
  ): Promise<{ items: AuditLogEntryDTO[]; total: number }> {
    const access = await this.getPermissions().assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.AUDIT_VIEW
    );

    if (!this.repository.list) {
      return { items: [], total: 0 };
    }

    return this.repository.list({
      organizationId: access.organizationId,
      fundId,
      action: query.action,
      entityType: query.entityType,
      from: query.from ? new Date(`${query.from}T00:00:00.000+07:00`) : undefined,
      to: query.to ? new Date(`${query.to}T23:59:59.999+07:00`) : undefined,
      limit: query.limit,
      offset: query.offset,
    });
  }
}

export function createAuditService(): AuditService {
  return new AuditService(new DrizzleAuditRepository());
}
