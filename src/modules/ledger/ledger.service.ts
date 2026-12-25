import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  attachments,
  contributions,
  expenses,
  fundAccounts,
  funds,
  journalEntries,
  journalLines,
  transactions,
  userProfiles,
} from "@/db/schema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  assertBalancedJournalLines,
  fromMinorUnits,
  toMinorUnits,
} from "@/lib/money";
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

export type DbOrTx = Pick<
  Database,
  "select" | "insert" | "update" | "delete" | "execute"
>;

export interface PostJournalLineSpec {
  accountCode: string;
  debit: string;
  credit: string;
  currency: string;
  memo?: string;
}

export interface PostTransactionWithJournalInput {
  organizationId: string;
  fundId: string;
  type: "CONTRIBUTION" | "EXPENSE" | "REVERSAL";
  amount: string;
  currency: string;
  description: string;
  occurredAt: Date;
  actorUserId: string;
  reversesTransactionId?: string | null;
  reversesEntryId?: string | null;
  reversalReason?: string | null;
  lines: PostJournalLineSpec[];
}

export interface FundBalanceSummaryDTO {
  fundId: string;
  currency: string;
  confirmedBalance: string;
  totalConfirmedIn: string;
  totalConfirmedOut: string;
  pendingContributionCount: number;
  pendingExpenseCount: number;
}

export interface TransactionListItemDTO {
  id: string;
  referenceNumber: string;
  type: "CONTRIBUTION" | "EXPENSE" | "REVERSAL";
  amount: string;
  currency: string;
  description: string;
  occurredAt: string;
  postedAt: string;
  postedByName: string;
  reversesTransactionId: string | null;
  reversalReason: string | null;
  isReversed: boolean;
}

export interface TransactionDetailDTO extends TransactionListItemDTO {
  fundId: string;
  organizationId: string;
  journalEntry: {
    id: string;
    entryNumber: string;
    status: "POSTED";
    postedAt: string;
    lines: Array<{
      id: string;
      accountCode: string;
      accountName: string;
      accountType: string;
      debit: string;
      credit: string;
      currency: string;
      memo: string | null;
    }>;
  } | null;
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    downloadUrl: string;
    createdAt: string;
  }>;
  canReverse: boolean;
}

