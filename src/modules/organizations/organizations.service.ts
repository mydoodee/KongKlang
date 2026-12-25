import crypto from "node:crypto";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  approvals,
  attachments,
  contributions,
  departments,
  expenseCategories,
  expenseShares,
  expenses,
  fundAccounts,
  fundClosings,
  fundMembers,
  fundPolicies,
  funds,
  invitations,
  journalEntries,
  journalLines,
  notifications,
  organizationMembers,
  organizations,
  roles,
  settlements,
  transactions,
} from "@/db/schema";
import { ensureSystemRbacSeeded } from "@/db/seed-rbac";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { toMinorUnits } from "@/lib/money";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import { ensureDefaultExpenseCategories } from "@/modules/expenses/expenses.service";
import { postTransactionWithJournalInTx } from "@/modules/ledger/ledger.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  getRoleThaiLabel,
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";
import type {
  CreateDepartmentInput,
  CreateGroupWithFundInput,
  CreateOrganizationInput,
  UpdateDepartmentInput,
  UpdateOrganizationInput,
} from "@/modules/organizations/organizations.validation";

export interface OrganizationSummaryDTO {
  id: string;
  name: string;
  slug: string;
  type: "PERSONAL_GROUP" | "ACTIVITY_GROUP" | "ORGANIZATION";
  description: string | null;
  imageUrl: string | null;
  status: "ACTIVE" | "ARCHIVED";
  myRoleCode: RoleCode;
  myRoleLabel: string;
  memberCount: number;
  fundCount: number;
  createdAt: string;
}

export interface DepartmentDTO {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
}

export interface OrganizationDetailDTO extends OrganizationSummaryDTO {
  departments: DepartmentDTO[];
  permissions: {
    canUpdateOrg: boolean;
    canArchiveOrg: boolean;
    canManageDepartments: boolean;
    canInviteMembers: boolean;
    canManageMembers: boolean;
    canCreateFund: boolean;
  };
}

function buildSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString("hex");
  return base ? `${base}-${suffix}` : `grp-${suffix}`;
}

