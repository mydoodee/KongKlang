import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { SettlementsBoard } from "@/components/settlements/settlements-board";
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

  const navItems = [
    { href: `/funds/${fundId}/overview`, label: "ภาพรวม" },
    { href: `/funds/${fundId}/transactions`, label: "รายการเงิน" },
    { href: `/funds/${fundId}/approvals`, label: "อนุมัติ" },
    { href: `/funds/${fundId}/settlements`, label: "หารยอด" },
    { href: `/funds/${fundId}/members`, label: "สมาชิก" },
    { href: `/funds/${fundId}/settings`, label: "ตั้งค่า" },
  ];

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
