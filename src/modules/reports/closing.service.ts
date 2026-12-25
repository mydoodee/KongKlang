import { and, eq, inArray, ne } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  contributions,
  expenses,
  fundClosings,
  funds,
  organizations,
  settlements,
  type FundClosingReportSnapshot,
} from "@/db/schema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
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
import {
  computeVarianceMinor,
  createReportsService,
  type FundClosingRecordDTO,
  type ReportsService,
} from "@/modules/reports/reports.service";
import type { CloseFundInput } from "@/modules/reports/reports.validation";

export interface FundClosingStepDTO {
  step: number;
  title: string;
  status: "DONE" | "WARNING" | "BLOCKED" | "PENDING";
  detail: string;
}

export interface FundClosingChecklistDTO {
  fundId: string;
  fundName: string;
  fundStatus: string;
  currency: string;
  canClose: boolean;
  hasPermissionToClose: boolean;
  blockers: string[];
  warnings: string[];
  ledgerBalance: string;
  totalConfirmedIn: string;
  totalConfirmedOut: string;
  pendingExpenseCount: number;
  pendingContributionCount: number;
  pendingSettlementCount: number;
  unsettledBalanceTotal: string;
  steps: FundClosingStepDTO[];
  closingRecord: FundClosingRecordDTO | null;
}

