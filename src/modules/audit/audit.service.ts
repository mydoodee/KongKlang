import { logger, sanitizeForLog } from "@/lib/logger";
import {
  DrizzleAuditRepository,
  type AuditRepository,
  type CreateAuditLogInput,
} from "@/modules/audit/audit.repository";

export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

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
}

export function createAuditService(): AuditService {
  return new AuditService(new DrizzleAuditRepository());
}
