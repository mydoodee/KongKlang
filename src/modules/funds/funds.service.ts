import { and, count, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  departments,
  fundAccounts,
  fundMembers,
  fundPolicies,
  funds,
  organizationMembers,
  organizations,
  roles,
  userProfiles,
  users,
} from "@/db/schema";
import { ensureSystemRbacSeeded } from "@/db/seed-rbac";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import { ensureDefaultExpenseCategories } from "@/modules/expenses/expenses.service";
import {
  createLedgerService,
  type LedgerService,
} from "@/modules/ledger/ledger.service";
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
  CreateFundInput,
  UpdateFundInput,
  UpsertFundMemberInput,
} from "@/modules/funds/funds.validation";

export interface FundSummaryDTO {
  id: string;
  organizationId: string;
  organizationName: string;
  departmentId: string | null;
  departmentName: string | null;
  code: string;
  name: string;
  description: string | null;
  type: "TRIP" | "FAMILY" | "ACTIVITY" | "DEPARTMENT" | "PROJECT" | "GENERAL";
  mode: "SHARED_FUND" | "SHARED_EXPENSE" | "HYBRID";
  currency: string;
  initialAmount: string;
  targetAmount: string | null;
  // Derived strictly from POSTED Ledger entries. Never stored as a mutable column.
  confirmedBalance: string;
  totalConfirmedIn: string;
  totalConfirmedOut: string;
  pendingContributionCount: number;
  pendingExpenseCount: number;
  startDate: string | null;
  endDate: string | null;
  receivingBankName: string | null;
  receivingAccountNo: string | null;
  receivingAccountName: string | null;
  defaultContributionAmount: string | null;
  status: "DRAFT" | "ACTIVE" | "FROZEN" | "CLOSED" | "ARCHIVED";
  myRoleCode: RoleCode;
  myRoleLabel: string;
  memberCount: number;
  createdAt: string;
}

export interface FundPolicyDTO {
  approvalMode: "NONE" | "THRESHOLD" | "ALL";
  requireSeparationOfDuties: boolean;
  managerApprovalLimit: string;
  singleApproverLimit: string;
  lowBalanceAlertAmount: string | null;
  requireReceiptOverAmount: string | null;
}

export interface FundMemberDTO {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  roleCode: RoleCode;
  roleLabel: string;
  joinedAt: string;
}

export interface FundAccountDTO {
  id: string;
  code: string;
  name: string;
  accountType: "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE";
  currency: string;
}

export interface FundDetailDTO extends FundSummaryDTO {
  policy: FundPolicyDTO;
  members: FundMemberDTO[];
  accounts: FundAccountDTO[];
  permissions: {
    canUpdateFund: boolean;
    canUpdatePolicy: boolean;
    canUpdateStatus: boolean;
    canManageMembers: boolean;
    canRecordContribution: boolean;
    canRecordExpense: boolean;
    canApprove: boolean;
  };
}

const DEFAULT_FUND_ACCOUNTS: ReadonlyArray<{
  code: string;
  name: string;
  accountType: "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE";
}> = [
  { code: "1000", name: "เงินสดและบัญชีเงินกองกลาง", accountType: "ASSET" },
  { code: "2000", name: "ยอดสำรองจ่าย/ค้างชำระสมาชิก", accountType: "LIABILITY" },
  { code: "3000", name: "เงินสมทบกองกลาง", accountType: "EQUITY" },
  { code: "5000", name: "ค่าใช้จ่ายกองกลาง", accountType: "EXPENSE" },
];

