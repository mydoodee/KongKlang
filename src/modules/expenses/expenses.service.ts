import { and, desc, eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  expenseCategories,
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
import { toMinorUnits } from "@/lib/money";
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
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";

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
    private readonly audit: AuditService = createAuditService()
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
    status: "POSTED" | "PENDING_APPROVAL";
    transactionId: string | null;
    referenceNumber: string | null;
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.EXPENSE_RECORD
    );

    const [fundRows, policyRows, categoryRows] = await Promise.all([
      this.db
        .select({ id: funds.id, status: funds.status, currency: funds.currency })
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
    if (paidByUserId !== actorUserId) {
      const memberCheck = await this.db
        .select({ id: organizationMembers.id })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, access.organizationId),
            eq(organizationMembers.userId, paidByUserId),
            eq(organizationMembers.status, "ACTIVE")
          )
        )
        .limit(1);
      if (!memberCheck[0]) {
        throw new ForbiddenError("ผู้จ่ายเงินต้องเป็นสมาชิกในกลุ่มหรือองค์กรเดียวกัน");
      }
    }

    const policy = policyRows[0];
    const amountMinor = toMinorUnits(input.amount);
    const managerLimitMinor = toMinorUnits(
      policy?.managerApprovalLimit ?? "1000.00"
    );

    const requiresApproval =
      policy?.approvalMode === "ALL" ||
      (policy?.approvalMode === "THRESHOLD" && amountMinor > managerLimitMinor);

    const incurredAt = input.incurredAt
      ? new Date(input.incurredAt)
      : new Date();
    const ledgerDesc = input.vendorName
      ? `[${category.name}] ${input.description} (${input.vendorName})`
      : `[${category.name}] ${input.description}`;

    if (requiresApproval) {
      const inserted = await this.db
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
          status: "PENDING_APPROVAL",
        })
        .returning({ id: expenses.id });

      const expenseId = inserted[0]!.id;

      await this.audit.record({
        actorUserId,
        organizationId: access.organizationId,
        fundId,
        action: "EXPENSE_PENDING_APPROVAL",
        entityType: "expense",
        entityId: expenseId,
        newValues: { amount: input.amount, category: category.name },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return {
        id: expenseId,
        status: "PENDING_APPROVAL",
        transactionId: null,
        referenceNumber: null,
      };
    }

    const created = await this.db.transaction(async (tx) => {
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

      const now = new Date();
      const inserted = await tx
        .insert(expenses)
        .values({
          organizationId: access.organizationId,
          fundId,
          transactionId: posted.transactionId,
          categoryId: category.id,
          amount: input.amount,
          currency: fund.currency,
          incurredAt,
          description: input.description,
          vendorName: input.vendorName ?? null,
          paidByUserId,
          paymentMethod: input.paymentMethod,
          recordedByUserId: actorUserId,
          status: "POSTED",
          postedAt: now,
        })
        .returning({ id: expenses.id });

      return {
        id: inserted[0]!.id,
        status: "POSTED" as const,
        transactionId: posted.transactionId,
        referenceNumber: posted.referenceNumber,
      };
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "EXPENSE_POSTED",
      entityType: "expense",
      entityId: created.id,
      newValues: {
        amount: input.amount,
        category: category.name,
        referenceNumber: created.referenceNumber,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }
}

export function createExpensesService(): ExpensesService {
  return new ExpensesService();
}
