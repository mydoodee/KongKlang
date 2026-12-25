import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  PermissionService,
  type OrgAccessContext,
  type PermissionRepository,
} from "@/modules/memberships/permission.service";
import {
  PERMISSIONS,
  ROLE_CODES,
  SYSTEM_ROLES,
  roleHasPermission,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

class FakePermissionRepository implements PermissionRepository {
  orgMemberships = new Map<string, OrgAccessContext>();
  funds = new Map<string, { id: string; organizationId: string }>();
  fundMemberships = new Map<string, { membershipId: string; roleCode: RoleCode }>();

  async findActiveOrgMembership(
    userId: string,
    organizationId: string
  ): Promise<OrgAccessContext | null> {
    return this.orgMemberships.get(`${userId}:${organizationId}`) ?? null;
  }

  async findFundTenant(
    fundId: string
  ): Promise<{ id: string; organizationId: string } | null> {
    return this.funds.get(fundId) ?? null;
  }

  async findActiveFundMembership(
    userId: string,
    fundId: string
  ): Promise<{ membershipId: string; roleCode: RoleCode } | null> {
    return this.fundMemberships.get(`${userId}:${fundId}`) ?? null;
  }
}

describe("RBAC Permission Matrix & Cross-Tenant Isolation", () => {
  it("defines all 9 canonical system roles from KongKlang_SPEC", () => {
    expect(SYSTEM_ROLES).toHaveLength(9);
    expect(roleHasPermission(ROLE_CODES.ORG_OWNER, PERMISSIONS.ORG_ARCHIVE)).toBe(true);
    expect(roleHasPermission(ROLE_CODES.ORG_ADMIN, PERMISSIONS.ORG_ARCHIVE)).toBe(false);
    expect(roleHasPermission(ROLE_CODES.MEMBER, PERMISSIONS.FUND_CREATE)).toBe(false);
    expect(roleHasPermission(ROLE_CODES.VIEWER, PERMISSIONS.MEMBER_VIEW)).toBe(false);
    expect(roleHasPermission(ROLE_CODES.FUND_MANAGER, PERMISSIONS.FUND_UPDATE)).toBe(true);
    expect(roleHasPermission(ROLE_CODES.AUDITOR, PERMISSIONS.AUDIT_VIEW)).toBe(true);
    expect(roleHasPermission(ROLE_CODES.AUDITOR, PERMISSIONS.FUND_UPDATE)).toBe(false);
  });

  it("blocks cross-tenant access (Org A owner cannot read/edit Org B or Org B's funds)", async () => {
    const repo = new FakePermissionRepository();
    repo.orgMemberships.set("user-a:org-a", {
      organizationId: "org-a",
      membershipId: "m-1",
      roleCode: ROLE_CODES.ORG_OWNER,
    });
    repo.orgMemberships.set("user-b:org-b", {
      organizationId: "org-b",
      membershipId: "m-2",
      roleCode: ROLE_CODES.ORG_OWNER,
    });
    repo.funds.set("fund-b", { id: "fund-b", organizationId: "org-b" });

    const service = new PermissionService(repo);

    // Org A owner CAN manage Org A
    await expect(
      service.assertOrgPermission("user-a", "org-a", PERMISSIONS.FUND_CREATE)
    ).resolves.toMatchObject({ roleCode: ROLE_CODES.ORG_OWNER });

    // Org A owner CANNOT view or edit Org B
    await expect(
      service.assertOrgPermission("user-a", "org-b", PERMISSIONS.ORG_VIEW)
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Org A owner CANNOT access Org B's fund (even if a stale fund_member row existed!)
    repo.fundMemberships.set("user-a:fund-b", {
      membershipId: "stale-fm",
      roleCode: ROLE_CODES.FUND_OWNER,
    });
    await expect(
      service.assertFundPermission("user-a", "fund-b", PERMISSIONS.FUND_VIEW)
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Unknown fund returns NotFoundError
    await expect(
      service.assertFundPermission("user-a", "non-existent", PERMISSIONS.FUND_VIEW)
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("supports different per-fund roles for the same organization member", async () => {
    const repo = new FakePermissionRepository();
    repo.orgMemberships.set("user-m:org-a", {
      organizationId: "org-a",
      membershipId: "m-3",
      roleCode: ROLE_CODES.MEMBER,
    });
    repo.funds.set("fund-1", { id: "fund-1", organizationId: "org-a" });
    repo.funds.set("fund-2", { id: "fund-2", organizationId: "org-a" });

    repo.fundMemberships.set("user-m:fund-1", {
      membershipId: "fm-1",
      roleCode: ROLE_CODES.FUND_MANAGER,
    });
    repo.fundMemberships.set("user-m:fund-2", {
      membershipId: "fm-2",
      roleCode: ROLE_CODES.VIEWER,
    });

    const service = new PermissionService(repo);

    // Can update fund-1 as FUND_MANAGER
    await expect(
      service.assertFundPermission("user-m", "fund-1", PERMISSIONS.FUND_UPDATE)
    ).resolves.toMatchObject({ fundRoleCode: ROLE_CODES.FUND_MANAGER });

    // Cannot update policy of fund-1 (FUND_MANAGER lacks FUND_POLICY_UPDATE)
    await expect(
      service.assertFundPermission("user-m", "fund-1", PERMISSIONS.FUND_POLICY_UPDATE)
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Can view fund-2, but CANNOT update fund-2
    await expect(
      service.assertFundPermission("user-m", "fund-2", PERMISSIONS.FUND_VIEW)
    ).resolves.toMatchObject({ fundRoleCode: ROLE_CODES.VIEWER });

    await expect(
      service.assertFundPermission("user-m", "fund-2", PERMISSIONS.FUND_UPDATE)
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
