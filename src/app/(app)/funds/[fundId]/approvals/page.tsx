import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApprovalQueue } from "@/components/approvals/approval-queue";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { createApprovalsService } from "@/modules/approvals/approvals.service";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";

export const metadata: Metadata = {
  title: "อนุมัติรายการ",
};

export const dynamic = "force-dynamic";

export default async function FundApprovalsPage({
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

  const queue = await createApprovalsService().listFundApprovalQueue(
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
            อนุมัติรายการ: {fund.name}
          </h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <ApprovalQueue
        fundId={fund.id}
        pending={queue.pending}
        history={queue.history}
      />
    </div>
  );
}
