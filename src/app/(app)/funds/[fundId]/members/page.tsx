import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FundMembersManager } from "@/components/funds/fund-members-manager";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { getFundNavItems } from "@/lib/section-nav";
import { PERMISSIONS, roleHasPermission } from "@/modules/memberships/rbac.constants";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createMembershipService } from "@/modules/memberships/membership.service";

export const metadata: Metadata = {
  title: "สมาชิกกองกลาง",
};

export const dynamic = "force-dynamic";

export default async function FundMembersPage({
  params,
}: {
  params: Promise<{ fundId: string }>;
}) {
  const user = await requirePageUser();
  const { fundId } = await params;

  let fund;
  try {
    fund = await createFundsService().getFundDetail(user.id, fundId);
  } catch {
    notFound();
  }

  const orgMembers = await createMembershipService()
    .listOrgMembers(user.id, fund.organizationId)
    .catch(() => []);

  const navItems = getFundNavItems(
    fundId,
    roleHasPermission(fund.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
          </p>
          <h1 className="text-2xl font-bold text-[#382D32]">
            สมาชิกใน {fund.name}
          </h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <FundMembersManager
        fundId={fund.id}
        fundMembers={fund.members}
        orgMembers={orgMembers}
        canManage={fund.permissions.canManageMembers}
      />
    </div>
  );
}
