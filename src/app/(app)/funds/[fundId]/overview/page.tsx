import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Lock,
  Target,
  UserPlus,
  Users,
} from "lucide-react";
import { ReceivingAccountCard } from "@/components/funds/receiving-account-card";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatCurrency,
  FUND_STATUS_LABELS,
} from "@/lib/formatters";
import { getFundNavItems } from "@/lib/section-nav";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createLedgerService } from "@/modules/ledger/ledger.service";
import {
  PERMISSIONS,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";

export const metadata: Metadata = {
  title: "ภาพรวมกลุ่ม",
};

export const dynamic = "force-dynamic";

export default async function FundOverviewPage({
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

  const recentTransactions = await createLedgerService().listFundTransactions(
    user.id,
    fundId,
    5
  );

  const navItems = getFundNavItems(
    fundId,
    roleHasPermission(fund.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  const isClosed = fund.status === "CLOSED" || fund.status === "ARCHIVED";
  const targetNum = fund.targetAmount ? Number(fund.targetAmount) : 0;
  const spentNum = Number(fund.totalConfirmedOut || 0);
  const budgetUsedPct =
    targetNum > 0 ? Math.min(100, Math.round((spentNum / targetNum) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#82747A]">
              {fund.organizationName} · {fund.code}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[#382D32]">{fund.name}</h1>
              <Badge variant="primary">{fund.myRoleLabel}</Badge>
              <Badge variant={isClosed ? "neutral" : "success"}>
                {isClosed
                  ? "ปิดกลุ่มแล้ว"
                  : FUND_STATUS_LABELS[fund.status] ?? fund.status}
              </Badge>
            </div>
            {fund.description ? (
              <p className="mt-1 text-sm text-[#82747A]">{fund.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/groups/${fund.organizationId}`}>
              <Button variant="secondary" size="md">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                เชิญเพื่อน
              </Button>
            </Link>
            {!isClosed && fund.permissions.canUpdateStatus ? (
              <Link href={`/funds/${fund.id}/reports#fund-closing`}>
                <Button variant="outline" size="md">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  ปิดกลุ่ม (จบทริป)
                </Button>
              </Link>
            ) : null}
          </div>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {isClosed ? (
        <Alert variant="info">
          กลุ่มนี้ปิดทริปเรียบร้อยแล้ว สามารถดูประวัติและดาวน์โหลดใบสรุปยอดได้ตลอดเวลาที่แท็บ{" "}
          <Link
            href={`/funds/${fund.id}/reports`}
            className="font-semibold underline"
          >
            สรุปยอด
          </Link>
        </Alert>
      ) : null}

      {/* Receiving Middleman Bank Account & PromptPay QR */}
      <ReceivingAccountCard
        fundId={fund.id}
        fundName={fund.name}
        bankName={fund.receivingBankName}
        accountNo={fund.receivingAccountNo}
        accountName={fund.receivingAccountName}
        defaultContributionAmount={fund.defaultContributionAmount}
        currency={fund.currency}
        canEdit={fund.permissions.canUpdateFund}
      />

      {/* Confirmed Balance Card */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#82747A]">
            ยอดเงินกองกลางคงเหลือ ({fund.currency})
          </p>
          <p className="mt-1 text-3xl font-bold text-[#382D32] tabular-nums">
            {formatCurrency(fund.confirmedBalance, fund.currency)}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">รับทั้งหมด</p>
              <p className="mt-1 font-semibold text-[#39866A] tabular-nums">
                +{formatCurrency(fund.totalConfirmedIn, fund.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">จ่ายทั้งหมด</p>
              <p className="mt-1 font-semibold text-[#C65C64] tabular-nums">
                -{formatCurrency(fund.totalConfirmedOut, fund.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">เป้าหมาย / งบประมาณ</p>
              <p className="mt-1 font-semibold text-[#382D32] tabular-nums">
                {fund.targetAmount
                  ? formatCurrency(fund.targetAmount, fund.currency)
                  : "ไม่กำหนด"}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">สมาชิก</p>
              <p className="mt-1 flex items-center gap-1 font-semibold text-[#382D32]">
                <Users className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
                {fund.memberCount} คน
              </p>
            </div>
          </div>

          {/* Budget Progress & Dates */}
          {targetNum > 0 || fund.startDate || fund.endDate ? (
            <div className="mt-4 space-y-2.5 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5">
              {targetNum > 0 ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1 font-medium text-[#382D32]">
                      <Target className="h-3.5 w-3.5 text-[#D96C91]" aria-hidden="true" />
                      ใช้จ่ายไปแล้วเทียบงบประมาณ
                    </span>
                    <span className="font-semibold text-[#382D32] tabular-nums">
                      {budgetUsedPct}% ({formatCurrency(fund.totalConfirmedOut, fund.currency)} /{" "}
                      {formatCurrency(fund.targetAmount!, fund.currency)})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#FBE8EF]">
                    <div
                      className="h-full rounded-full bg-[#D96C91] transition-all"
                      style={{ width: `${budgetUsedPct}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {fund.startDate || fund.endDate ? (
                <p className="flex items-center gap-1.5 text-xs text-[#82747A]">
                  <Calendar className="h-3.5 w-3.5 text-[#D96C91]" aria-hidden="true" />
                  ช่วงวันที่:{" "}
                  <strong className="text-[#382D32]">
                    {fund.startDate ?? "ไม่ระบุ"} – {fund.endDate ?? "ไม่ระบุ"}
                  </strong>
                </p>
              ) : null}
            </div>
          ) : null}

          {!isClosed ? (
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href={`/funds/${fund.id}/income`}>
                <Button
                  size="md"
                  className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
                >
                  <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                  รับ / อัปโหลดสลิป
                </Button>
              </Link>
              <Link href={`/funds/${fund.id}/expenses`}>
                <Button variant="danger" size="md">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  จ่าย / สแกนสลิป
                </Button>
              </Link>
              <Link href={`/funds/${fund.id}/reports`}>
                <Button variant="outline" size="md">
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  สรุปยอด
                </Button>
              </Link>
            </div>
          ) : null}

          {recentTransactions.length > 0 ? (
            <div className="mt-5 space-y-2 border-t border-[#F0E4E8] pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#82747A]">
                  รายการเคลื่อนไหวล่าสุด
                </p>
                <Link
                  href={`/funds/${fund.id}/reports`}
                  className="text-xs font-medium text-[#D96C91] hover:underline"
                >
                  ดูสรุปยอดทั้งหมด
                </Link>
              </div>
              {recentTransactions.map((tx) => (
                <Link
                  key={tx.id}
                  href={`/funds/${fund.id}/transactions/${tx.id}`}
                  className="flex items-center justify-between rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3 py-2.5 text-sm hover:border-[#D96C91]/50"
                >
                  <span className="truncate font-medium text-[#382D32]">
                    {tx.description}
                  </span>
                  <span
                    className={`shrink-0 font-bold tabular-nums ${
                      tx.type === "CONTRIBUTION"
                        ? "text-[#39866A]"
                        : tx.type === "EXPENSE"
                          ? "text-[#C65C64]"
                          : "text-[#C18A43]"
                    }`}
                  >
                    {tx.type === "CONTRIBUTION"
                      ? "+"
                      : tx.type === "EXPENSE"
                        ? "-"
                        : ""}
                    {formatCurrency(tx.amount, tx.currency)}
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Quick Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายละเอียดกลุ่มและกองกลาง</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2.5 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3.5 py-2.5">
            <span className="text-[#82747A]">เงินตั้งต้นกองกลาง</span>
            <span className="font-semibold tabular-nums">
              {formatCurrency(fund.initialAmount, fund.currency)}
            </span>
          </div>
          <div className="flex justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3.5 py-2.5">
            <span className="text-[#82747A]">เป้าหมาย / งบประมาณ</span>
            <span className="font-semibold tabular-nums">
              {fund.targetAmount
                ? formatCurrency(fund.targetAmount, fund.currency)
                : "ไม่กำหนด"}
            </span>
          </div>
          <div className="flex justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3.5 py-2.5">
            <span className="text-[#82747A]">วันที่เริ่มต้น</span>
            <span className="font-semibold">{fund.startDate ?? "ไม่ระบุ"}</span>
          </div>
          <div className="flex justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3.5 py-2.5">
            <span className="text-[#82747A]">วันที่สิ้นสุด</span>
            <span className="font-semibold">{fund.endDate ?? "ไม่ระบุ"}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
