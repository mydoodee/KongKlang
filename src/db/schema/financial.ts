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
  attachmentEntityTypeEnum,
  contributionStatusEnum,
  contributionTypeEnum,
  expenseFundingSourceEnum,
  expenseSplitMethodEnum,
  expenseStatusEnum,
  paymentMethodEnum,
  storageProviderEnum,
} from "./enums";
import { funds } from "./funds";
import { transactions } from "./ledger";
import { organizations } from "./organizations";
import { users } from "./users";

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    color: varchar("color", { length: 16 }).default("#D96C91").notNull(),
    isSystem: boolean("is_system").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("expense_categories_fund_code_unique_idx").on(
      table.fundId,
      table.code
    ),
    index("expense_categories_org_fund_idx").on(
      table.organizationId,
      table.fundId
    ),
  ]
);

export const contributions = pgTable(
  "contributions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    contributorUserId: uuid("contributor_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    recordedByUserId: uuid("recorded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    type: contributionTypeEnum("type").default("MEMBER_CONTRIBUTION").notNull(),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    paymentMethod: paymentMethodEnum("payment_method")
      .default("BANK_TRANSFER")
      .notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    note: text("note"),
    status: contributionStatusEnum("status").default("SUBMITTED").notNull(),
    rejectionReason: text("rejection_reason"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("contributions_org_fund_idx").on(table.organizationId, table.fundId),
    index("contributions_status_idx").on(table.fundId, table.status),
    check("contributions_amount_positive_chk", sql`${table.amount} > 0`),
  ]
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => expenseCategories.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    incurredAt: timestamp("incurred_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    description: text("description").notNull(),
    vendorName: varchar("vendor_name", { length: 160 }),
    paidByUserId: uuid("paid_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    paymentMethod: paymentMethodEnum("payment_method")
      .default("BANK_TRANSFER")
      .notNull(),
    recordedByUserId: uuid("recorded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    fundingSource: expenseFundingSourceEnum("funding_source")
      .default("FUND_MONEY")
      .notNull(),
    requiredApprovals: integer("required_approvals").default(0).notNull(),
    splitMethod: expenseSplitMethodEnum("split_method")
      .default("NONE")
      .notNull(),
    status: expenseStatusEnum("status").default("POSTED").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: text("void_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("expenses_org_fund_idx").on(table.organizationId, table.fundId),
    index("expenses_status_idx").on(table.fundId, table.status),
    check("expenses_amount_positive_chk", sql`${table.amount} > 0`),
  ]
);

export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    entityType: attachmentEntityTypeEnum("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 80 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    storageProvider: storageProviderEnum("storage_provider").notNull(),
    storageKey: text("storage_key").notNull(),
    // Used only when storageProvider === "POSTGRES_PRIVATE" (e.g., local dev without BLOB_READ_WRITE_TOKEN)
    fileDataBase64: text("file_data_base64"),
    uploadedByUserId: uuid("uploaded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("attachments_entity_idx").on(
      table.fundId,
      table.entityType,
      table.entityId
    ),
    index("attachments_org_idx").on(table.organizationId),
  ]
);

export type ExpenseCategoryRow = typeof expenseCategories.$inferSelect;
export type ContributionRow = typeof contributions.$inferSelect;
export type ExpenseRow = typeof expenses.$inferSelect;
export type AttachmentRow = typeof attachments.$inferSelect;
