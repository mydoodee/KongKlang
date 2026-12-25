import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  departmentStatusEnum,
  membershipStatusEnum,
  organizationStatusEnum,
  organizationTypeEnum,
} from "./enums";
import { roles } from "./rbac";
import { users } from "./users";

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 120 }).notNull(),
    type: organizationTypeEnum("type").default("PERSONAL_GROUP").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    status: organizationStatusEnum("status").default("ACTIVE").notNull(),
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
    uniqueIndex("organizations_slug_unique_idx").on(table.slug),
    index("organizations_status_idx").on(table.status),
    index("organizations_created_by_idx").on(table.createdBy),
  ]
);

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 140 }).notNull(),
    code: varchar("code", { length: 40 }).notNull(),
    description: text("description"),
    status: departmentStatusEnum("status").default("ACTIVE").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("departments_org_code_unique_idx").on(
      table.organizationId,
      table.code
    ),
    index("departments_org_idx").on(table.organizationId),
  ]
);

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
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
    uniqueIndex("org_members_org_user_unique_idx").on(
      table.organizationId,
      table.userId
    ),
    index("org_members_user_idx").on(table.userId),
    index("org_members_org_idx").on(table.organizationId),
  ]
);

export type OrganizationRow = typeof organizations.$inferSelect;
export type DepartmentRow = typeof departments.$inferSelect;
export type OrganizationMemberRow = typeof organizationMembers.$inferSelect;