export class FundClosingService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly reports: ReportsService = createReportsService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly notifications: NotificationsService = createNotificationsService()
  ) {}

  async getClosingChecklist(
    actorUserId: string,
    fundId: string
  ): Promise<FundClosingChecklistDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.REPORT_VIEW
    );

    const hasPermissionToClose =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.FUND_STATUS_UPDATE) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.FUND_STATUS_UPDATE));

    const [report, pendingSettlementRows] = await Promise.all([
      this.reports.getFundReport(actorUserId, fundId),
      this.db
        .select({ id: settlements.id })
        .from(settlements)
        .where(
          and(
            eq(settlements.fundId, fundId),
            eq(settlements.organizationId, access.organizationId),
            eq(settlements.status, "PENDING")
          )
        ),
    ]);

    const pendingExpenseCount = report.summary.pendingExpenseCount;
    const pendingContributionCount = report.summary.pendingContributionCount;
    const pendingSettlementCount = pendingSettlementRows.length;
    const unsettledMinor = toMinorUnits(report.settlements.totalUnsettledAmount);
    const isClosed =
      report.fund.status === "CLOSED" || report.fund.status === "ARCHIVED";

    const blockers: string[] = [];
    const warnings: string[] = [];

    if (isClosed) {
      blockers.push("กองทุนนี้ถูกปิดหรือเก็บถาวรไปแล้ว");
    }
    if (pendingExpenseCount > 0) {
      blockers.push(
        `ยังมีรายจ่ายรออนุมัติ ${pendingExpenseCount} รายการ กรุณาอนุมัติหรือปฏิเสธก่อนปิดกองทุน`
      );
    }
    if (pendingContributionCount > 0) {
      blockers.push(
        `ยังมีรายการแจ้งโอนเงินเข้ารอยืนยัน ${pendingContributionCount} รายการ กรุณายืนยันหรือปฏิเสธก่อนปิดกองทุน`
      );
    }
    if (pendingSettlementCount > 0) {
      blockers.push(
        `ยังมีรายการแจ้งเคลียร์ยอดระหว่างสมาชิกรอยืนยัน ${pendingSettlementCount} รายการ`
      );
    }
    if (unsettledMinor > BigInt(0)) {
      warnings.push(
        `มียอดค้างชำระระหว่างสมาชิกคงเหลือ ${report.settlements.totalUnsettledAmount} ${report.fund.currency} หากต้องการปิดกองทุนทันทีต้องระบุหมายเหตุและยืนยันรับทราบ`
      );
    }

    const steps: FundClosingStepDTO[] = [
      {
        step: 1,
        title: "ตรวจรายการรออนุมัติ",
        status:
          pendingExpenseCount === 0 && pendingContributionCount === 0
            ? "DONE"
            : "BLOCKED",
        detail:
          pendingExpenseCount === 0 && pendingContributionCount === 0
            ? "ไม่มีรายจ่ายรออนุมัติหรือเงินเข้ารอยืนยันค้างอยู่"
            : `ค้างรายจ่ายรออนุมัติ ${pendingExpenseCount} รายการ และเงินเข้ารอยืนยัน ${pendingContributionCount} รายการ`,
      },
      {
        step: 2,
        title: "ตรวจรายการเงินเข้า/ออก",
        status: "DONE",
        detail: `เงินเข้ายืนยันแล้ว ${report.summary.totalConfirmedIn} · เงินออกยืนยันแล้ว ${report.summary.totalConfirmedOut} ${report.fund.currency}`,
      },
      {
        step: 3,
        title: "ตรวจยอดสำรองจ่ายและยอดค้างชำระ",
        status:
          pendingSettlementCount > 0
            ? "BLOCKED"
            : unsettledMinor > BigInt(0)
              ? "WARNING"
              : "DONE",
        detail:
          pendingSettlementCount > 0
            ? `มีรายการแจ้งเคลียร์ยอดรอยืนยัน ${pendingSettlementCount} รายการ`
            : unsettledMinor > BigInt(0)
              ? `มียอดค้างชำระระหว่างสมาชิก ${report.settlements.totalUnsettledAmount} ${report.fund.currency}`
              : "เคลียร์ยอดระหว่างสมาชิกครบถ้วนแล้ว (0.00)",
      },
      {
        step: 4,
        title: "กระทบยอดเงินคงเหลือกับเงินจริง",
        status: report.closing ? "DONE" : "PENDING",
        detail: report.closing
          ? `ยอดบัญชี ${report.closing.ledgerBalance} · เงินจริง ${report.closing.actualCashBalance} · ส่วนต่าง ${report.closing.varianceAmount} ${report.fund.currency}`
          : `ยอดตาม Ledger ${report.summary.confirmedBalance} ${report.fund.currency} — กรุณากรอกยอดเงินจริงที่นับได้`,
      },
      {
        step: 5,
        title: "บันทึกยอดปิดกองทุน",
        status: report.closing ? "DONE" : "PENDING",
        detail: report.closing
          ? `บันทึกยอดปิดโดย ${report.closing.closedByName}`
          : "ระบบจะบันทึก Snapshot ยอดปิดอย่างถาวรลงตาราง fund_closings",
      },
      {
        step: 6,
        title: "สร้างรายงานปิดกองทุน",
        status: report.closing ? "DONE" : "PENDING",
        detail: report.closing
          ? "รายงานปิดกองทุนพร้อมดาวน์โหลด CSV / Excel / PDF แล้ว"
          : "สร้างรายงานสรุปปิดกองทุนให้อัตโนมัติหลังยืนยันปิด",
      },
      {
        step: 7,
        title: "เปลี่ยนสถานะกองทุนเป็น Closed",
        status: report.fund.status === "CLOSED" ? "DONE" : "PENDING",
        detail:
          report.fund.status === "CLOSED"
            ? "กองทุนปิดแล้ว ล็อกการเพิ่มธุรกรรมใหม่เรียบร้อย"
            : "เมื่อปิดแล้วจะไม่สามารถบันทึกเงินเข้า/ออกหรืออนุมัติรายการเพิ่มได้",
      },
    ];

    return {
      fundId: report.fund.id,
      fundName: report.fund.name,
      fundStatus: report.fund.status,
      currency: report.fund.currency,
      canClose: hasPermissionToClose && blockers.length === 0,
      hasPermissionToClose,
      blockers,
      warnings,
      ledgerBalance: report.summary.confirmedBalance,
      totalConfirmedIn: report.summary.totalConfirmedIn,
      totalConfirmedOut: report.summary.totalConfirmedOut,
      pendingExpenseCount,
      pendingContributionCount,
      pendingSettlementCount,
      unsettledBalanceTotal: report.settlements.totalUnsettledAmount,
      steps,
      closingRecord: report.closing,
    };
  }

  async closeFund(
    actorUserId: string,
    fundId: string,
    input: CloseFundInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<FundClosingRecordDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_STATUS_UPDATE
    );

    const report = await this.reports.getFundReport(actorUserId, fundId);
    if (report.fund.status === "CLOSED" || report.fund.status === "ARCHIVED") {
      throw new ConflictError("กองทุนนี้ถูกปิดหรือเก็บถาวรไปแล้ว");
    }

    const actualMinor = toMinorUnits(input.actualCashBalance);
    const varianceMinor = computeVarianceMinor(
      input.actualCashBalance,
      report.summary.confirmedBalance
    );
    const unsettledMinor = toMinorUnits(report.settlements.totalUnsettledAmount);

    if (varianceMinor !== BigInt(0) && !input.reconciliationNote) {
      throw new ValidationError(
        "ยอดเงินจริงไม่ตรงกับยอดในบัญชี (มีส่วนต่าง) กรุณาระบุหมายเหตุกระทบยอด"
      );
    }

    if (unsettledMinor > BigInt(0)) {
      if (!input.acknowledgeUnsettled) {
        throw new ValidationError(
          "ยังมีรายการค้างชำระระหว่างสมาชิก กรุณายืนยันรับทราบก่อนปิดกองทุน"
        );
      }
      if (!input.reconciliationNote) {
        throw new ValidationError(
          "กรุณาระบุหมายเหตุอธิบายยอดค้างชำระระหว่างสมาชิกก่อนปิดกองทุน"
        );
      }
    }

    const normalizedActual = fromMinorUnits(actualMinor);
    const normalizedVariance = fromMinorUnits(varianceMinor);

    const snapshot: FundClosingReportSnapshot = {
      fundCode: report.fund.code,
      fundName: report.fund.name,
      organizationName: report.fund.organizationName,
      currency: report.fund.currency,
      ledgerBalance: report.summary.confirmedBalance,
      totalConfirmedIn: report.summary.totalConfirmedIn,
      totalConfirmedOut: report.summary.totalConfirmedOut,
      actualCashBalance: normalizedActual,
      varianceAmount: normalizedVariance,
      unsettledBalanceTotal: report.settlements.totalUnsettledAmount,
      categoryBreakdown: report.byCategory.map((c) => ({
        categoryName: c.categoryName,
        amount: c.totalAmount,
        count: c.count,
      })),
      memberSummary: report.byMember.map((m) => ({
        displayName: m.displayName,
        contributedAmount: m.contributedAmount,
        fundExpenseAmount: m.fundExpenseAmount,
        outOfPocketAmount: m.outOfPocketAmount,
        shareAmount: m.shareAmount,
        netSettlementBalance: m.netSettlementBalance,
      })),
    };

    await this.db.transaction(async (tx) => {
      const currentFundRows = await tx
        .select({ id: funds.id, status: funds.status })
        .from(funds)
        .where(
          and(
            eq(funds.id, fundId),
            eq(funds.organizationId, access.organizationId)
          )
        )
        .limit(1);
      const currentFund = currentFundRows[0];
      if (!currentFund) {
        throw new NotFoundError("ไม่พบกองทุน");
      }
      if (currentFund.status === "CLOSED" || currentFund.status === "ARCHIVED") {
        throw new ConflictError("กองทุนนี้ถูกปิดไปแล้ว");
      }

      // Atomic preflight re-check inside transaction
      const [pendingExp, pendingContrib, pendingSettle] = await Promise.all([
        tx
          .select({ id: expenses.id })
          .from(expenses)
          .where(
            and(
              eq(expenses.fundId, fundId),
              inArray(expenses.status, ["SUBMITTED", "PENDING_APPROVAL"])
            )
          )
          .limit(1),
        tx
          .select({ id: contributions.id })
          .from(contributions)
          .where(
            and(
              eq(contributions.fundId, fundId),
              inArray(contributions.status, ["SUBMITTED", "UNDER_REVIEW"])
            )
          )
          .limit(1),
        tx
          .select({ id: settlements.id })
          .from(settlements)
          .where(
            and(
              eq(settlements.fundId, fundId),
              eq(settlements.status, "PENDING")
            )
          )
          .limit(1),
      ]);

      if (pendingExp.length > 0) {
        throw new ConflictError(
          "ไม่สามารถปิดกองทุนได้ เนื่องจากยังมีรายจ่ายรออนุมัติค้างอยู่"
        );
      }
      if (pendingContrib.length > 0) {
        throw new ConflictError(
          "ไม่สามารถปิดกองทุนได้ เนื่องจากยังมีเงินเข้ารอยืนยันค้างอยู่"
        );
      }
      if (pendingSettle.length > 0) {
        throw new ConflictError(
          "ไม่สามารถปิดกองทุนได้ เนื่องจากยังมีรายการเคลียร์ยอดรอยืนยันค้างอยู่"
        );
      }

      const now = new Date();
      await tx.insert(fundClosings).values({
        organizationId: access.organizationId,
        fundId,
        ledgerBalance: report.summary.confirmedBalance,
        totalConfirmedIn: report.summary.totalConfirmedIn,
        totalConfirmedOut: report.summary.totalConfirmedOut,
        actualCashBalance: normalizedActual,
        varianceAmount: normalizedVariance,
        pendingApprovalsCount: 0,
        unsettledBalanceTotal: report.settlements.totalUnsettledAmount,
        reconciliationNote: input.reconciliationNote ?? null,
        reportSnapshotJson: snapshot,
        closedByUserId: actorUserId,
        closedAt: now,
      });

      await tx
        .update(funds)
        .set({
          status: "CLOSED",
          updatedAt: now,
        })
        .where(
          and(
            eq(funds.id, fundId),
            eq(funds.organizationId, access.organizationId)
          )
        );

      // If this group has no other active funds (typical trip/group), mark the group closed/archived too
      const otherActiveFunds = await tx
        .select({ id: funds.id })
        .from(funds)
        .where(
          and(
            eq(funds.organizationId, access.organizationId),
            ne(funds.id, fundId),
            eq(funds.status, "ACTIVE")
          )
        )
        .limit(1);

      if (otherActiveFunds.length === 0) {
        await tx
          .update(organizations)
          .set({ status: "ARCHIVED", updatedAt: now })
          .where(
            and(
              eq(organizations.id, access.organizationId),
              ne(organizations.type, "ORGANIZATION")
            )
          );
      }
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "FUND_CLOSED",
      entityType: "fund",
      entityId: fundId,
      oldValues: { status: report.fund.status },
      newValues: {
        status: "CLOSED",
        ledgerBalance: report.summary.confirmedBalance,
        actualCashBalance: normalizedActual,
        varianceAmount: normalizedVariance,
      },
      reason: input.reconciliationNote ?? "ปิดกองทุนตามขั้นตอนครบถ้วน",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notifications.notifyFundMembers({
      organizationId: access.organizationId,
      fundId,
      excludeUserId: actorUserId,
      type: "FUND_CLOSED",
      title: `กองทุน "${report.fund.name}" ปิดเรียบร้อยแล้ว`,
      body: `ยอดปิดตามบัญชี ${report.summary.confirmedBalance} ${report.fund.currency} · ยอดเงินจริง ${normalizedActual} ${report.fund.currency}`,
      linkUrl: `/funds/${fundId}/reports`,
    });

    const refreshed = await this.reports.getFundReport(actorUserId, fundId);
    if (!refreshed.closing) {
      throw new Error("Closing record not found after closing fund");
    }
    return refreshed.closing;
  }
}

export function createFundClosingService(): FundClosingService {
  return new FundClosingService();
}
