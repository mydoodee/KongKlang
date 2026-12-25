import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  approvals,
  expenseCategories,
  expenses,
  fundMembers,
  fundPolicies,
  funds,
  roles,
  userProfiles,
} from "@/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import type { DecideApprovalInput } from "@/modules/approvals/approvals.validation";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import { postTransactionWithJournalInTx } from "@/modules/ledger/ledger.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";
import {
  createNotificationsService,
  type NotificationsService,
} from "@/modules/notifications/notifications.service";

export interface ApprovalRecordDTO {
  id: string;
  stepNumber: number;
  approverUserId: string;
  approverName: string;
  decision: "APPROVED" | "REJECTED";
  comment: string | null;
  decidedAt: string;
}

export interface ApprovalQueueItemDTO {
  expenseId: string;
  fundId: string;
  fundName: string;
  description: string;
  categoryName: string;
  vendorName: string | null;
  amount: string;
  currency: string;
  fundingSource: "FUND_MONEY" | "OUT_OF_POCKET";
  status: string;
  requiredApprovals: number;
  approvedCount: number;
  recordedByUserId: string;
  recordedByName: string;
  incurredAt: string;
  records: ApprovalRecordDTO[];
  canDecide: boolean;
  blockedBySeparationOfDuties: boolean;
  alreadyDecidedByMe: boolean;
}

