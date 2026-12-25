import {
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { invitationStatusEnum } from "./enums";
import { funds } from "./funds";
import { organizations } from "./organizations";
import { roles } from "./rbac";
import { users } from "./users";

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fundId: uuid("fund_id").references(() => funds.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }),
    inviteCode: varchar("invite_code", { length: 24 }).notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    invitedByUserId: uuid("invited_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: invitationStatusEnum("status").default("PENDING").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedByUserId: uuid("accepted_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("invitations_invite_code_unique_idx").on(table.inviteCode),
    uniqueIndex("invitations_token_hash_unique_idx").on(table.tokenHash),
    index("invitations_org_idx").on(table.organizationId),
    index("invitations_status_idx").on(table.status),
  ]
);

export type InvitationRow = typeof invitations.$inferSelect;
