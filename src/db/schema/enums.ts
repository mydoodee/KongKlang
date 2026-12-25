import { pgEnum } from "drizzle-orm/pg-core";

export const userStatusEnum = pgEnum("user_status", [
  "ACTIVE",
  "SUSPENDED",
  "DELETED",
]);

export const authTokenTypeEnum = pgEnum("auth_token_type", [
  "EMAIL_VERIFY",
  "PASSWORD_RESET",
]);

export const organizationTypeEnum = pgEnum("organization_type", [
  "PERSONAL_GROUP",
  "ACTIVITY_GROUP",
  "ORGANIZATION",
]);

export const organizationStatusEnum = pgEnum("organization_status", [
  "ACTIVE",
  "ARCHIVED",
]);

export const departmentStatusEnum = pgEnum("department_status", [
  "ACTIVE",
  "ARCHIVED",
]);

export const roleScopeEnum = pgEnum("role_scope", [
  "PLATFORM",
  "ORGANIZATION",
  "FUND",
  "SHARED",
]);

export const membershipStatusEnum = pgEnum("membership_status", [
  "ACTIVE",
  "REMOVED",
]);

export const invitationStatusEnum = pgEnum("invitation_status", [
  "PENDING",
  "ACCEPTED",
  "REVOKED",
  "EXPIRED",
]);

export const fundTypeEnum = pgEnum("fund_type", [
  "TRIP",
  "FAMILY",
  "ACTIVITY",
  "DEPARTMENT",
  "PROJECT",
  "GENERAL",
]);

export const fundModeEnum = pgEnum("fund_mode", [
  "SHARED_FUND",
  "SHARED_EXPENSE",
  "HYBRID",
]);

export const fundStatusEnum = pgEnum("fund_status", [
  "DRAFT",
  "ACTIVE",
  "FROZEN",
  "CLOSED",
  "ARCHIVED",
]);

export const approvalModeEnum = pgEnum("approval_mode", [
  "NONE",
  "THRESHOLD",
  "ALL",
]);

export const fundAccountTypeEnum = pgEnum("fund_account_type", [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
]);

// Phase 2 — Financial Core enums
export const paymentMethodEnum = pgEnum("payment_method", [
  "CASH",
  "BANK_TRANSFER",
  "CARD",
  "OTHER",
]);

export const contributionTypeEnum = pgEnum("contribution_type", [
  "MEMBER_CONTRIBUTION",
  "INITIAL_FUND",
  "REFUND",
  "OTHER",
]);

export const contributionStatusEnum = pgEnum("contribution_status", [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
]);

export const expenseStatusEnum = pgEnum("expense_status", [
  "DRAFT",
  "SUBMITTED",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "POSTED",
  "VOIDED",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "CONTRIBUTION",
  "EXPENSE",
  "REVERSAL",
]);

export const journalStatusEnum = pgEnum("journal_status", ["POSTED"]);

export const attachmentEntityTypeEnum = pgEnum("attachment_entity_type", [
  "CONTRIBUTION",
  "EXPENSE",
  "TRANSACTION",
  "SETTLEMENT",
]);

export const storageProviderEnum = pgEnum("storage_provider", [
  "VERCEL_BLOB",
  "POSTGRES_PRIVATE",
]);

// Phase 3 — Shared Expense, Approval & Notifications enums
export const expenseFundingSourceEnum = pgEnum("expense_funding_source", [
  "FUND_MONEY",
  "OUT_OF_POCKET",
]);

export const expenseSplitMethodEnum = pgEnum("expense_split_method", [
  "NONE",
  "EQUAL",
  "PERCENTAGE",
  "CUSTOM",
]);

export const approvalDecisionEnum = pgEnum("approval_decision", [
  "APPROVED",
  "REJECTED",
]);

export const settlementStatusEnum = pgEnum("settlement_status", [
  "PENDING",
  "CONFIRMED",
  "REJECTED",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "CONTRIBUTION_SUBMITTED",
  "CONTRIBUTION_CONFIRMED",
  "CONTRIBUTION_REJECTED",
  "EXPENSE_POSTED",
  "APPROVAL_REQUESTED",
  "APPROVAL_APPROVED",
  "APPROVAL_REJECTED",
  "SETTLEMENT_SUBMITTED",
  "SETTLEMENT_CONFIRMED",
  "SETTLEMENT_REJECTED",
  "LOW_BALANCE_ALERT",
  "INVITATION_ACCEPTED",
  "FUND_CLOSED",
]);
