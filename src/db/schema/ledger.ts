import { sql } from "drizzle-orm";
import {
  check,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { journalStatusEnum, transactionTypeEnum } from "./enums";
import { fundAccounts, funds } from "./funds";
import { organizations } from "./organizations";
import { users } from "./users";

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    referenceNumber: varchar("reference_number", { length: 64 }).notNull(),
    type: transactionTypeEnum("type").notNull(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    description: text("description").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    reversesTransactionId: uuid("reverses_transaction_id").references(
      (): AnyPgColumn => transactions.id,
      { onDelete: "restrict" }
    ),
    reversalReason: text("reversal_reason"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    postedBy: uuid("posted_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    postedAt: timestamp("posted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("transactions_ref_unique_idx").on(table.referenceNumber),
    index("transactions_org_fund_idx").on(table.organizationId, table.fundId),
    index("transactions_occurred_at_idx").on(table.occurredAt),
    check("transactions_amount_positive_chk", sql`${table.amount} > 0`),
  ]
);

// Immutable Double-entry Journal Header (NEVER edited or soft-deleted once POSTED)
export const journalEntries = pgTable(
  "journal_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "restrict" }),
    entryNumber: varchar("entry_number", { length: 64 }).notNull(),
    status: journalStatusEnum("status").default("POSTED").notNull(),
    description: text("description").notNull(),
    reversesEntryId: uuid("reverses_entry_id").references(
      (): AnyPgColumn => journalEntries.id,
      { onDelete: "restrict" }
    ),
    reversalReason: text("reversal_reason"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    postedBy: uuid("posted_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    postedAt: timestamp("posted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("journal_entries_number_unique_idx").on(table.entryNumber),
    index("journal_entries_org_fund_idx").on(
      table.organizationId,
      table.fundId
    ),
    index("journal_entries_tx_idx").on(table.transactionId),
  ]
);

// Immutable Double-entry Journal Lines
export const journalLines = pgTable(
  "journal_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    journalEntryId: uuid("journal_entry_id")
      .notNull()
      .references(() => journalEntries.id, { onDelete: "restrict" }),
    fundAccountId: uuid("fund_account_id")
      .notNull()
      .references(() => fundAccounts.id, { onDelete: "restrict" }),
    debit: numeric("debit", { precision: 18, scale: 2 })
      .default("0.00")
      .notNull(),
    credit: numeric("credit", { precision: 18, scale: 2 })
      .default("0.00")
      .notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    memo: text("memo"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("journal_lines_entry_idx").on(table.journalEntryId),
    index("journal_lines_fund_account_idx").on(
      table.fundId,
      table.fundAccountId
    ),
    check(
      "journal_lines_single_side_positive_chk",
      sql`${table.debit} >= 0 AND ${table.credit} >= 0 AND ((${table.debit} > 0 AND ${table.credit} = 0) OR (${table.credit} > 0 AND ${table.debit} = 0))`
    ),
  ]
);

export type TransactionRow = typeof transactions.$inferSelect;
export type JournalEntryRow = typeof journalEntries.$inferSelect;
export type JournalLineRow = typeof journalLines.$inferSelect;
