import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  expenseCategories,
  expenseShares,
  expenses,
  fundPolicies,
  funds,
  organizationMembers,
  userProfiles,
} from "@/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { computeRequiredApprovals } from "@/modules/approvals/approval-policy";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import type {
  CreateCategoryInput,
  CreateExpenseInput,
} from "@/modules/expenses/expenses.validation";
import {
  postTransactionWithJournalInTx,
  type DbOrTx,
} from "@/modules/ledger/ledger.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";
import {
  createNotificationsService,
  type NotificationsService,
} from "@/modules/notifications/notifications.service";
import {
  calculateExpenseShares,
  type ComputedExpenseShare,
} from "@/modules/settlements/split-calculator";

export interface ExpenseCategoryDTO {
  id: string;
  code: string;
  name: string;
  color: string;
  isSystem: boolean;
}

export interface ExpenseDTO {
  id: string;
  fundId: string;
  transactionId: string | null;
  categoryId: string;
  categoryName: string;
  amount: string;
  currency: string;
  incurredAt: string;
  description: string;
  vendorName: string | null;
  paidByUserId: string;
  paidByName: string;
  paymentMethod: "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";
  fundingSource: "FUND_MONEY" | "OUT_OF_POCKET";
  requiredApprovals: number;
  splitMethod: "NONE" | "EQUAL" | "PERCENTAGE" | "CUSTOM";
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "PENDING_APPROVAL"
    | "APPROVED"
    | "REJECTED"
    | "POSTED"
    | "VOIDED";
  postedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdAt: string;
}

const DEFAULT_EXPENSE_CATEGORIES: ReadonlyArray<{
  code: string;
  name: string;
  color: string;
}> = [
  { code: "FOOD", name: "อาหารและเครื่องดื่ม", color: "#D96C91" },
  { code: "TRAVEL", name: "เดินทางและน้ำมัน", color: "#6687A8" },
  { code: "STAY", name: "ที่พัก", color: "#C18A43" },
  { code: "SUPPLIES", name: "อุปกรณ์และของใช้", color: "#39866A" },
  { code: "ACTIVITY", name: "กิจกรรมและสันทนาการ", color: "#C65C64" },
  { code: "OTHER", name: "อื่น ๆ", color: "#82747A" },
];

export async function ensureDefaultExpenseCategories(
  dbOrTx: DbOrTx,
  organizationId: string,
  fundId: string
): Promise<void> {
  await dbOrTx
    .insert(expenseCategories)
    .values(
      DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        organizationId,
        fundId,
        code: c.code,
        name: c.name,
        color: c.color,
        isSystem: true,
      }))
    )
    .onConflictDoNothing({
      target: [expenseCategories.fundId, expenseCategories.code],
    });
}