export class FundsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly ledger: LedgerService = createLedgerService()
  ) {}

  async listUserFunds(
    actorUserId: string,
    organizationId?: string
  ): Promise<FundSummaryDTO[]> {
    const orgMemberships = await this.db
      .select({
        organizationId: organizationMembers.organizationId,
        orgRoleCode: roles.code,
      })
      .from(organizationMembers)
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .where(
        and(
          eq(organizationMembers.userId, actorUserId),
          eq(organizationMembers.status, "ACTIVE"),
          organizationId
            ? eq(organizationMembers.organizationId, organizationId)
            : undefined
        )
      );

    if (orgMemberships.length === 0) {
      return [];
    }

    const orgIds = orgMemberships.map((m) => m.organizationId);
    const orgRoleByOrgId = new Map(
      orgMemberships.map((m) => [m.organizationId, m.orgRoleCode as RoleCode])
    );

    const fundRows = await this.db
      .select({
        fund: funds,
        organizationName: organizations.name,
        departmentName: departments.name,
      })
      .from(funds)
      .innerJoin(organizations, eq(organizations.id, funds.organizationId))
      .leftJoin(departments, eq(departments.id, funds.departmentId))
      .where(inArray(funds.organizationId, orgIds))
      .orderBy(desc(funds.updatedAt));

    if (fundRows.length === 0) {
      return [];
    }

    const fundIds = fundRows.map((r) => r.fund.id);
    const myFundMemberships = await this.db
      .select({
        fundId: fundMembers.fundId,
        roleCode: roles.code,
      })
      .from(fundMembers)
      .innerJoin(roles, eq(roles.id, fundMembers.roleId))
      .where(
        and(
          eq(fundMembers.userId, actorUserId),
          eq(fundMembers.status, "ACTIVE"),
          inArray(fundMembers.fundId, fundIds)
        )
      );

    const fundRoleByFundId = new Map(
      myFundMemberships.map((m) => [m.fundId, m.roleCode as RoleCode])
    );

    const visibleRows = fundRows.filter((r) => {
      const orgRole = orgRoleByOrgId.get(r.fund.organizationId);
      const fundRole = fundRoleByFundId.get(r.fund.id);
      return (
        (orgRole && roleHasPermission(orgRole, PERMISSIONS.FUND_VIEW)) ||
        (fundRole && roleHasPermission(fundRole, PERMISSIONS.FUND_VIEW))
      );
    });

    const visibleFundIds = visibleRows.map((r) => r.fund.id);
    if (visibleFundIds.length === 0) {
      return [];
    }

    const [balancesMap, memberCountRows] = await Promise.all([
      this.ledger.getFundBalancesMap(visibleFundIds),
      this.db
        .select({
          fundId: fundMembers.fundId,
          total: count(),
        })
        .from(fundMembers)
        .where(
          and(
            inArray(fundMembers.fundId, visibleFundIds),
            eq(fundMembers.status, "ACTIVE")
          )
        )
        .groupBy(fundMembers.fundId),
    ]);

    const memberCountByFund = new Map(
      memberCountRows.map((r) => [r.fundId, Number(r.total)])
    );

    return visibleRows.map((row) => {
      const effectiveRole =
        fundRoleByFundId.get(row.fund.id) ??
        orgRoleByOrgId.get(row.fund.organizationId) ??
        ROLE_CODES.VIEWER;

      const bal = balancesMap.get(row.fund.id);

      return {
        id: row.fund.id,
        organizationId: row.fund.organizationId,
        organizationName: row.organizationName,
        departmentId: row.fund.departmentId,
        departmentName: row.departmentName,
        code: row.fund.code,
        name: row.fund.name,
        description: row.fund.description,
        type: row.fund.type,
        mode: row.fund.mode,
        currency: row.fund.currency,
        initialAmount: row.fund.initialAmount,
        targetAmount: row.fund.targetAmount,
        confirmedBalance: bal?.confirmedBalance ?? "0.00",
        totalConfirmedIn: bal?.totalConfirmedIn ?? "0.00",
        totalConfirmedOut: bal?.totalConfirmedOut ?? "0.00",
        pendingContributionCount: bal?.pendingContributionCount ?? 0,
        pendingExpenseCount: bal?.pendingExpenseCount ?? 0,
        startDate: row.fund.startDate,
        endDate: row.fund.endDate,
        receivingBankName: row.fund.receivingBankName,
        receivingAccountNo: row.fund.receivingAccountNo,
        receivingAccountName: row.fund.receivingAccountName,
        defaultContributionAmount: row.fund.defaultContributionAmount,
        status: row.fund.status,
        myRoleCode: effectiveRole,
        myRoleLabel: getRoleThaiLabel(effectiveRole),
        memberCount: memberCountByFund.get(row.fund.id) ?? 0,
        createdAt: row.fund.createdAt.toISOString(),
      };
    });
  }

  async getFundDetail(
    actorUserId: string,
    fundId: string
  ): Promise<FundDetailDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const fundRows = await this.db
      .select({
        fund: funds,
        organizationName: organizations.name,
        departmentName: departments.name,
      })
      .from(funds)
      .innerJoin(organizations, eq(organizations.id, funds.organizationId))
      .leftJoin(departments, eq(departments.id, funds.departmentId))
      .where(
        and(
          eq(funds.id, fundId),
          eq(funds.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const row = fundRows[0];
    if (!row) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการ");
    }

    const [policyRows, memberRows, accountRows, balancesMap] = await Promise.all([
      this.db
        .select()
        .from(fundPolicies)
        .where(eq(fundPolicies.fundId, fundId))
        .limit(1),
      this.db
        .select({
          id: fundMembers.id,
          userId: fundMembers.userId,
          displayName: userProfiles.displayName,
          email: users.email,
          roleCode: roles.code,
          joinedAt: fundMembers.joinedAt,
        })
        .from(fundMembers)
        .innerJoin(users, eq(users.id, fundMembers.userId))
        .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
        .innerJoin(roles, eq(roles.id, fundMembers.roleId))
        .where(
          and(eq(fundMembers.fundId, fundId), eq(fundMembers.status, "ACTIVE"))
        )
        .orderBy(fundMembers.joinedAt),
      this.db
        .select()
        .from(fundAccounts)
        .where(eq(fundAccounts.fundId, fundId))
        .orderBy(fundAccounts.code),
      this.ledger.getFundBalancesMap([fundId]),
    ]);

    const policy = policyRows[0];
    const bal = balancesMap.get(fundId);
    const effectiveRole = access.fundRoleCode ?? access.orgRoleCode;

    const hasPerm = (perm: (typeof PERMISSIONS)[keyof typeof PERMISSIONS]) =>
      roleHasPermission(access.orgRoleCode, perm) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, perm));

    return {
      id: row.fund.id,
      organizationId: row.fund.organizationId,
      organizationName: row.organizationName,
      departmentId: row.fund.departmentId,
      departmentName: row.departmentName,
      code: row.fund.code,
      name: row.fund.name,
      description: row.fund.description,
      type: row.fund.type,
      mode: row.fund.mode,
      currency: row.fund.currency,
      initialAmount: row.fund.initialAmount,
      targetAmount: row.fund.targetAmount,
      confirmedBalance: bal?.confirmedBalance ?? "0.00",
      totalConfirmedIn: bal?.totalConfirmedIn ?? "0.00",
      totalConfirmedOut: bal?.totalConfirmedOut ?? "0.00",
      pendingContributionCount: bal?.pendingContributionCount ?? 0,
      pendingExpenseCount: bal?.pendingExpenseCount ?? 0,
      startDate: row.fund.startDate,
      endDate: row.fund.endDate,
      receivingBankName: row.fund.receivingBankName,
      receivingAccountNo: row.fund.receivingAccountNo,
      receivingAccountName: row.fund.receivingAccountName,
      defaultContributionAmount: row.fund.defaultContributionAmount,
      status: row.fund.status,
      myRoleCode: effectiveRole,
      myRoleLabel: getRoleThaiLabel(effectiveRole),
      memberCount: memberRows.length,
      createdAt: row.fund.createdAt.toISOString(),
      policy: policy
        ? {
            approvalMode: policy.approvalMode,
            requireSeparationOfDuties: policy.requireSeparationOfDuties,
            managerApprovalLimit: policy.managerApprovalLimit,
            singleApproverLimit: policy.singleApproverLimit,
            lowBalanceAlertAmount: policy.lowBalanceAlertAmount,
            requireReceiptOverAmount: policy.requireReceiptOverAmount,
          }
        : {
            approvalMode: "THRESHOLD",
            requireSeparationOfDuties: true,
            managerApprovalLimit: "1000.00",
            singleApproverLimit: "5000.00",
            lowBalanceAlertAmount: null,
            requireReceiptOverAmount: null,
          },
      members: memberRows.map((m) => ({
        id: m.id,
        userId: m.userId,
        displayName: m.displayName,
        email: m.email,
        roleCode: m.roleCode as RoleCode,
        roleLabel: getRoleThaiLabel(m.roleCode),
        joinedAt: m.joinedAt.toISOString(),
      })),
      accounts: accountRows.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        accountType: a.accountType,
        currency: a.currency,
      })),
      permissions: {
        canUpdateFund: hasPerm(PERMISSIONS.FUND_UPDATE),
        canUpdatePolicy: hasPerm(PERMISSIONS.FUND_POLICY_UPDATE),
        canUpdateStatus: hasPerm(PERMISSIONS.FUND_STATUS_UPDATE),
        canManageMembers: hasPerm(PERMISSIONS.FUND_MEMBER_MANAGE),
        canRecordContribution: hasPerm(PERMISSIONS.CONTRIBUTION_RECORD),
        canRecordExpense:
          hasPerm(PERMISSIONS.EXPENSE_RECORD) ||
          (policy?.approvalMode === "NONE" &&
            effectiveRole !== ROLE_CODES.VIEWER &&
            effectiveRole !== ROLE_CODES.AUDITOR),
        canApprove: hasPerm(PERMISSIONS.APPROVAL_DECIDE),
      },
    };
  }

  async createFund(
    actorUserId: string,
    input: CreateFundInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<FundDetailDTO> {
    await ensureSystemRbacSeeded(this.db);
    await this.permissions.assertOrgPermission(
      actorUserId,
      input.organizationId,
      PERMISSIONS.FUND_CREATE
    );

    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw new ValidationError("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");
    }

    if (input.departmentId) {
      const dept = await this.db
        .select({ id: departments.id })
        .from(departments)
        .where(
          and(
            eq(departments.id, input.departmentId),
            eq(departments.organizationId, input.organizationId)
          )
        )
        .limit(1);
      if (!dept[0]) {
        throw new ValidationError("ไม่พบแผนกที่เลือกในองค์กรนี้");
      }
    }

    const dupCode = await this.db
      .select({ id: funds.id })
      .from(funds)
      .where(
        and(
          eq(funds.organizationId, input.organizationId),
          eq(funds.code, input.code)
        )
      )
      .limit(1);
    if (dupCode[0]) {
      throw new ConflictError("รหัสกองทุนนี้ถูกใช้งานในกลุ่มหรือองค์กรนี้แล้ว");
    }

    const fundOwnerRoleRows = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.code, ROLE_CODES.FUND_OWNER))
      .limit(1);
    const fundOwnerRole = fundOwnerRoleRows[0];
    if (!fundOwnerRole) {
      throw new Error("System role FUND_OWNER is missing");
    }

    const createdFund = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(funds)
        .values({
          organizationId: input.organizationId,
          departmentId: input.departmentId ?? null,
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          type: input.type,
          mode: input.mode,
          currency: input.currency,
          initialAmount: input.initialAmount,
          targetAmount: input.targetAmount ?? null,
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          receivingBankName: input.receivingBankName ?? null,
          receivingAccountNo: input.receivingAccountNo ?? null,
          receivingAccountName: input.receivingAccountName ?? null,
          defaultContributionAmount: input.defaultContributionAmount ?? null,
          status: input.status,
          ownerUserId: actorUserId,
          createdBy: actorUserId,
        })
        .returning();

      const fund = inserted[0];
      if (!fund) {
        throw new Error("Failed to insert fund");
      }

      await tx.insert(fundMembers).values({
        organizationId: input.organizationId,
        fundId: fund.id,
        userId: actorUserId,
        roleId: fundOwnerRole.id,
        status: "ACTIVE",
      });

      const policyInput = input.policy;
      await tx.insert(fundPolicies).values({
        organizationId: input.organizationId,
        fundId: fund.id,
        approvalMode: policyInput?.approvalMode ?? "THRESHOLD",
        requireSeparationOfDuties:
          policyInput?.requireSeparationOfDuties ?? true,
        managerApprovalLimit: policyInput?.managerApprovalLimit ?? "1000.00",
        singleApproverLimit: policyInput?.singleApproverLimit ?? "5000.00",
        lowBalanceAlertAmount: policyInput?.lowBalanceAlertAmount ?? null,
        requireReceiptOverAmount: policyInput?.requireReceiptOverAmount ?? null,
      });

      await tx.insert(fundAccounts).values(
        DEFAULT_FUND_ACCOUNTS.map((acc) => ({
          organizationId: input.organizationId,
          fundId: fund.id,
          code: acc.code,
          name: acc.name,
          accountType: acc.accountType,
          currency: input.currency,
          isSystem: true,
        }))
      );

      await ensureDefaultExpenseCategories(tx, input.organizationId, fund.id);

      return fund;
    });

    await this.audit.record({
      actorUserId,
      organizationId: input.organizationId,
      fundId: createdFund.id,
      action: "FUND_CREATED",
      entityType: "fund",
      entityId: createdFund.id,
      newValues: {
        code: createdFund.code,
        name: createdFund.name,
        type: createdFund.type,
        mode: createdFund.mode,
        status: createdFund.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getFundDetail(actorUserId, createdFund.id);
  }

  async updateFund(
    actorUserId: string,
    fundId: string,
    input: UpdateFundInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<FundDetailDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_UPDATE
    );

    if (input.status !== undefined) {
      await this.permissions.assertFundPermission(
        actorUserId,
        fundId,
        PERMISSIONS.FUND_STATUS_UPDATE
      );
    }

    if (input.policy !== undefined) {
      await this.permissions.assertFundPermission(
        actorUserId,
        fundId,
        PERMISSIONS.FUND_POLICY_UPDATE
      );
    }

    const rows = await this.db
      .select()
      .from(funds)
      .where(
        and(
          eq(funds.id, fundId),
          eq(funds.organizationId, access.organizationId)
        )
      )
      .limit(1);
    const before = rows[0];
    if (!before) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการแก้ไข");
    }

    const nextStart =
      input.startDate !== undefined ? input.startDate : before.startDate;
    const nextEnd =
      input.endDate !== undefined ? input.endDate : before.endDate;
    if (nextStart && nextEnd && nextEnd < nextStart) {
      throw new ValidationError("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น");
    }

    if (input.departmentId) {
      const dept = await this.db
        .select({ id: departments.id })
        .from(departments)
        .where(
          and(
            eq(departments.id, input.departmentId),
            eq(departments.organizationId, access.organizationId)
          )
        )
        .limit(1);
      if (!dept[0]) {
        throw new ValidationError("ไม่พบแผนกที่เลือกในองค์กรนี้");
      }
    }

    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx
        .update(funds)
        .set({
          name: input.name ?? before.name,
          description:
            input.description !== undefined
              ? input.description
              : before.description,
          departmentId:
            input.departmentId !== undefined
              ? input.departmentId
              : before.departmentId,
          type: input.type ?? before.type,
          mode: input.mode ?? before.mode,
          targetAmount:
            input.targetAmount !== undefined
              ? input.targetAmount
              : before.targetAmount,
          startDate: nextStart,
          endDate: nextEnd,
          receivingBankName:
            input.receivingBankName !== undefined
              ? input.receivingBankName
              : before.receivingBankName,
          receivingAccountNo:
            input.receivingAccountNo !== undefined
              ? input.receivingAccountNo
              : before.receivingAccountNo,
          receivingAccountName:
            input.receivingAccountName !== undefined
              ? input.receivingAccountName
              : before.receivingAccountName,
          defaultContributionAmount:
            input.defaultContributionAmount !== undefined
              ? input.defaultContributionAmount
              : before.defaultContributionAmount,
          status: input.status ?? before.status,
          updatedAt: now,
        })
        .where(eq(funds.id, fundId));

      if (input.policy) {
        await tx
          .update(fundPolicies)
          .set({
            approvalMode: input.policy.approvalMode,
            requireSeparationOfDuties: input.policy.requireSeparationOfDuties,
            managerApprovalLimit: input.policy.managerApprovalLimit,
            singleApproverLimit: input.policy.singleApproverLimit,
            lowBalanceAlertAmount: input.policy.lowBalanceAlertAmount ?? null,
            requireReceiptOverAmount:
              input.policy.requireReceiptOverAmount ?? null,
            updatedAt: now,
          })
          .where(eq(fundPolicies.fundId, fundId));
      }
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "FUND_UPDATED",
      entityType: "fund",
      entityId: fundId,
      oldValues: {
        name: before.name,
        mode: before.mode,
        status: before.status,
      },
      newValues: {
        name: input.name ?? before.name,
        mode: input.mode ?? before.mode,
        status: input.status ?? before.status,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getFundDetail(actorUserId, fundId);
  }

  async upsertFundMember(
    actorUserId: string,
    fundId: string,
    input: UpsertFundMemberInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_MEMBER_MANAGE
    );

    // Tenant boundary check: target user MUST be an ACTIVE member of the same organization
    const orgMember = await this.db
      .select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, access.organizationId),
          eq(organizationMembers.userId, input.userId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    if (!orgMember[0]) {
      throw new ForbiddenError(
        "ไม่สามารถเพิ่มผู้ใช้ที่ไม่ได้เป็นสมาชิกของกลุ่มหรือองค์กรเดียวกันเข้ากองทุนได้"
      );
    }

    const roleRows = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.code, input.roleCode))
      .limit(1);
    const nextRole = roleRows[0];
    if (!nextRole) {
      throw new ValidationError("ไม่พบบทบาทกองทุนที่เลือก");
    }

    const existingRows = await this.db
      .select({
        id: fundMembers.id,
        roleCode: roles.code,
        status: fundMembers.status,
      })
      .from(fundMembers)
      .innerJoin(roles, eq(roles.id, fundMembers.roleId))
      .where(
        and(eq(fundMembers.fundId, fundId), eq(fundMembers.userId, input.userId))
      )
      .limit(1);

    const existing = existingRows[0];
    const now = new Date();

    if (existing) {
      if (
        existing.status === "ACTIVE" &&
        existing.roleCode === ROLE_CODES.FUND_OWNER &&
        input.roleCode !== ROLE_CODES.FUND_OWNER
      ) {
        const otherOwners = await this.db
          .select({ id: fundMembers.id })
          .from(fundMembers)
          .innerJoin(roles, eq(roles.id, fundMembers.roleId))
          .where(
            and(
              eq(fundMembers.fundId, fundId),
              eq(fundMembers.status, "ACTIVE"),
              eq(roles.code, ROLE_CODES.FUND_OWNER),
              ne(fundMembers.id, existing.id)
            )
          );
        if (otherOwners.length === 0) {
          throw new ValidationError("ต้องมีเจ้าของกองทุนอย่างน้อย 1 คนเสมอ");
        }
      }

      await this.db
        .update(fundMembers)
        .set({ roleId: nextRole.id, status: "ACTIVE", updatedAt: now })
        .where(eq(fundMembers.id, existing.id));
    } else {
      await this.db.insert(fundMembers).values({
        organizationId: access.organizationId,
        fundId,
        userId: input.userId,
        roleId: nextRole.id,
        status: "ACTIVE",
        joinedAt: now,
      });
    }

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "FUND_MEMBER_UPSERTED",
      entityType: "fund_member",
      entityId: existing?.id ?? null,
      newValues: { userId: input.userId, roleCode: input.roleCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async removeFundMember(
    actorUserId: string,
    fundId: string,
    memberId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_MEMBER_MANAGE
    );

    const existingRows = await this.db
      .select({
        id: fundMembers.id,
        userId: fundMembers.userId,
        roleCode: roles.code,
      })
      .from(fundMembers)
      .innerJoin(roles, eq(roles.id, fundMembers.roleId))
      .where(
        and(
          eq(fundMembers.id, memberId),
          eq(fundMembers.fundId, fundId),
          eq(fundMembers.organizationId, access.organizationId),
          eq(fundMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    const target = existingRows[0];
    if (!target) {
      throw new NotFoundError("ไม่พบสมาชิกกองทุนที่ต้องการนำออก");
    }

    if (target.roleCode === ROLE_CODES.FUND_OWNER) {
      const otherOwners = await this.db
        .select({ id: fundMembers.id })
        .from(fundMembers)
        .innerJoin(roles, eq(roles.id, fundMembers.roleId))
        .where(
          and(
            eq(fundMembers.fundId, fundId),
            eq(fundMembers.status, "ACTIVE"),
            eq(roles.code, ROLE_CODES.FUND_OWNER),
            ne(fundMembers.id, memberId)
          )
        );
      if (otherOwners.length === 0) {
        throw new ValidationError("ไม่สามารถนำเจ้าของกองทุนคนสุดท้ายออกได้");
      }
    }

    await this.db
      .update(fundMembers)
      .set({ status: "REMOVED", updatedAt: new Date() })
      .where(eq(fundMembers.id, memberId));

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "FUND_MEMBER_REMOVED",
      entityType: "fund_member",
      entityId: memberId,
      oldValues: { userId: target.userId, roleCode: target.roleCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export function createFundsService(): FundsService {
  return new FundsService();
}
