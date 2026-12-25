import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { SettlementsBoard } from "@/components/settlements/settlements-board";
import { getFundNavItems } from "@/lib/section-nav";
import { PERMISSIONS, roleHasPermission } from "@/modules/memberships/rbac.constants";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createSettlementsService } from "@/modules/settlements/settlements.service";

export const metadata: Metadata = {
  title: "หารค่าใช้จ่ายและเคลียร์ยอด",
};

export const dynamic = "force-dynamic";

export default async function FundSettlementsPage({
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

  const board = await createSettlementsService().getFundSettlementBoard(
    user.id,
    fundId
  );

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
            หารค่าใช้จ่ายและเคลียร์ยอด: {fund.name}
          </h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <SettlementsBoard
        fundId={fund.id}
        currency={board.currency}
        currentUserId={user.id}
        memberBalances={board.memberBalances}
        suggestedTransfers={board.suggestedTransfers}
        settlements={board.settlements}
      />
    </div>
  );
}
