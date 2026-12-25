import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  approvalDecisionEnum,
  expenseSplitMethodEnum,
  notificationTypeEnum,
  paymentMethodEnum,
  settlementStatusEnum,
} from "./enums";
import { expenses } from "./financial";
import { funds } from "./funds";
import { organizations } from "./organizations";
import { users } from "./users";

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    stepNumber: integer("step_number").default(1).notNull(),
    approverUserId: uuid("approver_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    decision: approvalDecisionEnum("decision").notNull(),
    comment: text("comment"),
    decidedAt: timestamp("decided_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("approvals_expense_approver_unique_idx").on(
      table.expenseId,
      table.approverUserId
    ),
    index("approvals_fund_idx").on(table.fundId),
    index("approvals_expense_idx").on(table.expenseId),
  ]
);

export const expenseShares = pgTable(
  "expense_shares",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    splitMethod: expenseSplitMethodEnum("split_method").notNull(),
    weightOrPercent: numeric("weight_or_percent", { precision: 10, scale: 4 }),
    shareAmount: numeric("share_amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("expense_shares_expense_user_unique_idx").on(
      table.expenseId,
      table.userId
    ),
    index("expense_shares_fund_idx").on(table.fundId),
    index("expense_shares_user_idx").on(table.userId),
    check("expense_shares_amount_positive_chk", sql`${table.shareAmount} > 0`),
  ]
);

export const settlements = pgTable(
  "settlements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    fromUserId: uuid("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    toUserId: uuid("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    paymentMethod: paymentMethodEnum("payment_method")
      .default("BANK_TRANSFER")
      .notNull(),
    note: text("note"),
    status: settlementStatusEnum("status").default("PENDING").notNull(),
    confirmedByUserId: uuid("confirmed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("settlements_org_fund_idx").on(table.organizationId, table.fundId),
    index("settlements_status_idx").on(table.fundId, table.status),
    check(
      "settlements_valid_transfer_chk",
      sql`${table.amount} > 0 AND ${table.fromUserId} <> ${table.toUserId}`
    ),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    fundId: uuid("fund_id").references(() => funds.id, { onDelete: "cascade" }),
    recipientUserId: uuid("recipient_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    body: text("body").notNull(),
    linkUrl: varchar("link_url", { length: 255 }),
    isRead: boolean("is_read").default(false).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("notifications_recipient_idx").on(
      table.recipientUserId,
      table.isRead,
      table.createdAt
    ),
    index("notifications_fund_idx").on(table.fundId),
  ]
);

export type ApprovalRow = typeof approvals.$inferSelect;
export type ExpenseShareRow = typeof expenseShares.$inferSelect;
export type SettlementRow = typeof settlements.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
