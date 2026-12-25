import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  contributions,
  expenseCategories,
  expenseShares,
  expenses,
  fundAccounts,
  fundClosings,
  fundMembers,
  funds,
  journalEntries,
  journalLines,
  organizations,
  transactions,
  userProfiles,
  type FundClosingReportSnapshot,
} from "@/db/schema";
import { NotFoundError } from "@/lib/errors";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
import {
  createLedgerService,
  type LedgerService,
} from "@/modules/ledger/ledger.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";
import {
  createSettlementsService,
  type MemberSettlementSummaryDTO,
  type SettlementRecordDTO,
  type SettlementsService,
  type SuggestedTransferDTO,
} from "@/modules/settlements/settlements.service";
import type { ReportQueryInput } from "@/modules/reports/reports.validation";

export interface CategoryBreakdownDTO {
  categoryId: string;
  categoryName: string;
  color: string;
  totalAmount: string;
  percentOfExpenses: number;
  count: number;
}

export interface MemberReportRowDTO {
  userId: string;
  displayName: string;
  contributedAmount: string;
  fundExpenseAmount: string;
  outOfPocketAmount: string;
  shareAmount: string;
  settlementPaid: string;
  settlementReceived: string;
  netSettlementBalance: string;
}

export interface PeriodSeriesPointDTO {
  periodKey: string;
  label: string;
  inAmount: string;
  outAmount: string;
  netAmount: string;
}

export interface PendingItemReportDTO {
  id: string;
  kind: "EXPENSE" | "CONTRIBUTION";
  title: string;
  amount: string;
  currency: string;
  status: string;
  actorName: string;
  createdAt: string;
}

export interface ReportTransactionRowDTO {
  id: string;
  referenceNumber: string;
  type: "CONTRIBUTION" | "EXPENSE" | "REVERSAL";
  amount: string;
  currency: string;
  description: string;
  occurredAt: string;
  postedAt: string;
  postedByName: string;
  reversalReason: string | null;
}

export interface FundClosingRecordDTO {
  id: string;
  fundId: string;
  ledgerBalance: string;
  totalConfirmedIn: string;
  totalConfirmedOut: string;
  actualCashBalance: string;
  varianceAmount: string;
  pendingApprovalsCount: number;
  unsettledBalanceTotal: string;
  reconciliationNote: string | null;
  closedByUserId: string;
  closedByName: string;
  closedAt: string;
  snapshot: FundClosingReportSnapshot;
}

export interface FundReportDTO {
  generatedAt: string;
  range: {
    from: string | null;
    to: string | null;
  };
  fund: {
    id: string;
    organizationId: string;
    organizationName: string;
    code: string;
    name: string;
    mode: string;
    type: string;
    currency: string;
    status: string;
  };
  summary: {
    confirmedBalance: string;
    totalConfirmedIn: string;
    totalConfirmedOut: string;
    periodIn: string;
    periodOut: string;
    periodNet: string;
    postedTransactionCount: number;
    pendingContributionCount: number;
    pendingExpenseCount: number;
  };
  byCategory: CategoryBreakdownDTO[];
  byMember: MemberReportRowDTO[];
  byPeriod: PeriodSeriesPointDTO[];
  pendingItems: PendingItemReportDTO[];
  settlements: {
    memberBalances: MemberSettlementSummaryDTO[];
    suggestedTransfers: SuggestedTransferDTO[];
    records: SettlementRecordDTO[];
    totalUnsettledAmount: string;
  };
  transactions: ReportTransactionRowDTO[];
  closing: FundClosingRecordDTO | null;
}

function startOfDayBangkok(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000+07:00`);
}

function endOfDayBangkok(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+07:00`);
}

function formatBangkokDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "0000";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function computeVarianceMinor(
  actualCashBalance: string,
  ledgerBalance: string
): bigint {
  return toMinorUnits(actualCashBalance) - toMinorUnits(ledgerBalance);
}

