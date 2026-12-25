import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  attachments,
  expenseShares,
  expenses,
  fundMembers,
  funds,
  organizationMembers,
  settlements,
  userProfiles,
} from "@/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  PERMISSIONS,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";
import {
  createNotificationsService,
  type NotificationsService,
} from "@/modules/notifications/notifications.service";
import { calculateSettlementSummary } from "@/modules/settlements/split-calculator";
import type { CreateSettlementInput } from "@/modules/settlements/settlements.validation";

export interface MemberSettlementSummaryDTO {
  userId: string;
  displayName: string;
  paidOutOfPocket: string;
  shareTotal: string;
  settlementPaid: string;
  settlementReceived: string;
  netBalance: string;
}

export interface SuggestedTransferDTO {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amount: string;
  currency: string;
}

export interface SettlementRecordDTO {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amount: string;
  currency: string;
  paymentMethod: "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";
  note: string | null;
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  rejectionReason: string | null;
  confirmedAt: string | null;
  createdAt: string;
  attachments: Array<{
    id: string;
    fileName: string;
    downloadUrl: string;
  }>;
  canConfirmOrReject: boolean;
}

export class SettlementsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly notifications: NotificationsService = createNotificationsService()
  ) {}

  async getFundSettlementBoard(
    actorUserId: string,
    fundId: string
  ): Promise<{
    currency: string;
    memberBalances: MemberSettlementSummaryDTO[];
    suggestedTransfers: SuggestedTransferDTO[];
    settlements: SettlementRecordDTO[];
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const canManageFund =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.CONTRIBUTION_RECORD) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.CONTRIBUTION_RECORD));

    const [fundRows, memberRows, sharedExpenseRows, settlementRows] =
      await Promise.all([
        this.db
          .select({ currency: funds.currency })
          .from(funds)
          .where(eq(funds.id, fundId))
          .limit(1),
        this.db
          .select({
            userId: fundMembers.userId,
            displayName: userProfiles.displayName,
          })
          .from(fundMembers)
          .innerJoin(userProfiles, eq(userProfiles.userId, fundMembers.userId))
          .where(
            and(
              eq(fundMembers.fundId, fundId),
              eq(fundMembers.status, "ACTIVE")
            )
          ),
        this.db
          .select()
          .from(expenses)
          .where(
            and(
              eq(expenses.fundId, fundId),
              eq(expenses.organizationId, access.organizationId),
              eq(expenses.fundingSource, "OUT_OF_POCKET"),
              inArray(expenses.status, ["POSTED", "APPROVED"])
            )
          ),
        this.db
          .select()
          .from(settlements)
          .where(
            and(
              eq(settlements.fundId, fundId),
              eq(settlements.organizationId, access.organizationId)
            )
          )
          .orderBy(desc(settlements.createdAt))
          .limit(60),
      ]);

    const currency = fundRows[0]?.currency ?? "THB";
    const expIds = sharedExpenseRows.map((e) => e.id);
    const shareRows =
      expIds.length > 0
        ? await this.db
            .select()
            .from(expenseShares)
            .where(inArray(expenseShares.expenseId, expIds))
        : [];

    const sharesByExpId = new Map<
      string,
      Array<{ userId: string; shareAmount: string }>
    >();
    for (const s of shareRows) {
      const list = sharesByExpId.get(s.expenseId) ?? [];
      list.push({ userId: s.userId, shareAmount: s.shareAmount });
      sharesByExpId.set(s.expenseId, list);
    }

    const userIdsNeeded = new Set<string>(memberRows.map((m) => m.userId));
    for (const e of sharedExpenseRows) userIdsNeeded.add(e.paidByUserId);
    for (const s of shareRows) userIdsNeeded.add(s.userId);
    for (const st of settlementRows) {
      userIdsNeeded.add(st.fromUserId);
      userIdsNeeded.add(st.toUserId);
    }

    const profileRows =
      userIdsNeeded.size > 0
        ? await this.db
            .select({
              userId: userProfiles.userId,
              displayName: userProfiles.displayName,
            })
            .from(userProfiles)
            .where(inArray(userProfiles.userId, [...userIdsNeeded]))
        : [];
    const nameByUserId = new Map(
      profileRows.map((p) => [p.userId, p.displayName])
    );

    const calc = calculateSettlementSummary({
      memberUserIds: memberRows.map((m) => m.userId),
      sharedExpenses: sharedExpenseRows.map((e) => ({
        paidByUserId: e.paidByUserId,
        amount: e.amount,
        shares: sharesByExpId.get(e.id) ?? [],
      })),
      confirmedSettlements: settlementRows
        .filter((s) => s.status === "CONFIRMED")
        .map((s) => ({
          fromUserId: s.fromUserId,
          toUserId: s.toUserId,
          amount: s.amount,
        })),
    });

    const settlementIds = settlementRows.map((s) => s.id);
    const attRows =
      settlementIds.length > 0
        ? await this.db
            .select()
            .from(attachments)
            .where(
              and(
                eq(attachments.fundId, fundId),
                eq(attachments.entityType, "SETTLEMENT"),
                inArray(attachments.entityId, settlementIds)
              )
            )
        : [];
    const attBySettlement = new Map<
      string,
      Array<{ id: string; fileName: string; downloadUrl: string }>
    >();
    for (const a of attRows) {
      const list = attBySettlement.get(a.entityId) ?? [];
      list.push({
        id: a.id,
        fileName: a.fileName,
        downloadUrl: `/api/v1/funds/${fundId}/attachments/${a.id}`,
      });
      attBySettlement.set(a.entityId, list);
    }

    return {
      currency,
      memberBalances: calc.memberBalances.map((b) => ({
        ...b,
        displayName: nameByUserId.get(b.userId) ?? "สมาชิก",
      })),
      suggestedTransfers: calc.suggestedTransfers.map((t) => ({
        ...t,
        fromName: nameByUserId.get(t.fromUserId) ?? "สมาชิก",
        toName: nameByUserId.get(t.toUserId) ?? "สมาชิก",
        currency,
      })),
      settlements: settlementRows.map((s) => ({
        id: s.id,
        fromUserId: s.fromUserId,
        fromName: nameByUserId.get(s.fromUserId) ?? "สมาชิก",
        toUserId: s.toUserId,
        toName: nameByUserId.get(s.toUserId) ?? "สมาชิก",
        amount: s.amount,
        currency: s.currency,
        paymentMethod: s.paymentMethod,
        note: s.note,
        status: s.status,
        rejectionReason: s.rejectionReason,
        confirmedAt: s.confirmedAt ? s.confirmedAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
        attachments: attBySettlement.get(s.id) ?? [],
        canConfirmOrReject:
          s.status === "PENDING" &&
          (s.toUserId === actorUserId || canManageFund),
      })),
    };
  }

  async createSettlement(
    actorUserId: string,
    fundId: string,
    input: CreateSettlementInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{ id: string; status: "PENDING" }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const fromUserId = input.fromUserId ?? actorUserId;
    if (fromUserId === input.toUserId) {
      throw new ValidationError("ผู้โอนคืนและผู้รับเงินต้องเป็นคนละคนกัน");
    }

    // Verify both users belong to the same organization
    const orgMemberRows = await this.db
      .select({ userId: organizationMembers.userId })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, access.organizationId),
          eq(organizationMembers.status, "ACTIVE"),
          inArray(organizationMembers.userId, [fromUserId, input.toUserId])
        )
      );

    if (orgMemberRows.length < 2) {
      throw new ForbiddenError("ผู้โอนและผู้รับต้องเป็นสมาชิกในกลุ่มหรือองค์กรเดียวกัน");
    }

    const fundRows = await this.db
      .select({ currency: funds.currency, name: funds.name, status: funds.status })
      .from(funds)
      .where(eq(funds.id, fundId))
      .limit(1);
    const fund = fundRows[0];
    if (!fund) {
      throw new NotFoundError("ไม่พบกองทุน");
    }
    if (fund.status === "CLOSED" || fund.status === "ARCHIVED") {
      throw new ConflictError("กองทุนนี้ถูกปิดแล้ว ไม่สามารถสร้างรายการเคลียร์ยอดใหม่ได้");
    }

    const inserted = await this.db
      .insert(settlements)
      .values({
        organizationId: access.organizationId,
        fundId,
        fromUserId,
        toUserId: input.toUserId,
        amount: input.amount,
        currency: fund.currency,
        paymentMethod: input.paymentMethod,
        note: input.note ?? null,
        status: "PENDING",
      })
      .returning({ id: settlements.id });

    const settlementId = inserted[0]!.id;

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "SETTLEMENT_SUBMITTED",
      entityType: "settlement",
      entityId: settlementId,
      newValues: {
        fromUserId,
        toUserId: input.toUserId,
        amount: input.amount,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notifications.createMany([
      {
        organizationId: access.organizationId,
        fundId,
        recipientUserId: input.toUserId,
        type: "SETTLEMENT_SUBMITTED",
        title: `มีการแจ้งชำระคืนยอดใน "${fund.name}"`,
        body: `สมาชิกแจ้งชำระคืนยอด ${input.amount} ${fund.currency} กรุณาตรวจสอบและยืนยันการรับเงิน`,
        linkUrl: `/funds/${fundId}/settlements`,
      },
    ]);

    return { id: settlementId, status: "PENDING" };
  }

  async confirmSettlement(
    actorUserId: string,
    fundId: string,
    settlementId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select()
      .from(settlements)
      .where(
        and(
          eq(settlements.id, settlementId),
          eq(settlements.fundId, fundId),
          eq(settlements.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const item = rows[0];
    if (!item) {
      throw new NotFoundError("ไม่พบรายการชำระคืนที่ต้องการยืนยัน");
    }
    if (item.status !== "PENDING") {
      throw new ConflictError("รายการชำระคืนนี้ถูกดำเนินการไปแล้ว");
    }

    const canManage =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.CONTRIBUTION_RECORD) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.CONTRIBUTION_RECORD));

    if (item.toUserId !== actorUserId && !canManage) {
      throw new ForbiddenError("เฉพาะผู้รับเงินคืนหรือผู้จัดการกองทุนเท่านั้นที่ยืนยันได้");
    }

    const now = new Date();
    const updated = await this.db
      .update(settlements)
      .set({
        status: "CONFIRMED",
        confirmedByUserId: actorUserId,
        confirmedAt: now,
        updatedAt: now,
      })
      .where(
        and(eq(settlements.id, settlementId), eq(settlements.status, "PENDING"))
      )
      .returning({ id: settlements.id });

    if (!updated[0]) {
      throw new ConflictError("รายการชำระคืนนี้ถูกดำเนินการไปแล้ว");
    }

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "SETTLEMENT_CONFIRMED",
      entityType: "settlement",
      entityId: settlementId,
      newValues: { amount: item.amount, fromUserId: item.fromUserId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notifications.createMany([
      {
        organizationId: access.organizationId,
        fundId,
        recipientUserId: item.fromUserId,
        type: "SETTLEMENT_CONFIRMED",
        title: "ยืนยันการรับชำระคืนเรียบร้อยแล้ว",
        body: `ยอดชำระคืน ${item.amount} ${item.currency} ได้รับการยืนยันแล้ว`,
        linkUrl: `/funds/${fundId}/settlements`,
      },
    ]);
  }

  async rejectSettlement(
    actorUserId: string,
    fundId: string,
    settlementId: string,
    reason: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select()
      .from(settlements)
      .where(
        and(
          eq(settlements.id, settlementId),
          eq(settlements.fundId, fundId),
          eq(settlements.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const item = rows[0];
    if (!item) {
      throw new NotFoundError("ไม่พบรายการชำระคืน");
    }
    if (item.status !== "PENDING") {
      throw new ConflictError("รายการชำระคืนนี้ถูกดำเนินการไปแล้ว");
    }

    const canManage =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.CONTRIBUTION_RECORD) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.CONTRIBUTION_RECORD));

    if (item.toUserId !== actorUserId && !canManage) {
      throw new ForbiddenError("เฉพาะผู้รับเงินคืนหรือผู้จัดการกองทุนเท่านั้นที่ปฏิเสธได้");
    }

    await this.db
      .update(settlements)
      .set({
        status: "REJECTED",
        rejectionReason: reason,
        updatedAt: new Date(),
      })
      .where(
        and(eq(settlements.id, settlementId), eq(settlements.status, "PENDING"))
      );

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "SETTLEMENT_REJECTED",
      entityType: "settlement",
      entityId: settlementId,
      reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notifications.createMany([
      {
        organizationId: access.organizationId,
        fundId,
        recipientUserId: item.fromUserId,
        type: "SETTLEMENT_REJECTED",
        title: "รายการแจ้งชำระคืนถูกปฏิเสธ",
        body: `ยอด ${item.amount} ${item.currency} ถูกปฏิเสธ: ${reason}`,
        linkUrl: `/funds/${fundId}/settlements`,
      },
    ]);
  }
}

export function createSettlementsService(): SettlementsService {
  return new SettlementsService();
}