export class ExpensesService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly notifications: NotificationsService = createNotificationsService()
  ) {}

  async listCategories(
    actorUserId: string,
    fundId: string
  ): Promise<ExpenseCategoryDTO[]> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    await ensureDefaultExpenseCategories(this.db, access.organizationId, fundId);

    const rows = await this.db
      .select()
      .from(expenseCategories)
      .where(
        and(
          eq(expenseCategories.fundId, fundId),
          eq(expenseCategories.organizationId, access.organizationId)
        )
      )
      .orderBy(expenseCategories.name);

    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      color: r.color,
      isSystem: r.isSystem,
    }));
  }

  async createCategory(
    actorUserId: string,
    fundId: string,
    input: CreateCategoryInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<ExpenseCategoryDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_UPDATE
    );

    const dup = await this.db
      .select({ id: expenseCategories.id })
      .from(expenseCategories)
      .where(
        and(
          eq(expenseCategories.fundId, fundId),
          eq(expenseCategories.code, input.code)
        )
      )
      .limit(1);

    if (dup[0]) {
      throw new ConflictError("รหัสหมวดรายจ่ายนี้มีอยู่ในกองทุนแล้ว");
    }

    const inserted = await this.db
      .insert(expenseCategories)
      .values({
        organizationId: access.organizationId,
        fundId,
        code: input.code,
        name: input.name,
        color: input.color,
        isSystem: false,
      })
      .returning();

    const row = inserted[0]!;

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "EXPENSE_CATEGORY_CREATED",
      entityType: "expense_category",
      entityId: row.id,
      newValues: { code: row.code, name: row.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      color: row.color,
      isSystem: row.isSystem,
    };
  }

  async listExpenses(
    actorUserId: string,
    fundId: string
  ): Promise<ExpenseDTO[]> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select({
        expense: expenses,
        categoryName: expenseCategories.name,
        paidByName: userProfiles.displayName,
      })
      .from(expenses)
      .innerJoin(
        expenseCategories,
        eq(expenseCategories.id, expenses.categoryId)
      )
      .innerJoin(userProfiles, eq(userProfiles.userId, expenses.paidByUserId))
      .where(
        and(
          eq(expenses.fundId, fundId),
          eq(expenses.organizationId, access.organizationId)
        )
      )
      .orderBy(desc(expenses.createdAt))
      .limit(50);

    return rows.map((r) => ({
      id: r.expense.id,
      fundId: r.expense.fundId,
      transactionId: r.expense.transactionId,
      categoryId: r.expense.categoryId,
      categoryName: r.categoryName,
      amount: r.expense.amount,
      currency: r.expense.currency,
      incurredAt: r.expense.incurredAt.toISOString(),
      description: r.expense.description,
      vendorName: r.expense.vendorName,
      paidByUserId: r.expense.paidByUserId,
      paidByName: r.paidByName,
      paymentMethod: r.expense.paymentMethod,
      fundingSource: r.expense.fundingSource,
      requiredApprovals: r.expense.requiredApprovals,
      splitMethod: r.expense.splitMethod,
      status: r.expense.status,
      postedAt: r.expense.postedAt ? r.expense.postedAt.toISOString() : null,
      voidedAt: r.expense.voidedAt ? r.expense.voidedAt.toISOString() : null,
      voidReason: r.expense.voidReason,
      createdAt: r.expense.createdAt.toISOString(),
    }));
  }

  async createExpense(
    actorUserId: string,
    fundId: string,
    input: CreateExpenseInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{
    id: string;
    status: "POSTED" | "APPROVED" | "PENDING_APPROVAL";
    requiredApprovals: number;
    transactionId: string | null;
    referenceNumber: string | null;
  }> {
    // Check tenant membership first (FUND_VIEW), then verify write role against fund policy
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const [fundRows, policyRows, categoryRows] = await Promise.all([
      this.db
        .select({
          id: funds.id,
          name: funds.name,
          status: funds.status,
          mode: funds.mode,
          currency: funds.currency,
        })
        .from(funds)
        .where(
          and(
            eq(funds.id, fundId),
            eq(funds.organizationId, access.organizationId)
          )
        )
        .limit(1),
      this.db
        .select()
        .from(fundPolicies)
        .where(eq(fundPolicies.fundId, fundId))
        .limit(1),
      this.db
        .select({ id: expenseCategories.id, name: expenseCategories.name })
        .from(expenseCategories)
        .where(
          and(
            eq(expenseCategories.id, input.categoryId),
            eq(expenseCategories.fundId, fundId),
            eq(expenseCategories.organizationId, access.organizationId)
          )
        )
        .limit(1),
    ]);

    const effectiveRole = access.fundRoleCode ?? access.orgRoleCode;
    const hasExpenseRecordPerm =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.EXPENSE_RECORD) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.EXPENSE_RECORD));
    const isReadOnlyRole =
      effectiveRole === ROLE_CODES.VIEWER ||
      effectiveRole === ROLE_CODES.AUDITOR;

    if (input.fundingSource === "OUT_OF_POCKET") {
      if (isReadOnlyRole) {
        throw new ForbiddenError("บทบาทผู้ดู/ผู้ตรวจสอบไม่สามารถบันทึกรายจ่ายได้");
      }
    } else {
      // FUND_MONEY: allow EXPENSE_RECORD roles, OR active non-readonly members in open groups (approvalMode === "NONE")
      const isOpenGroup = policyRows[0]?.approvalMode === "NONE";
      if (!hasExpenseRecordPerm && !(isOpenGroup && !isReadOnlyRole)) {
        throw new ForbiddenError("บทบาทของคุณไม่มีสิทธิ์บันทึกรายจ่ายจากเงินกองกลาง");
      }
    }

    const fund = fundRows[0];
    if (!fund) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการ");
    }
    if (fund.status !== "ACTIVE") {
      throw new ValidationError(
        "ไม่สามารถบันทึกรายจ่ายได้ เนื่องจากกองทุนไม่ได้อยู่ในสถานะเปิดใช้งาน"
      );
    }

    const category = categoryRows[0];
    if (!category) {
      throw new ValidationError("ไม่พบหมวดค่าใช้จ่ายในกองทุนนี้");
    }

    const paidByUserId = input.paidByUserId ?? actorUserId;
    const usersToVerify = new Set<string>([paidByUserId]);

    let computedShares: ComputedExpenseShare[] = [];
    if (input.splitMethod !== "NONE") {
      computedShares = calculateExpenseShares(
        input.amount,
        input.splitMethod,
        input.shares
      );
      for (const s of computedShares) {
        usersToVerify.add(s.userId);
      }
    } else if (input.fundingSource === "OUT_OF_POCKET") {
      throw new ValidationError(
        "รายจ่ายที่สมาชิกสำรองจ่ายต้องเลือกรูปแบบการหารและผู้ร่วมหารอย่างน้อย 1 คน"
      );
    }

    const verifiedOrgMembers = await this.db
      .select({ userId: organizationMembers.userId })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, access.organizationId),
          eq(organizationMembers.status, "ACTIVE"),
          inArray(organizationMembers.userId, [...usersToVerify])
        )
      );

    if (verifiedOrgMembers.length < usersToVerify.size) {
      throw new ForbiddenError(
        "ผู้จ่ายและผู้ร่วมหารทุกคนต้องเป็นสมาชิกในกลุ่มหรือองค์กรเดียวกัน"
      );
    }

    const policy = policyRows[0] ?? {
      approvalMode: "THRESHOLD" as const,
      requireSeparationOfDuties: true,
      managerApprovalLimit: "1000.00",
      singleApproverLimit: "5000.00",
    };

    const requiredApprovals =
      input.fundingSource === "OUT_OF_POCKET" && fund.mode === "SHARED_EXPENSE"
        ? 0
        : computeRequiredApprovals(input.amount, policy);

    const incurredAt = input.incurredAt
      ? new Date(input.incurredAt)
      : new Date();
    const ledgerDesc = input.vendorName
      ? `[${category.name}] ${input.description} (${input.vendorName})`
      : `[${category.name}] ${input.description}`;

    if (requiredApprovals > 0) {
      const expenseId = await this.db.transaction(async (tx) => {
        const inserted = await tx
          .insert(expenses)
          .values({
            organizationId: access.organizationId,
            fundId,
            transactionId: null,
            categoryId: category.id,
            amount: input.amount,
            currency: fund.currency,
            incurredAt,
            description: input.description,
            vendorName: input.vendorName ?? null,
            paidByUserId,
            paymentMethod: input.paymentMethod,
            recordedByUserId: actorUserId,
            fundingSource: input.fundingSource,
            requiredApprovals,
            splitMethod: input.splitMethod,
            status: "PENDING_APPROVAL",
          })
          .returning({ id: expenses.id });

        const id = inserted[0]!.id;

        if (computedShares.length > 0) {
          await tx.insert(expenseShares).values(
            computedShares.map((s) => ({
              organizationId: access.organizationId,
              fundId,
              expenseId: id,
              userId: s.userId,
              splitMethod: s.splitMethod,
              weightOrPercent: s.weightOrPercent,
              shareAmount: s.shareAmount,
              currency: fund.currency,
            }))
          );
        }

        return id;
      });

      await this.audit.record({
        actorUserId,
        organizationId: access.organizationId,
        fundId,
        action: "EXPENSE_PENDING_APPROVAL",
        entityType: "expense",
        entityId: expenseId,
        newValues: {
          amount: input.amount,
          category: category.name,
          requiredApprovals,
          fundingSource: input.fundingSource,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      await this.notifications.notifyFundRoles({
        organizationId: access.organizationId,
        fundId,
        roleCodes: [ROLE_CODES.FUND_OWNER, ROLE_CODES.APPROVER],
        excludeUserId: actorUserId,
        type: "APPROVAL_REQUESTED",
        title: `คำขออนุมัติรายจ่ายใหม่ใน "${fund.name}"`,
        body: `"${input.description}" จำนวน ${input.amount} ${fund.currency} (ต้องอนุมัติ ${requiredApprovals} คน)`,
        linkUrl: `/funds/${fundId}/approvals`,
      });

      return {
        id: expenseId,
        status: "PENDING_APPROVAL",
        requiredApprovals,
        transactionId: null,
        referenceNumber: null,
      };
    }

    // Immediate post (FUND_MONEY -> Double-entry Ledger; OUT_OF_POCKET -> APPROVED for Settlement)
    const created = await this.db.transaction(async (tx) => {
      const now = new Date();
      let transactionId: string | null = null;
      let referenceNumber: string | null = null;

      if (input.fundingSource === "FUND_MONEY") {
        const posted = await postTransactionWithJournalInTx(tx, {
          organizationId: access.organizationId,
          fundId,
          type: "EXPENSE",
          amount: input.amount,
          currency: fund.currency,
          description: ledgerDesc,
          occurredAt: incurredAt,
          actorUserId,
          lines: [
            {
              accountCode: "5000",
              debit: input.amount,
              credit: "0.00",
              currency: fund.currency,
              memo: ledgerDesc,
            },
            {
              accountCode: "1000",
              debit: "0.00",
              credit: input.amount,
              currency: fund.currency,
              memo: ledgerDesc,
            },
          ],
        });
        transactionId = posted.transactionId;
        referenceNumber = posted.referenceNumber;
      }

      const finalStatus =
        input.fundingSource === "FUND_MONEY"
          ? ("POSTED" as const)
          : ("APPROVED" as const);

      const inserted = await tx
        .insert(expenses)
        .values({
          organizationId: access.organizationId,
          fundId,
          transactionId,
          categoryId: category.id,
          amount: input.amount,
          currency: fund.currency,
          incurredAt,
          description: input.description,
          vendorName: input.vendorName ?? null,
          paidByUserId,
          paymentMethod: input.paymentMethod,
          recordedByUserId: actorUserId,
          fundingSource: input.fundingSource,
          requiredApprovals: 0,
          splitMethod: input.splitMethod,
          status: finalStatus,
          postedAt: now,
        })
        .returning({ id: expenses.id });

      const expenseId = inserted[0]!.id;

      if (computedShares.length > 0) {
        await tx.insert(expenseShares).values(
          computedShares.map((s) => ({
            organizationId: access.organizationId,
            fundId,
            expenseId,
            userId: s.userId,
            splitMethod: s.splitMethod,
            weightOrPercent: s.weightOrPercent,
            shareAmount: s.shareAmount,
            currency: fund.currency,
          }))
        );
      }

      return {
        id: expenseId,
        status: finalStatus,
        requiredApprovals: 0,
        transactionId,
        referenceNumber,
      };
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action:
        created.status === "POSTED"
          ? "EXPENSE_POSTED"
          : "SHARED_EXPENSE_RECORDED",
      entityType: "expense",
      entityId: created.id,
      newValues: {
        amount: input.amount,
        category: category.name,
        fundingSource: input.fundingSource,
        splitMethod: input.splitMethod,
        referenceNumber: created.referenceNumber,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    if (created.status === "POSTED") {
      await Promise.all([
        this.notifications.notifyFundMembers({
          organizationId: access.organizationId,
          fundId,
          excludeUserId: actorUserId,
          type: "EXPENSE_POSTED",
          title: `รายการจ่ายใหม่ใน "${fund.name}"`,
          body: `${input.description} — ${input.amount} ${fund.currency} (ตัดยอดกองกลางแล้ว)`,
          linkUrl: `/funds/${fundId}/expenses`,
        }),
        this.notifications.checkAndNotifyLowBalance(
          access.organizationId,
          fundId
        ),
      ]);
    } else if (created.status === "APPROVED") {
      await this.notifications.notifyFundMembers({
        organizationId: access.organizationId,
        fundId,
        excludeUserId: actorUserId,
        type: "EXPENSE_POSTED",
        title: `รายการสำรองจ่ายหารเพื่อนใหม่ใน "${fund.name}"`,
        body: `${input.description} — ${input.amount} ${fund.currency}`,
        linkUrl: `/funds/${fundId}/settlements`,
      });
    }

    return created;
  }
}

export function createExpensesService(): ExpensesService {
  return new ExpensesService();
}