export class OrganizationsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService()
  ) {}

  async listUserOrganizations(userId: string): Promise<OrganizationSummaryDTO[]> {
    const rows = await this.db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        type: organizations.type,
        description: organizations.description,
        imageUrl: organizations.imageUrl,
        status: organizations.status,
        createdAt: organizations.createdAt,
        roleCode: roles.code,
      })
      .from(organizationMembers)
      .innerJoin(
        organizations,
        eq(organizations.id, organizationMembers.organizationId)
      )
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .where(
        and(
          eq(organizationMembers.userId, userId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .orderBy(desc(organizations.createdAt));

    if (rows.length === 0) {
      return [];
    }

    const orgIds = rows.map((r) => r.id);
    const [memberCounts, fundCounts] = await Promise.all([
      this.db
        .select({
          organizationId: organizationMembers.organizationId,
          total: count(),
        })
        .from(organizationMembers)
        .where(
          and(
            inArray(organizationMembers.organizationId, orgIds),
            eq(organizationMembers.status, "ACTIVE")
          )
        )
        .groupBy(organizationMembers.organizationId),
      this.db
        .select({
          organizationId: funds.organizationId,
          total: count(),
        })
        .from(funds)
        .where(inArray(funds.organizationId, orgIds))
        .groupBy(funds.organizationId),
    ]);

    const memberCountByOrg = new Map(
      memberCounts.map((r) => [r.organizationId, Number(r.total)])
    );
    const fundCountByOrg = new Map(
      fundCounts.map((r) => [r.organizationId, Number(r.total)])
    );

    return rows.map((row) => {
      const roleCode = row.roleCode as RoleCode;
      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        type: row.type,
        description: row.description,
        imageUrl: row.imageUrl,
        status: row.status,
        myRoleCode: roleCode,
        myRoleLabel: getRoleThaiLabel(roleCode),
        memberCount: memberCountByOrg.get(row.id) ?? 0,
        fundCount: fundCountByOrg.get(row.id) ?? 0,
        createdAt: row.createdAt.toISOString(),
      };
    });
  }

  async getOrganizationDetail(
    actorUserId: string,
    organizationId: string
  ): Promise<OrganizationDetailDTO> {
    const access = await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.ORG_VIEW
    );

    const orgRows = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const org = orgRows[0];
    if (!org) {
      throw new NotFoundError("ไม่พบกลุ่มหรือองค์กรที่ต้องการ");
    }

    const [deptRows, memberCountRows, fundCountRows] = await Promise.all([
      this.db
        .select()
        .from(departments)
        .where(eq(departments.organizationId, organizationId))
        .orderBy(departments.name),
      this.db
        .select({ total: count() })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.status, "ACTIVE")
          )
        ),
      this.db
        .select({ total: count() })
        .from(funds)
        .where(eq(funds.organizationId, organizationId)),
    ]);

    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      type: org.type,
      description: org.description,
      imageUrl: org.imageUrl,
      status: org.status,
      myRoleCode: access.roleCode,
      myRoleLabel: getRoleThaiLabel(access.roleCode),
      memberCount: Number(memberCountRows[0]?.total ?? 0),
      fundCount: Number(fundCountRows[0]?.total ?? 0),
      createdAt: org.createdAt.toISOString(),
      departments: deptRows.map((d) => ({
        id: d.id,
        organizationId: d.organizationId,
        name: d.name,
        code: d.code,
        description: d.description,
        status: d.status,
        createdAt: d.createdAt.toISOString(),
      })),
      permissions: {
        canUpdateOrg: roleHasPermission(access.roleCode, PERMISSIONS.ORG_UPDATE),
        canArchiveOrg: roleHasPermission(access.roleCode, PERMISSIONS.ORG_ARCHIVE),
        canManageDepartments: roleHasPermission(
          access.roleCode,
          PERMISSIONS.DEPARTMENT_MANAGE
        ),
        canInviteMembers: roleHasPermission(
          access.roleCode,
          PERMISSIONS.MEMBER_INVITE
        ),
        canManageMembers: roleHasPermission(
          access.roleCode,
          PERMISSIONS.MEMBER_MANAGE
        ),
        canCreateFund: roleHasPermission(access.roleCode, PERMISSIONS.FUND_CREATE),
      },
    };
  }

  async createOrganization(
    actorUserId: string,
    input: CreateOrganizationInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<OrganizationSummaryDTO> {
    await ensureSystemRbacSeeded(this.db);

    const ownerRoleRows = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.code, ROLE_CODES.ORG_OWNER))
      .limit(1);
    const ownerRole = ownerRoleRows[0];
    if (!ownerRole) {
      throw new Error("System role ORG_OWNER is missing");
    }

    const slug = buildSlug(input.name);
    const created = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(organizations)
        .values({
          name: input.name,
          slug,
          type: input.type,
          description: input.description ?? null,
          imageUrl: input.imageUrl ?? null,
          status: "ACTIVE",
          createdBy: actorUserId,
        })
        .returning();

      const org = inserted[0];
      if (!org) {
        throw new Error("Failed to create organization");
      }

      await tx.insert(organizationMembers).values({
        organizationId: org.id,
        userId: actorUserId,
        roleId: ownerRole.id,
        status: "ACTIVE",
      });

      return org;
    });

    await this.audit.record({
      actorUserId,
      organizationId: created.id,
      action: "ORGANIZATION_CREATED",
      entityType: "organization",
      entityId: created.id,
      newValues: {
        name: created.name,
        type: created.type,
        status: created.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      type: created.type,
      description: created.description,
      imageUrl: created.imageUrl,
      status: created.status,
      myRoleCode: ROLE_CODES.ORG_OWNER,
      myRoleLabel: getRoleThaiLabel(ROLE_CODES.ORG_OWNER),
      memberCount: 1,
      fundCount: 0,
      createdAt: created.createdAt.toISOString(),
    };
  }

  /**
   * Simplified single-step group creation:
   * Atomically creates the Group (ACTIVITY_GROUP), its HYBRID fund (approvalMode=NONE),
   * Chart of Accounts, Expense Categories, and optional Initial Fund Ledger entry.
   */
  async createGroupWithFund(
    actorUserId: string,
    input: CreateGroupWithFundInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{ organizationId: string; fundId: string }> {
    await ensureSystemRbacSeeded(this.db);

    const roleRows = await this.db
      .select({ id: roles.id, code: roles.code })
      .from(roles)
      .where(eq(roles.isSystem, true));
    const orgOwnerRole = roleRows.find((r) => r.code === ROLE_CODES.ORG_OWNER);
    const fundOwnerRole = roleRows.find((r) => r.code === ROLE_CODES.FUND_OWNER);
    if (!orgOwnerRole || !fundOwnerRole) {
      throw new Error("System owner roles are missing");
    }

    const slug = buildSlug(input.name);
    const fundCode = `GRP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const initialMinor = toMinorUnits(input.initialAmount);

    const created = await this.db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({
          name: input.name,
          slug,
          type: "ACTIVITY_GROUP",
          description: input.description ?? null,
          status: "ACTIVE",
          createdBy: actorUserId,
        })
        .returning();

      if (!org) {
        throw new Error("Failed to create group");
      }

      await tx.insert(organizationMembers).values({
        organizationId: org.id,
        userId: actorUserId,
        roleId: orgOwnerRole.id,
        status: "ACTIVE",
      });

      const [fund] = await tx
        .insert(funds)
        .values({
          organizationId: org.id,
          code: fundCode,
          name: input.name,
          description: input.description ?? null,
          type: "TRIP",
          mode: "HYBRID",
          currency: "THB",
          initialAmount: input.initialAmount,
          targetAmount: input.targetAmount ?? null,
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          receivingBankName: input.receivingBankName ?? null,
          receivingAccountNo: input.receivingAccountNo ?? null,
          receivingAccountName: input.receivingAccountName ?? null,
          defaultContributionAmount: input.defaultContributionAmount ?? null,
          status: "ACTIVE",
          ownerUserId: actorUserId,
          createdBy: actorUserId,
        })
        .returning();

      if (!fund) {
        throw new Error("Failed to create default fund for group");
      }

      await tx.insert(fundPolicies).values({
        organizationId: org.id,
        fundId: fund.id,
        approvalMode: "NONE",
        requireSeparationOfDuties: false,
        managerApprovalLimit: "0.00",
        singleApproverLimit: "0.00",
        lowBalanceAlertAmount: null,
        requireReceiptOverAmount: null,
      });

      await tx.insert(fundAccounts).values([
        {
          organizationId: org.id,
          fundId: fund.id,
          code: "1000",
          name: "เงินสดและบัญชีเงินกองกลาง",
          accountType: "ASSET",
          currency: "THB",
        },
        {
          organizationId: org.id,
          fundId: fund.id,
          code: "2000",
          name: "ยอดสำรองจ่าย/ค้างชำระสมาชิก",
          accountType: "LIABILITY",
          currency: "THB",
        },
        {
          organizationId: org.id,
          fundId: fund.id,
          code: "3000",
          name: "เงินสมทบกองกลาง",
          accountType: "EQUITY",
          currency: "THB",
        },
        {
          organizationId: org.id,
          fundId: fund.id,
          code: "5000",
          name: "ค่าใช้จ่ายกองกลาง",
          accountType: "EXPENSE",
          currency: "THB",
        },
      ]);

      await ensureDefaultExpenseCategories(tx, org.id, fund.id);

      await tx.insert(fundMembers).values({
        organizationId: org.id,
        fundId: fund.id,
        userId: actorUserId,
        roleId: fundOwnerRole.id,
        status: "ACTIVE",
      });

      if (initialMinor > BigInt(0)) {
        const now = new Date();
        const posted = await postTransactionWithJournalInTx(tx, {
          organizationId: org.id,
          fundId: fund.id,
          type: "CONTRIBUTION",
          amount: input.initialAmount,
          currency: "THB",
          description: "เงินตั้งต้นกองกลาง",
          occurredAt: now,
          actorUserId,
          lines: [
            {
              accountCode: "1000",
              debit: input.initialAmount,
              credit: "0.00",
              currency: "THB",
              memo: "เงินตั้งต้นกองกลาง",
            },
            {
              accountCode: "3000",
              debit: "0.00",
              credit: input.initialAmount,
              currency: "THB",
              memo: "เงินตั้งต้นกองกลาง",
            },
          ],
        });

        await tx.insert(contributions).values({
          organizationId: org.id,
          fundId: fund.id,
          transactionId: posted.transactionId,
          contributorUserId: actorUserId,
          recordedByUserId: actorUserId,
          reviewedByUserId: actorUserId,
          type: "INITIAL_FUND",
          amount: input.initialAmount,
          currency: "THB",
          paymentMethod: "CASH",
          receivedAt: now,
          note: "เงินตั้งต้นกองกลาง",
          status: "CONFIRMED",
          confirmedAt: now,
        });
      }

      return { organizationId: org.id, fundId: fund.id };
    });

    await this.audit.record({
      actorUserId,
      organizationId: created.organizationId,
      fundId: created.fundId,
      action: "GROUP_WITH_FUND_CREATED",
      entityType: "fund",
      entityId: created.fundId,
      newValues: {
        name: input.name,
        initialAmount: input.initialAmount,
        targetAmount: input.targetAmount,
        startDate: input.startDate,
        endDate: input.endDate,
        mode: "HYBRID",
        approvalMode: "NONE",
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async updateOrganization(
    actorUserId: string,
    organizationId: string,
    input: UpdateOrganizationInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<OrganizationDetailDTO> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.ORG_UPDATE
    );

    if (input.status === "ARCHIVED") {
      await this.permissions.assertOrgPermission(
        actorUserId,
        organizationId,
        PERMISSIONS.ORG_ARCHIVE
      );
    }

    const existingRows = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const before = existingRows[0];
    if (!before) {
      throw new NotFoundError("ไม่พบกลุ่มหรือองค์กรที่ต้องการ");
    }

    await this.db
      .update(organizations)
      .set({
        name: input.name ?? before.name,
        type: input.type ?? before.type,
        description:
          input.description !== undefined
            ? input.description
            : before.description,
        imageUrl:
          input.imageUrl !== undefined ? input.imageUrl : before.imageUrl,
        status: input.status ?? before.status,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, organizationId));

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "ORGANIZATION_UPDATED",
      entityType: "organization",
      entityId: organizationId,
      oldValues: {
        name: before.name,
        type: before.type,
        status: before.status,
      },
      newValues: {
        name: input.name ?? before.name,
        type: input.type ?? before.type,
        status: input.status ?? before.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getOrganizationDetail(actorUserId, organizationId);
  }

  /**
   * Permanently deletes a group/organization and all its child financial records
   * in topological FK order inside a single atomic DB transaction.
   * Strictly restricted to ORG_OWNER (group creator/owner).
   */
  async deleteOrganization(
    actorUserId: string,
    organizationId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{ deletedOrganizationId: string; name: string }> {
    const access = await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.ORG_ARCHIVE
    );

    if (access.roleCode !== ROLE_CODES.ORG_OWNER) {
      throw new ForbiddenError("เฉพาะผู้สร้าง/เจ้าของกลุ่มเท่านั้นที่สามารถลบกลุ่มได้");
    }

    const existingRows = await this.db
      .select({ id: organizations.id, name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) {
      throw new NotFoundError("ไม่พบกลุ่มที่ต้องการลบ");
    }

    await this.db.transaction(async (tx) => {
      // 1. Delete leaf financial & workflow rows that reference expenses/contributions/transactions
      await tx
        .delete(approvals)
        .where(eq(approvals.organizationId, organizationId));
      await tx
        .delete(expenseShares)
        .where(eq(expenseShares.organizationId, organizationId));
      await tx
        .delete(settlements)
        .where(eq(settlements.organizationId, organizationId));
      await tx
        .delete(attachments)
        .where(eq(attachments.organizationId, organizationId));

      // 2. Delete contributions & expenses (frees RESTRICT FKs to transactions & expense_categories)
      await tx
        .delete(contributions)
        .where(eq(contributions.organizationId, organizationId));
      await tx
        .delete(expenses)
        .where(eq(expenses.organizationId, organizationId));

      // 3. Delete double-entry ledger lines -> entries -> transactions (clearing self-refs first)
      await tx
        .delete(journalLines)
        .where(eq(journalLines.organizationId, organizationId));
      await tx
        .update(journalEntries)
        .set({ reversesEntryId: null })
        .where(eq(journalEntries.organizationId, organizationId));
      await tx
        .delete(journalEntries)
        .where(eq(journalEntries.organizationId, organizationId));
      await tx
        .update(transactions)
        .set({ reversesTransactionId: null })
        .where(eq(transactions.organizationId, organizationId));
      await tx
        .delete(transactions)
        .where(eq(transactions.organizationId, organizationId));

      // 4. Delete fund metadata & workspace children
      await tx
        .delete(fundClosings)
        .where(eq(fundClosings.organizationId, organizationId));
      await tx
        .delete(notifications)
        .where(eq(notifications.organizationId, organizationId));
      await tx
        .delete(invitations)
        .where(eq(invitations.organizationId, organizationId));
      await tx
        .delete(expenseCategories)
        .where(eq(expenseCategories.organizationId, organizationId));
      await tx
        .delete(fundAccounts)
        .where(eq(fundAccounts.organizationId, organizationId));
      await tx
        .delete(fundPolicies)
        .where(eq(fundPolicies.organizationId, organizationId));
      await tx
        .delete(fundMembers)
        .where(eq(fundMembers.organizationId, organizationId));
      await tx.delete(funds).where(eq(funds.organizationId, organizationId));
      await tx
        .delete(departments)
        .where(eq(departments.organizationId, organizationId));
      await tx
        .delete(organizationMembers)
        .where(eq(organizationMembers.organizationId, organizationId));

      // 5. Delete the organization itself (audit_logs intentionally preserved)
      await tx
        .delete(organizations)
        .where(eq(organizations.id, organizationId));
    });

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "ORGANIZATION_DELETED",
      entityType: "organization",
      entityId: organizationId,
      oldValues: { name: existing.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deletedOrganizationId: existing.id, name: existing.name };
  }

  async listDepartments(
    actorUserId: string,
    organizationId: string
  ): Promise<DepartmentDTO[]> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.ORG_VIEW
    );

    const rows = await this.db
      .select()
      .from(departments)
      .where(eq(departments.organizationId, organizationId))
      .orderBy(departments.name);

    return rows.map((d) => ({
      id: d.id,
      organizationId: d.organizationId,
      name: d.name,
      code: d.code,
      description: d.description,
      status: d.status,
      createdAt: d.createdAt.toISOString(),
    }));
  }

  async createDepartment(
    actorUserId: string,
    organizationId: string,
    input: CreateDepartmentInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<DepartmentDTO> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.DEPARTMENT_MANAGE
    );

    const existing = await this.db
      .select({ id: departments.id })
      .from(departments)
      .where(
        and(
          eq(departments.organizationId, organizationId),
          eq(departments.code, input.code)
        )
      )
      .limit(1);

    if (existing[0]) {
      throw new ConflictError("รหัสแผนกนี้ถูกใช้งานในองค์กรแล้ว");
    }

    const inserted = await this.db
      .insert(departments)
      .values({
        organizationId,
        name: input.name,
        code: input.code,
        description: input.description ?? null,
        status: "ACTIVE",
      })
      .returning();

    const dept = inserted[0];
    if (!dept) {
      throw new Error("Failed to create department");
    }

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "DEPARTMENT_CREATED",
      entityType: "department",
      entityId: dept.id,
      newValues: { code: dept.code, name: dept.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: dept.id,
      organizationId: dept.organizationId,
      name: dept.name,
      code: dept.code,
      description: dept.description,
      status: dept.status,
      createdAt: dept.createdAt.toISOString(),
    };
  }

  async updateDepartment(
    actorUserId: string,
    organizationId: string,
    departmentId: string,
    input: UpdateDepartmentInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<DepartmentDTO> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.DEPARTMENT_MANAGE
    );

    const rows = await this.db
      .select()
      .from(departments)
      .where(
        and(
          eq(departments.id, departmentId),
          eq(departments.organizationId, organizationId)
        )
      )
      .limit(1);

    const before = rows[0];
    if (!before) {
      throw new NotFoundError("ไม่พบแผนกที่ต้องการแก้ไข");
    }

    const updatedRows = await this.db
      .update(departments)
      .set({
        name: input.name ?? before.name,
        description:
          input.description !== undefined
            ? input.description
            : before.description,
        status: input.status ?? before.status,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(departments.id, departmentId),
          eq(departments.organizationId, organizationId)
        )
      )
      .returning();

    const after = updatedRows[0] ?? before;

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "DEPARTMENT_UPDATED",
      entityType: "department",
      entityId: departmentId,
      oldValues: { name: before.name, status: before.status },
      newValues: { name: after.name, status: after.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: after.id,
      organizationId: after.organizationId,
      name: after.name,
      code: after.code,
      description: after.description,
      status: after.status,
      createdAt: after.createdAt.toISOString(),
    };
  }
}

export function createOrganizationsService(): OrganizationsService {
  return new OrganizationsService();
}