function generateReferenceNumber(
  type: "CONTRIBUTION" | "EXPENSE" | "REVERSAL"
): string {
  const prefix =
    type === "CONTRIBUTION" ? "CON" : type === "EXPENSE" ? "EXP" : "REV";
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KK-${prefix}-${datePart}-${rand}`;
}

function generateEntryNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `JE-${datePart}-${rand}`;
}

export async function postTransactionWithJournalInTx(
  tx: DbOrTx,
  input: PostTransactionWithJournalInput
): Promise<{
  transactionId: string;
  referenceNumber: string;
  journalEntryId: string;
  entryNumber: string;
}> {
  const { totalMinor } = assertBalancedJournalLines(input.lines);
  const expectedMinor = toMinorUnits(input.amount);
  if (totalMinor !== expectedMinor) {
    throw new ValidationError("ยอดรวมในสมุดรายวันไม่ตรงกับยอดธุรกรรม");
  }

  const accountRows = await tx
    .select({
      id: fundAccounts.id,
      code: fundAccounts.code,
    })
    .from(fundAccounts)
    .where(
      and(
        eq(fundAccounts.fundId, input.fundId),
        eq(fundAccounts.organizationId, input.organizationId)
      )
    );

  const accountIdByCode = new Map(accountRows.map((a) => [a.code, a.id]));
  for (const line of input.lines) {
    if (!accountIdByCode.has(line.accountCode)) {
      throw new ValidationError(
        `ไม่พบบัญชีทางบัญชีรหัส ${line.accountCode} ในกองทุนนี้`
      );
    }
  }

  const now = new Date();
  const referenceNumber = generateReferenceNumber(input.type);
  const entryNumber = generateEntryNumber();

  const insertedTx = await tx
    .insert(transactions)
    .values({
      organizationId: input.organizationId,
      fundId: input.fundId,
      referenceNumber,
      type: input.type,
      amount: fromMinorUnits(expectedMinor),
      currency: input.currency,
      description: input.description,
      occurredAt: input.occurredAt,
      reversesTransactionId: input.reversesTransactionId ?? null,
      reversalReason: input.reversalReason ?? null,
      createdBy: input.actorUserId,
      postedBy: input.actorUserId,
      postedAt: now,
    })
    .returning({ id: transactions.id });

  const transactionRow = insertedTx[0];
  if (!transactionRow) {
    throw new Error("Failed to insert transaction");
  }

  const insertedEntry = await tx
    .insert(journalEntries)
    .values({
      organizationId: input.organizationId,
      fundId: input.fundId,
      transactionId: transactionRow.id,
      entryNumber,
      status: "POSTED",
      description: input.description,
      reversesEntryId: input.reversesEntryId ?? null,
      reversalReason: input.reversalReason ?? null,
      createdBy: input.actorUserId,
      postedBy: input.actorUserId,
      postedAt: now,
    })
    .returning({ id: journalEntries.id });

  const entryRow = insertedEntry[0];
  if (!entryRow) {
    throw new Error("Failed to insert journal entry");
  }

  await tx.insert(journalLines).values(
    input.lines.map((line) => ({
      organizationId: input.organizationId,
      fundId: input.fundId,
      journalEntryId: entryRow.id,
      fundAccountId: accountIdByCode.get(line.accountCode)!,
      debit: fromMinorUnits(toMinorUnits(line.debit)),
      credit: fromMinorUnits(toMinorUnits(line.credit)),
      currency: line.currency,
      memo: line.memo ?? null,
    }))
  );

  return {
    transactionId: transactionRow.id,
    referenceNumber,
    journalEntryId: entryRow.id,
    entryNumber,
  };
}

export class LedgerService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService()
  ) {}

  async getFundBalancesMap(
    fundIds: string[]
  ): Promise<Map<string, FundBalanceSummaryDTO>> {
    const result = new Map<string, FundBalanceSummaryDTO>();
    if (fundIds.length === 0) {
      return result;
    }

    for (const id of fundIds) {
      result.set(id, {
        fundId: id,
        currency: "THB",
        confirmedBalance: "0.00",
        totalConfirmedIn: "0.00",
        totalConfirmedOut: "0.00",
        pendingContributionCount: 0,
        pendingExpenseCount: 0,
      });
    }

    const [lineRows, pendingContribRows, pendingExpenseRows] =
      await Promise.all([
        this.db
          .select({
            fundId: journalLines.fundId,
            accountCode: fundAccounts.code,
            debit: journalLines.debit,
            credit: journalLines.credit,
            currency: journalLines.currency,
          })
          .from(journalLines)
          .innerJoin(
            journalEntries,
            eq(journalEntries.id, journalLines.journalEntryId)
          )
          .innerJoin(
            fundAccounts,
            eq(fundAccounts.id, journalLines.fundAccountId)
          )
          .where(
            and(
              inArray(journalLines.fundId, fundIds),
              eq(journalEntries.status, "POSTED")
            )
          ),
        this.db
          .select({
            fundId: contributions.fundId,
          })
          .from(contributions)
          .where(
            and(
              inArray(contributions.fundId, fundIds),
              inArray(contributions.status, ["SUBMITTED", "UNDER_REVIEW"])
            )
          ),
        this.db
          .select({
            fundId: expenses.fundId,
          })
          .from(expenses)
          .where(
            and(
              inArray(expenses.fundId, fundIds),
              inArray(expenses.status, ["SUBMITTED", "PENDING_APPROVAL"])
            )
          ),
      ]);

    const accumulators = new Map<
      string,
      {
        assetMinor: bigint;
        inMinor: bigint;
        outMinor: bigint;
        currency: string;
      }
    >();

    for (const row of lineRows) {
      const acc = accumulators.get(row.fundId) ?? {
        assetMinor: BigInt(0),
        inMinor: BigInt(0),
        outMinor: BigInt(0),
        currency: row.currency,
      };
      const debit = toMinorUnits(row.debit);
      const credit = toMinorUnits(row.credit);

      if (row.accountCode === "1000") {
        acc.assetMinor += debit - credit;
      } else if (row.accountCode === "3000") {
        acc.inMinor += credit - debit;
      } else if (row.accountCode === "5000") {
        acc.outMinor += debit - credit;
      }
      accumulators.set(row.fundId, acc);
    }

    for (const [fundId, acc] of accumulators.entries()) {
      const entry = result.get(fundId);
      if (!entry) continue;
      entry.currency = acc.currency;
      entry.confirmedBalance = fromMinorUnits(acc.assetMinor);
      entry.totalConfirmedIn = fromMinorUnits(acc.inMinor);
      entry.totalConfirmedOut = fromMinorUnits(acc.outMinor);
    }

    for (const row of pendingContribRows) {
      const entry = result.get(row.fundId);
      if (entry) entry.pendingContributionCount += 1;
    }

    for (const row of pendingExpenseRows) {
      const entry = result.get(row.fundId);
      if (entry) entry.pendingExpenseCount += 1;
    }

    return result;
  }

  async getFundBalanceSummary(
    actorUserId: string,
    fundId: string
  ): Promise<FundBalanceSummaryDTO> {
    await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );
    const map = await this.getFundBalancesMap([fundId]);
    return (
      map.get(fundId) ?? {
        fundId,
        currency: "THB",
        confirmedBalance: "0.00",
        totalConfirmedIn: "0.00",
        totalConfirmedOut: "0.00",
        pendingContributionCount: 0,
        pendingExpenseCount: 0,
      }
    );
  }

  async listFundTransactions(
    actorUserId: string,
    fundId: string,
    limit = 50
  ): Promise<TransactionListItemDTO[]> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select({
        id: transactions.id,
        referenceNumber: transactions.referenceNumber,
        type: transactions.type,
        amount: transactions.amount,
        currency: transactions.currency,
        description: transactions.description,
        occurredAt: transactions.occurredAt,
        postedAt: transactions.postedAt,
        postedByName: userProfiles.displayName,
        reversesTransactionId: transactions.reversesTransactionId,
        reversalReason: transactions.reversalReason,
      })
      .from(transactions)
      .innerJoin(userProfiles, eq(userProfiles.userId, transactions.postedBy))
      .where(
        and(
          eq(transactions.fundId, fundId),
          eq(transactions.organizationId, access.organizationId)
        )
      )
      .orderBy(desc(transactions.postedAt))
      .limit(limit);

    const reversedIds = new Set(
      rows
        .map((r) => r.reversesTransactionId)
        .filter((id): id is string => Boolean(id))
    );

    return rows.map((row) => ({
      id: row.id,
      referenceNumber: row.referenceNumber,
      type: row.type,
      amount: row.amount,
      currency: row.currency,
      description: row.description,
      occurredAt: row.occurredAt.toISOString(),
      postedAt: row.postedAt.toISOString(),
      postedByName: row.postedByName,
      reversesTransactionId: row.reversesTransactionId,
      reversalReason: row.reversalReason,
      isReversed: reversedIds.has(row.id),
    }));
  }

  async getTransactionDetail(
    actorUserId: string,
    fundId: string,
    transactionId: string
  ): Promise<TransactionDetailDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const txRows = await this.db
      .select({
        tx: transactions,
        postedByName: userProfiles.displayName,
      })
      .from(transactions)
      .innerJoin(userProfiles, eq(userProfiles.userId, transactions.postedBy))
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.fundId, fundId),
          eq(transactions.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const found = txRows[0];
    if (!found) {
      throw new NotFoundError("ไม่พบรายการธุรกรรมที่ต้องการ");
    }

    const [reversalRows, entryRows, linkedContribRows, linkedExpenseRows] =
      await Promise.all([
        this.db
          .select({ id: transactions.id })
          .from(transactions)
          .where(eq(transactions.reversesTransactionId, transactionId))
          .limit(1),
        this.db
          .select()
          .from(journalEntries)
          .where(eq(journalEntries.transactionId, transactionId))
          .limit(1),
        this.db
          .select({ id: contributions.id })
          .from(contributions)
          .where(eq(contributions.transactionId, transactionId))
          .limit(1),
        this.db
          .select({ id: expenses.id })
          .from(expenses)
          .where(eq(expenses.transactionId, transactionId))
          .limit(1),
      ]);

    const entry = entryRows[0] ?? null;
    const lineRows = entry
      ? await this.db
          .select({
            id: journalLines.id,
            accountCode: fundAccounts.code,
            accountName: fundAccounts.name,
            accountType: fundAccounts.accountType,
            debit: journalLines.debit,
            credit: journalLines.credit,
            currency: journalLines.currency,
            memo: journalLines.memo,
          })
          .from(journalLines)
          .innerJoin(
            fundAccounts,
            eq(fundAccounts.id, journalLines.fundAccountId)
          )
          .where(eq(journalLines.journalEntryId, entry.id))
      : [];

    const attachmentTargets: string[] = [transactionId];
    if (linkedContribRows[0]) attachmentTargets.push(linkedContribRows[0].id);
    if (linkedExpenseRows[0]) attachmentTargets.push(linkedExpenseRows[0].id);

    const attachmentRows = await this.db
      .select()
      .from(attachments)
      .where(
        and(
          eq(attachments.fundId, fundId),
          eq(attachments.organizationId, access.organizationId),
          inArray(attachments.entityId, attachmentTargets)
        )
      )
      .orderBy(desc(attachments.createdAt));

    const isReversed = reversalRows.length > 0;
    const requiredPerm =
      found.tx.type === "CONTRIBUTION"
        ? PERMISSIONS.CONTRIBUTION_RECORD
        : PERMISSIONS.EXPENSE_RECORD;
    const hasReversePerm =
      roleHasPermission(access.orgRoleCode, requiredPerm) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, requiredPerm));

    return {
      id: found.tx.id,
      fundId: found.tx.fundId,
      organizationId: found.tx.organizationId,
      referenceNumber: found.tx.referenceNumber,
      type: found.tx.type,
      amount: found.tx.amount,
      currency: found.tx.currency,
      description: found.tx.description,
      occurredAt: found.tx.occurredAt.toISOString(),
      postedAt: found.tx.postedAt.toISOString(),
      postedByName: found.postedByName,
      reversesTransactionId: found.tx.reversesTransactionId,
      reversalReason: found.tx.reversalReason,
      isReversed,
      journalEntry: entry
        ? {
            id: entry.id,
            entryNumber: entry.entryNumber,
            status: entry.status,
            postedAt: entry.postedAt.toISOString(),
            lines: lineRows,
          }
        : null,
      attachments: attachmentRows.map((a) => ({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        downloadUrl: `/api/v1/funds/${fundId}/attachments/${a.id}`,
        createdAt: a.createdAt.toISOString(),
      })),
      canReverse: found.tx.type !== "REVERSAL" && !isReversed && hasReversePerm,
    };
  }

  async reverseTransaction(
    actorUserId: string,
    fundId: string,
    transactionId: string,
    reason: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{ reversalTransactionId: string; referenceNumber: string }> {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new ValidationError("กรุณาระบุเหตุผลการกลับรายการอย่างน้อย 3 ตัวอักษร");
    }

    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const fundRows = await this.db
      .select({ status: funds.status })
      .from(funds)
      .where(eq(funds.id, fundId))
      .limit(1);
    if (
      fundRows[0]?.status === "CLOSED" ||
      fundRows[0]?.status === "ARCHIVED"
    ) {
      throw new ConflictError("กองทุนนี้ถูกปิดแล้ว ไม่สามารถทำ Reversal ได้");
    }

    const txRows = await this.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.fundId, fundId),
          eq(transactions.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const originalTx = txRows[0];
    if (!originalTx) {
      throw new NotFoundError("ไม่พบรายการธุรกรรมที่ต้องการกลับรายการ");
    }
    if (originalTx.type === "REVERSAL") {
      throw new ValidationError("ไม่สามารถกลับรายการของรายการ Reversal ซ้ำได้");
    }

    await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      originalTx.type === "CONTRIBUTION"
        ? PERMISSIONS.CONTRIBUTION_RECORD
        : PERMISSIONS.EXPENSE_RECORD
    );

    const existingReversal = await this.db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.reversesTransactionId, transactionId))
      .limit(1);

    if (existingReversal[0]) {
      throw new ConflictError("รายการธุรกรรมนี้ถูกกลับรายการไปแล้ว");
    }

    const originalEntryRows = await this.db
      .select()
      .from(journalEntries)
      .where(eq(journalEntries.transactionId, transactionId))
      .limit(1);
    const originalEntry = originalEntryRows[0];
    if (!originalEntry) {
      throw new NotFoundError("ไม่พบสมุดรายวันของธุรกรรมเดิม");
    }

    const originalLines = await this.db
      .select({
        accountCode: fundAccounts.code,
        debit: journalLines.debit,
        credit: journalLines.credit,
        currency: journalLines.currency,
        memo: journalLines.memo,
      })
      .from(journalLines)
      .innerJoin(fundAccounts, eq(fundAccounts.id, journalLines.fundAccountId))
      .where(eq(journalLines.journalEntryId, originalEntry.id));

    if (originalLines.length < 2) {
      throw new ValidationError("สมุดรายวันเดิมไม่สมบูรณ์");
    }

    const result = await this.db.transaction(async (tx) => {
      // Invert every Debit <-> Credit line
      const invertedLines: PostJournalLineSpec[] = originalLines.map((l) => ({
        accountCode: l.accountCode,
        debit: l.credit,
        credit: l.debit,
        currency: l.currency,
        memo: `Reversal of ${originalTx.referenceNumber}: ${trimmedReason}`,
      }));

      const posted = await postTransactionWithJournalInTx(tx, {
        organizationId: access.organizationId,
        fundId,
        type: "REVERSAL",
        amount: originalTx.amount,
        currency: originalTx.currency,
        description: `กลับรายการ ${originalTx.referenceNumber}: ${originalTx.description}`,
        occurredAt: new Date(),
        actorUserId,
        reversesTransactionId: originalTx.id,
        reversesEntryId: originalEntry.id,
        reversalReason: trimmedReason,
        lines: invertedLines,
      });

      const now = new Date();
      if (originalTx.type === "EXPENSE") {
        await tx
          .update(expenses)
          .set({
            status: "VOIDED",
            voidedAt: now,
            voidReason: trimmedReason,
            updatedAt: now,
          })
          .where(eq(expenses.transactionId, originalTx.id));
      } else if (originalTx.type === "CONTRIBUTION") {
        await tx
          .update(contributions)
          .set({
            status: "CANCELLED",
            rejectionReason: trimmedReason,
            updatedAt: now,
          })
          .where(eq(contributions.transactionId, originalTx.id));
      }

      return posted;
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "TRANSACTION_REVERSED",
      entityType: "transaction",
      entityId: result.transactionId,
      oldValues: {
        originalTransactionId: originalTx.id,
        originalReference: originalTx.referenceNumber,
        amount: originalTx.amount,
      },
      newValues: {
        reversalReference: result.referenceNumber,
      },
      reason: trimmedReason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      reversalTransactionId: result.transactionId,
      referenceNumber: result.referenceNumber,
    };
  }
}

export function createLedgerService(): LedgerService {
  return new LedgerService();
}