export class ApprovalsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly notifications: NotificationsService = createNotificationsService()
  ) {}

  async listFundApprovalQueue(
    actorUserId: string,
    fundId: string
  ): Promise<{
    pending: ApprovalQueueItemDTO[];
    history: ApprovalQueueItemDTO[];
    canActorApprove: boolean;
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const canActorApprove =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.APPROVAL_DECIDE) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.APPROVAL_DECIDE));

    const [policyRows, fundRows, expenseRows] = await Promise.all([
      this.db
        .select({
          requireSeparationOfDuties: fundPolicies.requireSeparationOfDuties,
        })
        .from(fundPolicies)
        .where(eq(fundPolicies.fundId, fundId))
        .limit(1),
      this.db
        .select({ name: funds.name })
        .from(funds)
        .where(eq(funds.id, fundId))
        .limit(1),
      this.db
        .select({
          expense: expenses,
          categoryName: expenseCategories.name,
          recordedByName: userProfiles.displayName,
        })
        .from(expenses)
        .innerJoin(
          expenseCategories,
          eq(expenseCategories.id, expenses.categoryId)
        )
        .innerJoin(
          userProfiles,
          eq(userProfiles.userId, expenses.recordedByUserId)
        )
        .where(
          and(
            eq(expenses.fundId, fundId),
            eq(expenses.organizationId, access.organizationId)
          )
        )
        .orderBy(desc(expenses.createdAt))
        .limit(60),
    ]);

    const sodEnabled = policyRows[0]?.requireSeparationOfDuties ?? true;
    const fundName = fundRows[0]?.name ?? "";
    const expenseIds = expenseRows.map((r) => r.expense.id);

    const approvalRows =
      expenseIds.length > 0
        ? await this.db
            .select({
              approval: approvals,
              approverName: userProfiles.displayName,
            })
            .from(approvals)
            .innerJoin(
              userProfiles,
              eq(userProfiles.userId, approvals.approverUserId)
            )
            .where(inArray(approvals.expenseId, expenseIds))
            .orderBy(approvals.stepNumber, approvals.decidedAt)
        : [];

    const recordsByExpense = new Map<string, ApprovalRecordDTO[]>();
    for (const row of approvalRows) {
      const list = recordsByExpense.get(row.approval.expenseId) ?? [];
      list.push({
        id: row.approval.id,
        stepNumber: row.approval.stepNumber,
        approverUserId: row.approval.approverUserId,
        approverName: row.approverName,
        decision: row.approval.decision,
        comment: row.approval.comment,
        decidedAt: row.approval.decidedAt.toISOString(),
      });
      recordsByExpense.set(row.approval.expenseId, list);
    }

    const pending: ApprovalQueueItemDTO[] = [];
    const history: ApprovalQueueItemDTO[] = [];

    for (const row of expenseRows) {
      const exp = row.expense;
      const records = recordsByExpense.get(exp.id) ?? [];
      const approvedCount = records.filter((r) => r.decision === "APPROVED").length;
      const alreadyDecidedByMe = records.some(
        (r) => r.approverUserId === actorUserId
      );
      const blockedBySod = sodEnabled && exp.recordedByUserId === actorUserId;

      const dto: ApprovalQueueItemDTO = {
        expenseId: exp.id,
        fundId: exp.fundId,
        fundName,
        description: exp.description,
        categoryName: row.categoryName,
        vendorName: exp.vendorName,
        amount: exp.amount,
        currency: exp.currency,
        fundingSource: exp.fundingSource,
        status: exp.status,
        requiredApprovals: Math.max(1, exp.requiredApprovals),
        approvedCount,
        recordedByUserId: exp.recordedByUserId,
        recordedByName: row.recordedByName,
        incurredAt: exp.incurredAt.toISOString(),
        records,
        canDecide:
          exp.status === "PENDING_APPROVAL" &&
          canActorApprove &&
          !blockedBySod &&
          !alreadyDecidedByMe,
        blockedBySeparationOfDuties: blockedBySod,
        alreadyDecidedByMe,
      };

      if (exp.status === "PENDING_APPROVAL") {
        pending.push(dto);
      } else if (records.length > 0 || exp.status === "REJECTED") {
        history.push(dto);
      }
    }

    return { pending, history, canActorApprove };
  }

  async listUserPendingApprovals(
    actorUserId: string
  ): Promise<ApprovalQueueItemDTO[]> {
    const memberRows = await this.db
      .select({
        fundId: fundMembers.fundId,
        roleCode: roles.code,
      })
      .from(fundMembers)
      .innerJoin(roles, eq(roles.id, fundMembers.roleId))
      .where(
        and(
          eq(fundMembers.userId, actorUserId),
          eq(fundMembers.status, "ACTIVE")
        )
      );

    const approverFundIds = memberRows
      .filter((r) =>
        roleHasPermission(r.roleCode as RoleCode, PERMISSIONS.APPROVAL_DECIDE)
      )
      .map((r) => r.fundId);

    if (approverFundIds.length === 0) {
      return [];
    }

    const queues = await Promise.all(
      approverFundIds.map((fid) =>
        this.listFundApprovalQueue(actorUserId, fid).catch(() => ({
          pending: [],
          history: [],
          canActorApprove: false,
        }))
      )
    );

    return queues.flatMap((q) => q.pending).slice(0, 10);
  }

  async decideExpense(
    actorUserId: string,
    fundId: string,
    expenseId: string,
    input: DecideApprovalInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{
    expenseId: string;
    decision: "APPROVED" | "REJECTED";
    expenseStatus: "PENDING_APPROVAL" | "POSTED" | "APPROVED" | "REJECTED";
    stepNumber: number;
    requiredApprovals: number;
    transactionId: string | null;
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.APPROVAL_DECIDE
    );

    const [expenseRows, policyRows] = await Promise.all([
      this.db
        .select({
          expense: expenses,
          categoryName: expenseCategories.name,
        })
        .from(expenses)
        .innerJoin(
          expenseCategories,
          eq(expenseCategories.id, expenses.categoryId)
        )
        .where(
          and(
            eq(expenses.id, expenseId),
            eq(expenses.fundId, fundId),
            eq(expenses.organizationId, access.organizationId)
          )
        )
        .limit(1),
      this.db
        .select()
        .from(fundPolicies)
        .where(eq(fundPolicies.fundId, fundId))
        .limit(1),
    ]);

    const found = expenseRows[0];
    if (!found) {
      throw new NotFoundError("ไม่พบรายการรายจ่ายที่รออนุมัติ");
    }

    const exp = found.expense;
    if (exp.status !== "PENDING_APPROVAL") {
      throw new ConflictError(
        `รายการนี้ไม่อยู่ในสถานะรออนุมัติแล้ว (สถานะปัจจุบัน: ${exp.status})`
      );
    }

    const sodEnabled = policyRows[0]?.requireSeparationOfDuties ?? true;
    if (sodEnabled && exp.recordedByUserId === actorUserId) {
      throw new ForbiddenError(
        "ไม่สามารถอนุมัติรายการที่คุณเป็นผู้บันทึกเองได้ (Separation of Duties)"
      );
    }

    const existingApprovals = await this.db
      .select()
      .from(approvals)
      .where(eq(approvals.expenseId, expenseId));

    if (existingApprovals.some((a) => a.approverUserId === actorUserId)) {
      throw new ConflictError("คุณได้พิจารณาอนุมัติรายการนี้ไปแล้ว");
    }

    const approvedSoFar = existingApprovals.filter(
      (a) => a.decision === "APPROVED"
    ).length;
    const stepNumber = approvedSoFar + 1;
    const required = Math.max(1, exp.requiredApprovals);

    const outcome = await this.db.transaction(async (tx) => {
      const now = new Date();
      await tx.insert(approvals).values({
        organizationId: access.organizationId,
        fundId,
        expenseId,
        stepNumber,
        approverUserId: actorUserId,
        decision: input.decision,
        comment: input.comment ?? null,
        decidedAt: now,
      });

      if (input.decision === "REJECTED") {
        await tx
          .update(expenses)
          .set({
            status: "REJECTED",
            voidReason: input.comment ?? "ถูกปฏิเสธการอนุมัติ",
            updatedAt: now,
          })
          .where(
            and(eq(expenses.id, expenseId), eq(expenses.status, "PENDING_APPROVAL"))
          );

        return {
          expenseStatus: "REJECTED" as const,
          transactionId: null as string | null,
        };
      }

      // APPROVED
      if (stepNumber < required) {
        return {
          expenseStatus: "PENDING_APPROVAL" as const,
          transactionId: null as string | null,
        };
      }

      // Final approval reached!
      if (exp.fundingSource === "OUT_OF_POCKET") {
        await tx
          .update(expenses)
          .set({
            status: "APPROVED",
            postedAt: now,
            updatedAt: now,
          })
          .where(
            and(eq(expenses.id, expenseId), eq(expenses.status, "PENDING_APPROVAL"))
          );

        return {
          expenseStatus: "APPROVED" as const,
          transactionId: null as string | null,
        };
      }

      // FUND_MONEY -> Atomic Double-entry Ledger Posting!
      const ledgerDesc = exp.vendorName
        ? `[${found.categoryName}] ${exp.description} (${exp.vendorName})`
        : `[${found.categoryName}] ${exp.description}`;

      const posted = await postTransactionWithJournalInTx(tx, {
        organizationId: access.organizationId,
        fundId,
        type: "EXPENSE",
        amount: exp.amount,
        currency: exp.currency,
        description: ledgerDesc,
        occurredAt: exp.incurredAt,
        actorUserId,
        lines: [
          {
            accountCode: "5000",
            debit: exp.amount,
            credit: "0.00",
            currency: exp.currency,
            memo: ledgerDesc,
          },
          {
            accountCode: "1000",
            debit: "0.00",
            credit: exp.amount,
            currency: exp.currency,
            memo: ledgerDesc,
          },
        ],
      });

      await tx
        .update(expenses)
        .set({
          status: "POSTED",
          transactionId: posted.transactionId,
          postedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(expenses.id, expenseId), eq(expenses.status, "PENDING_APPROVAL"))
        );

      return {
        expenseStatus: "POSTED" as const,
        transactionId: posted.transactionId,
      };
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action:
        input.decision === "APPROVED"
          ? "EXPENSE_APPROVAL_APPROVED"
          : "EXPENSE_APPROVAL_REJECTED",
      entityType: "expense",
      entityId: expenseId,
      newValues: {
        decision: input.decision,
        stepNumber,
        requiredApprovals: required,
        finalStatus: outcome.expenseStatus,
      },
      reason: input.comment ?? null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // Notify submitter
    await this.notifications.createMany([
      {
        organizationId: access.organizationId,
        fundId,
        recipientUserId: exp.recordedByUserId,
        type:
          input.decision === "APPROVED"
            ? "APPROVAL_APPROVED"
            : "APPROVAL_REJECTED",
        title:
          input.decision === "APPROVED"
            ? outcome.expenseStatus === "PENDING_APPROVAL"
              ? `อนุมัติขั้นที่ ${stepNumber}/${required} แล้ว`
              : "รายจ่ายได้รับการอนุมัติครบถ้วนแล้ว"
            : "คำขอรายจ่ายถูกปฏิเสธ",
        body:
          input.decision === "APPROVED"
            ? `"${exp.description}" (${exp.amount} ${exp.currency}) ผ่านการอนุมัติขั้นที่ ${stepNumber}/${required}`
            : `"${exp.description}" ถูกปฏิเสธ: ${input.comment ?? ""}`,
        linkUrl: `/funds/${fundId}/approvals`,
      },
    ]);

    if (outcome.expenseStatus === "PENDING_APPROVAL") {
      await this.notifications.notifyFundRoles({
        organizationId: access.organizationId,
        fundId,
        roleCodes: [ROLE_CODES.FUND_OWNER, ROLE_CODES.APPROVER],
        excludeUserId: actorUserId,
        type: "APPROVAL_REQUESTED",
        title: `รออนุมัติขั้นที่ ${stepNumber + 1}/${required}`,
        body: `"${exp.description}" (${exp.amount} ${exp.currency}) รอการอนุมัติลำดับถัดไป`,
        linkUrl: `/funds/${fundId}/approvals`,
      });
    } else if (outcome.expenseStatus === "POSTED") {
      await this.notifications.checkAndNotifyLowBalance(
        access.organizationId,
        fundId
      );
    }

    return {
      expenseId,
      decision: input.decision,
      expenseStatus: outcome.expenseStatus,
      stepNumber,
      requiredApprovals: required,
      transactionId: outcome.transactionId,
    };
  }
}

export function createApprovalsService(): ApprovalsService {
  return new ApprovalsService();
}

export function ensureValidComment(comment: string | null | undefined): string {
  const trimmed = comment?.trim() ?? "";
  if (trimmed.length < 3) {
    throw new ValidationError("กรุณาระบุเหตุผลอย่างน้อย 3 ตัวอักษร");
  }
  return trimmed;
}
