import { and, eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  fundMembers,
  funds,
  organizationMembers,
  roles,
} from "@/db/schema";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  roleHasPermission,
  type PermissionCode,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

export interface OrgAccessContext {
  organizationId: string;
  membershipId: string;
  roleCode: RoleCode;
}

export interface FundAccessContext {
  fundId: string;
  organizationId: string;
  orgRoleCode: RoleCode;
  fundRoleCode: RoleCode | null;
}

export interface PermissionRepository {
  findActiveOrgMembership(
    userId: string,
    organizationId: string
  ): Promise<OrgAccessContext | null>;
  findFundTenant(fundId: string): Promise<{ id: string; organizationId: string } | null>;
  findActiveFundMembership(
    userId: string,
    fundId: string
  ): Promise<{ membershipId: string; roleCode: RoleCode } | null>;
}

export class DrizzlePermissionRepository implements PermissionRepository {
  constructor(private readonly db: Database = getDb()) {}

  async findActiveOrgMembership(
    userId: string,
    organizationId: string
  ): Promise<OrgAccessContext | null> {
    const rows = await this.db
      .select({
        organizationId: organizationMembers.organizationId,
        membershipId: organizationMembers.id,
        roleCode: roles.code,
      })
      .from(organizationMembers)
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .where(
        and(
          eq(organizationMembers.userId, userId),
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      organizationId: row.organizationId,
      membershipId: row.membershipId,
      roleCode: row.roleCode as RoleCode,
    };
  }

  async findFundTenant(
    fundId: string
  ): Promise<{ id: string; organizationId: string } | null> {
    const rows = await this.db
      .select({ id: funds.id, organizationId: funds.organizationId })
      .from(funds)
      .where(eq(funds.id, fundId))
      .limit(1);

    return rows[0] ?? null;
  }

  async findActiveFundMembership(
    userId: string,
    fundId: string
  ): Promise<{ membershipId: string; roleCode: RoleCode } | null> {
    const rows = await this.db
      .select({
        membershipId: fundMembers.id,
        roleCode: roles.code,
      })
      .from(fundMembers)
      .innerJoin(roles, eq(roles.id, fundMembers.roleId))
      .where(
        and(
          eq(fundMembers.userId, userId),
          eq(fundMembers.fundId, fundId),
          eq(fundMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      membershipId: row.membershipId,
      roleCode: row.roleCode as RoleCode,
    };
  }
}

export class PermissionService {
  constructor(
    private readonly repository: PermissionRepository = new DrizzlePermissionRepository()
  ) {}

  async assertOrgPermission(
    userId: string,
    organizationId: string,
    permission: PermissionCode
  ): Promise<OrgAccessContext> {
    const membership = await this.repository.findActiveOrgMembership(
      userId,
      organizationId
    );
    if (!membership) {
      throw new ForbiddenError("คุณไม่ได้เป็นสมาชิกของกลุ่มหรือองค์กรนี้");
    }
    if (!roleHasPermission(membership.roleCode, permission)) {
      throw new ForbiddenError("คุณไม่มีสิทธิ์ดำเนินการนี้ในกลุ่มหรือองค์กร");
    }
    return membership;
  }

  async assertFundPermission(
    userId: string,
    fundId: string,
    permission: PermissionCode
  ): Promise<FundAccessContext> {
    const fund = await this.repository.findFundTenant(fundId);
    if (!fund) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการ");
    }

    // Strict Multi-tenant Isolation: user MUST be an active member of the fund's organization.
    const orgMembership = await this.repository.findActiveOrgMembership(
      userId,
      fund.organizationId
    );
    if (!orgMembership) {
      throw new ForbiddenError("คุณไม่มีสิทธิ์เข้าถึงกองทุนขององค์กรอื่น");
    }

    const fundMembership = await this.repository.findActiveFundMembership(
      userId,
      fundId
    );

    const allowedByOrg = roleHasPermission(orgMembership.roleCode, permission);
    const allowedByFund = fundMembership
      ? roleHasPermission(fundMembership.roleCode, permission)
      : false;

    if (!allowedByOrg && !allowedByFund) {
      throw new ForbiddenError("คุณไม่มีสิทธิ์ดำเนินการนี้ในกองทุน");
    }

    return {
      fundId: fund.id,
      organizationId: fund.organizationId,
      orgRoleCode: orgMembership.roleCode,
      fundRoleCode: fundMembership?.roleCode ?? null,
    };
  }
}

export function createPermissionService(): PermissionService {
  return new PermissionService();
}
