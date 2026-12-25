import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { funds } from "./funds";
import { organizations } from "./organizations";
import { users } from "./users";

export interface FundClosingReportSnapshot {
  fundCode: string;
  fundName: string;
  organizationName: string;
  currency: string;
  ledgerBalance: string;
  totalConfirmedIn: string;
  totalConfirmedOut: string;
  actualCashBalance: string;
  varianceAmount: string;
  unsettledBalanceTotal: string;
  categoryBreakdown: Array<{
    categoryName: string;
    amount: string;
    count: number;
  }>;
  memberSummary: Array<{
    displayName: string;
    contributedAmount: string;
    fundExpenseAmount: string;
    outOfPocketAmount: string;
    shareAmount: string;
    netSettlementBalance: string;
  }>;
}

export const fundClosings = pgTable(
  "fund_closings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    ledgerBalance: numeric("ledger_balance", {
      precision: 18,
      scale: 2,
    }).notNull(),
    totalConfirmedIn: numeric("total_confirmed_in", {
      precision: 18,
      scale: 2,
    }).notNull(),
    totalConfirmedOut: numeric("total_confirmed_out", {
      precision: 18,
      scale: 2,
    }).notNull(),
    actualCashBalance: numeric("actual_cash_balance", {
      precision: 18,
      scale: 2,
    }).notNull(),
    varianceAmount: numeric("variance_amount", {
      precision: 18,
      scale: 2,
    }).notNull(),
    pendingApprovalsCount: integer("pending_approvals_count")
      .default(0)
      .notNull(),
    unsettledBalanceTotal: numeric("unsettled_balance_total", {
      precision: 18,
      scale: 2,
    })
      .default("0.00")
      .notNull(),
    reconciliationNote: text("reconciliation_note"),
    reportSnapshotJson: jsonb("report_snapshot_json")
      .$type<FundClosingReportSnapshot>()
      .notNull(),
    closedByUserId: uuid("closed_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    closedAt: timestamp("closed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("fund_closings_fund_unique_idx").on(table.fundId),
    index("fund_closings_org_idx").on(table.organizationId),
    index("fund_closings_closed_at_idx").on(table.closedAt),
  ]
);

export type FundClosingRow = typeof fundClosings.$inferSelect;
export type NewFundClosingRow = typeof fundClosings.$inferInsert;