export class ReportsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly ledger: LedgerService = createLedgerService(),
    private readonly settlementsService: SettlementsService = createSettlementsService()
  ) {}

  async getFundReport(
    actorUserId: string,
    fundId: string,
    query: Partial<ReportQueryInput> = {}
  ): Promise<FundReportDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.REPORT_VIEW
    );

    const fundRows = await this.db
      .select({
        fund: funds,
        organizationName: organizations.name,
      })
      .from(funds)
      .innerJoin(organizations, eq(organizations.id, funds.organizationId))
      .where(
        and(
          eq(funds.id, fundId),
          eq(funds.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const fundRow = fundRows[0];
    if (!fundRow) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการดูรายงาน");
    }

    const fromDate = query.from ? startOfDayBangkok(query.from) : null;
    const toDate = query.to ? endOfDayBangkok(query.to) : null;

    const txConditions = [
      eq(transactions.fundId, fundId),
      eq(transactions.organizationId, access.organizationId),
    ];
    if (fromDate) txConditions.push(gte(transactions.occurredAt, fromDate));
    if (toDate) txConditions.push(lte(transactions.occurredAt, toDate));

    const contribConditions = [
      eq(contributions.fundId, fundId),
      eq(contributions.organizationId, access.organizationId),
      eq(contributions.status, "CONFIRMED"),
    ];
    if (fromDate) contribConditions.push(gte(contributions.receivedAt, fromDate));
    if (toDate) contribConditions.push(lte(contributions.receivedAt, toDate));

    const expenseConditions = [
      eq(expenses.fundId, fundId),
      eq(expenses.organizationId, access.organizationId),
      inArray(expenses.status, ["POSTED", "APPROVED"]),
    ];
    if (fromDate) expenseConditions.push(gte(expenses.incurredAt, fromDate));
    if (toDate) expenseConditions.push(lte(expenses.incurredAt, toDate));

    const [
      ledgerSummary,
      settlementBoard,
      txRows,
      periodLineRows,
      confirmedContribs,
      postedExpenses,
      pendingExpenseRows,
      pendingContribRows,
      memberRows,
      closingRows,
    ] = await Promise.all([
      this.ledger.getFundBalanceSummary(actorUserId, fundId),
      this.settlementsService.getFundSettlementBoard(actorUserId, fundId),
      this.db
        .select({
          tx: transactions,
          postedByName: userProfiles.displayName,
        })
        .from(transactions)
        .innerJoin(userProfiles, eq(userProfiles.userId, transactions.postedBy))
        .where(and(...txConditions))
        .orderBy(desc(transactions.occurredAt), desc(transactions.postedAt))
        .limit(500),
      this.db
        .select({
          accountCode: fundAccounts.code,
          debit: journalLines.debit,
          credit: journalLines.credit,
          occurredAt: transactions.occurredAt,
        })
        .from(journalLines)
        .innerJoin(
          journalEntries,
          eq(journalEntries.id, journalLines.journalEntryId)
        )
        .innerJoin(
          transactions,
          eq(transactions.id, journalEntries.transactionId)
        )
        .innerJoin(fundAccounts, eq(fundAccounts.id, journalLines.fundAccountId))
        .where(
          and(
            eq(journalLines.fundId, fundId),
            eq(journalEntries.status, "POSTED"),
            ...(fromDate ? [gte(transactions.occurredAt, fromDate)] : []),
            ...(toDate ? [lte(transactions.occurredAt, toDate)] : [])
          )
        ),
      this.db
        .select({
          contributorUserId: contributions.contributorUserId,
          contributorName: userProfiles.displayName,
          amount: contributions.amount,
        })
        .from(contributions)
        .innerJoin(
          userProfiles,
          eq(userProfiles.userId, contributions.contributorUserId)
        )
        .where(and(...contribConditions)),
      this.db
        .select({
          id: expenses.id,
          categoryId: expenses.categoryId,
          categoryName: expenseCategories.name,
          categoryColor: expenseCategories.color,
          paidByUserId: expenses.paidByUserId,
          paidByName: userProfiles.displayName,
          fundingSource: expenses.fundingSource,
          amount: expenses.amount,
        })
        .from(expenses)
        .innerJoin(
          expenseCategories,
          eq(expenseCategories.id, expenses.categoryId)
        )
        .innerJoin(userProfiles, eq(userProfiles.userId, expenses.paidByUserId))
        .where(and(...expenseConditions)),
      this.db
        .select({
          id: expenses.id,
          description: expenses.description,
          amount: expenses.amount,
          currency: expenses.currency,
          status: expenses.status,
          actorName: userProfiles.displayName,
          createdAt: expenses.createdAt,
        })
        .from(expenses)
        .innerJoin(userProfiles, eq(userProfiles.userId, expenses.recordedByUserId))
        .where(
          and(
            eq(expenses.fundId, fundId),
            eq(expenses.organizationId, access.organizationId),
            inArray(expenses.status, ["SUBMITTED", "PENDING_APPROVAL"])
          )
        )
        .orderBy(desc(expenses.createdAt)),
      this.db
        .select({
          id: contributions.id,
          note: contributions.note,
          amount: contributions.amount,
          currency: contributions.currency,
          status: contributions.status,
          actorName: userProfiles.displayName,
          createdAt: contributions.createdAt,
        })
        .from(contributions)
        .innerJoin(
          userProfiles,
          eq(userProfiles.userId, contributions.contributorUserId)
        )
        .where(
          and(
            eq(contributions.fundId, fundId),
            eq(contributions.organizationId, access.organizationId),
            inArray(contributions.status, ["SUBMITTED", "UNDER_REVIEW"])
          )
        )
        .orderBy(desc(contributions.createdAt)),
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
        .select({
          closing: fundClosings,
          closedByName: userProfiles.displayName,
        })
        .from(fundClosings)
        .innerJoin(
          userProfiles,
          eq(userProfiles.userId, fundClosings.closedByUserId)
        )
        .where(
          and(
            eq(fundClosings.fundId, fundId),
            eq(fundClosings.organizationId, access.organizationId)
          )
        )
        .limit(1),
    ]);

    // 1. Period Ledger In/Out & Time-series strictly from POSTED Journal Lines
    let periodInMinor = BigInt(0);
    let periodOutMinor = BigInt(0);
    const periodMap = new Map<string, { inMinor: bigint; outMinor: bigint }>();

    for (const line of periodLineRows) {
      const debit = toMinorUnits(line.debit);
      const credit = toMinorUnits(line.credit);
      const dayKey = formatBangkokDateKey(line.occurredAt);
      const bucket = periodMap.get(dayKey) ?? {
        inMinor: BigInt(0),
        outMinor: BigInt(0),
      };

      if (line.accountCode === "3000") {
        // Equity 3000: credit = contribution in, debit = reversal of contribution
        const delta = credit - debit;
        periodInMinor += delta;
        bucket.inMinor += delta;
      } else if (line.accountCode === "5000") {
        // Expense 5000: debit = expense out, credit = reversal of expense
        const delta = debit - credit;
        periodOutMinor += delta;
        bucket.outMinor += delta;
      }
      periodMap.set(dayKey, bucket);
    }

    const byPeriod: PeriodSeriesPointDTO[] = Array.from(periodMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodKey, totals]) => ({
        periodKey,
        label: periodKey,
        inAmount: fromMinorUnits(totals.inMinor),
        outAmount: fromMinorUnits(totals.outMinor),
        netAmount: fromMinorUnits(totals.inMinor - totals.outMinor),
      }));

    // 2. Category Breakdown
    const catMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        color: string;
        minor: bigint;
        count: number;
      }
    >();
    let totalExpensesMinor = BigInt(0);

    for (const exp of postedExpenses) {
      const minor = toMinorUnits(exp.amount);
      totalExpensesMinor += minor;
      const existing = catMap.get(exp.categoryId) ?? {
        categoryId: exp.categoryId,
        categoryName: exp.categoryName,
        color: exp.categoryColor,
        minor: BigInt(0),
        count: 0,
      };
      existing.minor += minor;
      existing.count += 1;
      catMap.set(exp.categoryId, existing);
    }

    const byCategory: CategoryBreakdownDTO[] = Array.from(catMap.values())
      .sort((a, b) => (b.minor > a.minor ? 1 : b.minor < a.minor ? -1 : 0))
      .map((cat) => ({
        categoryId: cat.categoryId,
        categoryName: cat.categoryName,
        color: cat.color,
        totalAmount: fromMinorUnits(cat.minor),
        percentOfExpenses:
          totalExpensesMinor > BigInt(0)
            ? Number((cat.minor * BigInt(1000)) / totalExpensesMinor) / 10
            : 0,
        count: cat.count,
      }));

    // 3. Member Breakdown (Contributions + Fund Expenses + Out-of-Pocket + Shared Shares + Settlements)
    const expenseIds = postedExpenses.map((e) => e.id);
    const shareRows =
      expenseIds.length > 0
        ? await this.db
            .select({
              userId: expenseShares.userId,
              displayName: userProfiles.displayName,
              shareAmount: expenseShares.shareAmount,
            })
            .from(expenseShares)
            .innerJoin(userProfiles, eq(userProfiles.userId, expenseShares.userId))
            .where(inArray(expenseShares.expenseId, expenseIds))
        : [];

    const memberMap = new Map<
      string,
      {
        userId: string;
        displayName: string;
        contributed: bigint;
        fundExpense: bigint;
        outOfPocket: bigint;
        share: bigint;
        settlementPaid: string;
        settlementReceived: string;
        netSettlementBalance: string;
      }
    >();

    const ensureMember = (userId: string, displayName: string) => {
      const existing = memberMap.get(userId);
      if (existing) return existing;
      const created = {
        userId,
        displayName,
        contributed: BigInt(0),
        fundExpense: BigInt(0),
        outOfPocket: BigInt(0),
        share: BigInt(0),
        settlementPaid: "0.00",
        settlementReceived: "0.00",
        netSettlementBalance: "0.00",
      };
      memberMap.set(userId, created);
      return created;
    };

    for (const m of memberRows) {
      ensureMember(m.userId, m.displayName);
    }
    for (const c of confirmedContribs) {
      ensureMember(c.contributorUserId, c.contributorName).contributed +=
        toMinorUnits(c.amount);
    }
    for (const e of postedExpenses) {
      const m = ensureMember(e.paidByUserId, e.paidByName);
      if (e.fundingSource === "OUT_OF_POCKET") {
        m.outOfPocket += toMinorUnits(e.amount);
      } else {
        m.fundExpense += toMinorUnits(e.amount);
      }
    }
    for (const s of shareRows) {
      ensureMember(s.userId, s.displayName).share += toMinorUnits(s.shareAmount);
    }
    for (const sb of settlementBoard.memberBalances) {
      const m = ensureMember(sb.userId, sb.displayName);
      m.settlementPaid = sb.settlementPaid;
      m.settlementReceived = sb.settlementReceived;
      m.netSettlementBalance = sb.netBalance;
    }

    const byMember: MemberReportRowDTO[] = Array.from(memberMap.values())
      .sort((a, b) => a.displayName.localeCompare(b.displayName, "th"))
      .map((m) => ({
        userId: m.userId,
        displayName: m.displayName,
        contributedAmount: fromMinorUnits(m.contributed),
        fundExpenseAmount: fromMinorUnits(m.fundExpense),
        outOfPocketAmount: fromMinorUnits(m.outOfPocket),
        shareAmount: fromMinorUnits(m.share),
        settlementPaid: m.settlementPaid,
        settlementReceived: m.settlementReceived,
        netSettlementBalance: m.netSettlementBalance,
      }));

    // 4. Pending Items
    const pendingItems: PendingItemReportDTO[] = [
      ...pendingExpenseRows.map((e) => ({
        id: e.id,
        kind: "EXPENSE" as const,
        title: e.description,
        amount: e.amount,
        currency: e.currency,
        status: e.status,
        actorName: e.actorName,
        createdAt: e.createdAt.toISOString(),
      })),
      ...pendingContribRows.map((c) => ({
        id: c.id,
        kind: "CONTRIBUTION" as const,
        title: c.note || "รายการแจ้งโอนเงินเข้า",
        amount: c.amount,
        currency: c.currency,
        status: c.status,
        actorName: c.actorName,
        createdAt: c.createdAt.toISOString(),
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // 5. Total Unsettled Balance (sum of suggested transfers)
    const totalUnsettledMinor = settlementBoard.suggestedTransfers.reduce(
      (acc, tr) => acc + toMinorUnits(tr.amount),
      BigInt(0)
    );

    const closingRow = closingRows[0];

    return {
      generatedAt: new Date().toISOString(),
      range: {
        from: query.from ?? null,
        to: query.to ?? null,
      },
      fund: {
        id: fundRow.fund.id,
        organizationId: fundRow.fund.organizationId,
        organizationName: fundRow.organizationName,
        code: fundRow.fund.code,
        name: fundRow.fund.name,
        mode: fundRow.fund.mode,
        type: fundRow.fund.type,
        currency: fundRow.fund.currency,
        status: fundRow.fund.status,
      },
      summary: {
        confirmedBalance: ledgerSummary.confirmedBalance,
        totalConfirmedIn: ledgerSummary.totalConfirmedIn,
        totalConfirmedOut: ledgerSummary.totalConfirmedOut,
        periodIn: fromMinorUnits(periodInMinor),
        periodOut: fromMinorUnits(periodOutMinor),
        periodNet: fromMinorUnits(periodInMinor - periodOutMinor),
        postedTransactionCount: txRows.length,
        pendingContributionCount: ledgerSummary.pendingContributionCount,
        pendingExpenseCount: ledgerSummary.pendingExpenseCount,
      },
      byCategory,
      byMember,
      byPeriod,
      pendingItems,
      settlements: {
        memberBalances: settlementBoard.memberBalances,
        suggestedTransfers: settlementBoard.suggestedTransfers,
        records: settlementBoard.settlements,
        totalUnsettledAmount: fromMinorUnits(totalUnsettledMinor),
      },
      transactions: txRows.map((r) => ({
        id: r.tx.id,
        referenceNumber: r.tx.referenceNumber,
        type: r.tx.type,
        amount: r.tx.amount,
        currency: r.tx.currency,
        description: r.tx.description,
        occurredAt: r.tx.occurredAt.toISOString(),
        postedAt: r.tx.postedAt.toISOString(),
        postedByName: r.postedByName,
        reversalReason: r.tx.reversalReason,
      })),
      closing: closingRow
        ? {
            id: closingRow.closing.id,
            fundId: closingRow.closing.fundId,
            ledgerBalance: closingRow.closing.ledgerBalance,
            totalConfirmedIn: closingRow.closing.totalConfirmedIn,
            totalConfirmedOut: closingRow.closing.totalConfirmedOut,
            actualCashBalance: closingRow.closing.actualCashBalance,
            varianceAmount: closingRow.closing.varianceAmount,
            pendingApprovalsCount: closingRow.closing.pendingApprovalsCount,
            unsettledBalanceTotal: closingRow.closing.unsettledBalanceTotal,
            reconciliationNote: closingRow.closing.reconciliationNote,
            closedByUserId: closingRow.closing.closedByUserId,
            closedByName: closingRow.closedByName,
            closedAt: closingRow.closing.closedAt.toISOString(),
            snapshot: closingRow.closing.reportSnapshotJson,
          }
        : null,
    };
  }
}

export function createReportsService(): ReportsService {
  return new ReportsService();
}
