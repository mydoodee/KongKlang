import {
  boolean,
  date,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  approvalModeEnum,
  fundAccountTypeEnum,
  fundModeEnum,
  fundStatusEnum,
  fundTypeEnum,
  membershipStatusEnum,
} from "./enums";
import { departments, organizations } from "./organizations";
import { roles } from "./rbac";
import { users } from "./users";

export const funds = pgTable(
  "funds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    code: varchar("code", { length: 40 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    type: fundTypeEnum("type").default("GENERAL").notNull(),
    mode: fundModeEnum("mode").default("SHARED_FUND").notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    // Reference metadata only — confirmed balance is ALWAYS derived from the Financial Ledger (Phase 2).
    initialAmount: numeric("initial_amount", { precision: 18, scale: 2 })
      .default("0.00")
      .notNull(),
    targetAmount: numeric("target_amount", { precision: 18, scale: 2 }),
    startDate: date("start_date"),
    endDate: date("end_date"),
    receivingBankName: varchar("receiving_bank_name", { length: 100 }),
    receivingAccountNo: varchar("receiving_account_no", { length: 64 }),
    receivingAccountName: varchar("receiving_account_name", { length: 160 }),
    defaultContributionAmount: numeric("default_contribution_amount", {
      precision: 18,
      scale: 2,
    }),
    status: fundStatusEnum("status").default("ACTIVE").notNull(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("funds_org_code_unique_idx").on(
      table.organizationId,
      table.code
    ),
    index("funds_org_idx").on(table.organizationId),
    index("funds_status_idx").on(table.status),
    index("funds_owner_idx").on(table.ownerUserId),
  ]
);

export const fundMembers = pgTable(
  "fund_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    status: membershipStatusEnum("status").default("ACTIVE").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("fund_members_fund_user_unique_idx").on(
      table.fundId,
      table.userId
    ),
    index("fund_members_org_idx").on(table.organizationId),
    index("fund_members_user_idx").on(table.userId),
  ]
);

export const fundPolicies = pgTable(
  "fund_policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    approvalMode: approvalModeEnum("approval_mode")
      .default("THRESHOLD")
      .notNull(),
    requireSeparationOfDuties: boolean("require_separation_of_duties")
      .default(true)
      .notNull(),
    managerApprovalLimit: numeric("manager_approval_limit", {
      precision: 18,
      scale: 2,
    })
      .default("1000.00")
      .notNull(),
    singleApproverLimit: numeric("single_approver_limit", {
      precision: 18,
      scale: 2,
    })
      .default("5000.00")
      .notNull(),
    lowBalanceAlertAmount: numeric("low_balance_alert_amount", {
      precision: 18,
      scale: 2,
    }),
    requireReceiptOverAmount: numeric("require_receipt_over_amount", {
      precision: 18,
      scale: 2,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("fund_policies_fund_id_unique_idx").on(table.fundId),
    index("fund_policies_org_idx").on(table.organizationId),
  ]
);

export const fundAccounts = pgTable(
  "fund_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id")
      .notNull()
      .references(() => funds.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 32 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    accountType: fundAccountTypeEnum("account_type").notNull(),
    currency: varchar("currency", { length: 3 }).default("THB").notNull(),
    isSystem: boolean("is_system").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("fund_accounts_fund_code_unique_idx").on(
      table.fundId,
      table.code
    ),
    index("fund_accounts_org_idx").on(table.organizationId),
  ]
);

export type FundRow = typeof funds.$inferSelect;
export type FundMemberRow = typeof fundMembers.$inferSelect;
export type FundPolicyRow = typeof fundPolicies.$inferSelect;
export type FundAccountRow = typeof fundAccounts.$inferSelect;
