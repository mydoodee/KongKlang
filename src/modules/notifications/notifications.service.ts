import { and, count, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  fundMembers,
  fundPolicies,
  funds,
  notifications,
  roles,
} from "@/db/schema";
import { logger } from "@/lib/logger";
import { toMinorUnits } from "@/lib/money";
import { createLedgerService } from "@/modules/ledger/ledger.service";
import { ROLE_CODES } from "@/modules/memberships/rbac.constants";

export type NotificationType =
  | "CONTRIBUTION_SUBMITTED"
  | "CONTRIBUTION_CONFIRMED"
  | "CONTRIBUTION_REJECTED"
  | "EXPENSE_POSTED"
  | "APPROVAL_REQUESTED"
  | "APPROVAL_APPROVED"
  | "APPROVAL_REJECTED"
  | "SETTLEMENT_SUBMITTED"
  | "SETTLEMENT_CONFIRMED"
  | "SETTLEMENT_REJECTED"
  | "LOW_BALANCE_ALERT"
  | "INVITATION_ACCEPTED"
  | "FUND_CLOSED";

export interface CreateNotificationInput {
  organizationId?: string | null;
  fundId?: string | null;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl?: string | null;
}

export interface NotificationDTO {
  id: string;
  organizationId: string | null;
  fundId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export class NotificationsService {
  constructor(private readonly db: Database = getDb()) {}

  async createMany(items: CreateNotificationInput[]): Promise<void> {
    if (items.length === 0) return;
    try {
      await this.db.insert(notifications).values(
        items.map((item) => ({
          organizationId: item.organizationId ?? null,
          fundId: item.fundId ?? null,
          recipientUserId: item.recipientUserId,
          type: item.type,
          title: item.title,
          body: item.body,
          linkUrl: item.linkUrl ?? null,
          isRead: false,
        }))
      );
    } catch (error) {
      logger.error("Failed to create notifications", { error });
    }
  }

  async notifyFundRoles(params: {
    organizationId: string;
    fundId: string;
    roleCodes: string[];
    excludeUserId?: string;
    type: NotificationType;
    title: string;
    body: string;
    linkUrl?: string;
  }): Promise<void> {
    try {
      const rows = await this.db
        .select({ userId: fundMembers.userId })
        .from(fundMembers)
        .innerJoin(roles, eq(roles.id, fundMembers.roleId))
        .where(
          and(
            eq(fundMembers.fundId, params.fundId),
            eq(fundMembers.status, "ACTIVE"),
            inArray(roles.code, params.roleCodes)
          )
        );

      const uniqueRecipients = [
        ...new Set(rows.map((r) => r.userId)),
      ].filter((uid) => uid !== params.excludeUserId);

      await this.createMany(
        uniqueRecipients.map((recipientUserId) => ({
          organizationId: params.organizationId,
          fundId: params.fundId,
          recipientUserId,
          type: params.type,
          title: params.title,
          body: params.body,
          linkUrl: params.linkUrl ?? null,
        }))
      );
    } catch (error) {
      logger.error("Failed to fan-out fund role notifications", { error });
    }
  }

  async notifyFundMembers(params: {
    organizationId: string;
    fundId: string;
    excludeUserId?: string;
    type: NotificationType;
    title: string;
    body: string;
    linkUrl?: string;
  }): Promise<void> {
    try {
      const rows = await this.db
        .select({ userId: fundMembers.userId })
        .from(fundMembers)
        .where(
          and(
            eq(fundMembers.fundId, params.fundId),
            eq(fundMembers.status, "ACTIVE")
          )
        );

      const uniqueRecipients = [...new Set(rows.map((r) => r.userId))].filter(
        (uid) => uid !== params.excludeUserId
      );

      await this.createMany(
        uniqueRecipients.map((recipientUserId) => ({
          organizationId: params.organizationId,
          fundId: params.fundId,
          recipientUserId,
          type: params.type,
          title: params.title,
          body: params.body,
          linkUrl: params.linkUrl ?? null,
        }))
      );
    } catch (error) {
      logger.error("Failed to fan-out fund member notifications", { error });
    }
  }

  async checkAndNotifyLowBalance(
    organizationId: string,
    fundId: string
  ): Promise<void> {
    try {
      const [policyRows, fundRows] = await Promise.all([
        this.db
          .select({ lowBalanceAlertAmount: fundPolicies.lowBalanceAlertAmount })
          .from(fundPolicies)
          .where(eq(fundPolicies.fundId, fundId))
          .limit(1),
        this.db
          .select({ name: funds.name, currency: funds.currency })
          .from(funds)
          .where(eq(funds.id, fundId))
          .limit(1),
      ]);

      const threshold = policyRows[0]?.lowBalanceAlertAmount;
      const fund = fundRows[0];
      if (!threshold || !fund) return;

      const balances = await createLedgerService().getFundBalancesMap([fundId]);
      const current = balances.get(fundId)?.confirmedBalance ?? "0.00";

      if (toMinorUnits(current) < toMinorUnits(threshold)) {
        await this.notifyFundRoles({
          organizationId,
          fundId,
          roleCodes: [ROLE_CODES.FUND_OWNER, ROLE_CODES.FUND_MANAGER],
          type: "LOW_BALANCE_ALERT",
          title: `ยอดเงินกองกลาง "${fund.name}" ต่ำกว่าเกณฑ์`,
          body: `ยอดคงเหลือปัจจุบัน ${current} ${fund.currency} ต่ำกว่าเกณฑ์แจ้งเตือน (${threshold} ${fund.currency})`,
          linkUrl: `/funds/${fundId}/overview`,
        });
      }
    } catch (error) {
      logger.error("Failed low balance notification check", { error });
    }
  }

  async listUserNotifications(
    userId: string,
    limit = 50
  ): Promise<NotificationDTO[]> {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientUserId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      fundId: r.fundId,
      type: r.type,
      title: r.title,
      body: r.body,
      linkUrl: r.linkUrl,
      isRead: r.isRead,
      readAt: r.readAt ? r.readAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async countUnread(userId: string): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientUserId, userId),
          eq(notifications.isRead, false)
        )
      );
    return Number(rows[0]?.total ?? 0);
  }

  async markAsRead(userId: string, notificationId: string): Promise<void> {
    await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.recipientUserId, userId)
        )
      );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(
          eq(notifications.recipientUserId, userId),
          eq(notifications.isRead, false)
        )
      );
  }
}

export function createNotificationsService(): NotificationsService {
  return new NotificationsService();
}
