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
