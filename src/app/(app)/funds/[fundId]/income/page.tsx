import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownLeft, ArrowRight, RotateCcw } from "lucide-react";
import { ContributionForm } from "@/components/financial/contribution-form";
import { PendingContributionsList } from "@/components/financial/pending-contributions-list";
import { ReceivingAccountCard } from "@/components/funds/receiving-account-card";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import { formatCurrency, FUND_STATUS_LABELS } from "@/lib/formatters";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
import { getFundNavItems } from "@/lib/section-nav";
import { formatDateTime } from "@/lib/utils";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createContributionsService } from "@/modules/contributions/contributions.service";
import { createFundsService } from "@/modules/funds/funds.service";
import { createLedgerService } from "@/modules/ledger/ledger.service";
import {
  PERMISSIONS,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";

export const metadata: Metadata = {
  title: "รับเข้ากองกลาง",
};

export const dynamic = "force-dynamic";

export default async function FundIncomePage({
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

  const [transactions, contributions] = await Promise.all([
    createLedgerService().listFundTransactions(user.id, fundId),
    createContributionsService().listContributions(user.id, fundId),
  ]);

  const incomeTransactions = transactions.filter(
    (t) => t.type === "CONTRIBUTION" || (t.type === "REVERSAL" && t.description.includes("เงิน"))
  );

  const navItems = getFundNavItems(
    fundId,
    roleHasPermission(fund.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  const isClosed = fund.status === "CLOSED" || fund.status === "ARCHIVED";

  const targetPerMemberMinor =
    fund.defaultContributionAmount && Number(fund.defaultContributionAmount) > 0
      ? toMinorUnits(fund.defaultContributionAmount)
      : BigInt(0);

  const paidByMemberMinor = new Map<string, bigint>();
  for (const c of contributions) {
    if (c.status === "CONFIRMED") {
      const prev = paidByMemberMinor.get(c.contributorUserId) ?? BigInt(0);
      paidByMemberMinor.set(
        c.contributorUserId,
        prev + toMinorUnits(c.amount)
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#382D32]">
              รับ — {fund.name}
            </h1>
            <Badge variant={isClosed ? "neutral" : "success"}>
              {FUND_STATUS_LABELS[fund.status] ?? fund.status}
            </Badge>
          </div>
        </div>
        <SectionSubNav items={navItems} />
      </div>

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

      {/* Per-Member Contribution Tracker (when creator sets default contribution amount) */}
      {targetPerMemberMinor > BigInt(0) && fund.members.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              สถานะการโอนสมทบของสมาชิก (คนละ{" "}
              {formatCurrency(fund.defaultContributionAmount!, fund.currency)})
            </CardTitle>
            <CardDescription>
              คำนวณจากยอดรับที่ยืนยันแล้วของสมาชิกแต่ละคน
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {fund.members.map((m) => {
              const paidMinor = paidByMemberMinor.get(m.userId) ?? BigInt(0);
              const remainingMinor =
                targetPerMemberMinor > paidMinor
                  ? targetPerMemberMinor - paidMinor
                  : BigInt(0);
              const isComplete = remainingMinor === BigInt(0);
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#382D32]">
                      {m.displayName}
                    </p>
                    <p className="text-xs text-[#82747A] tabular-nums">
                      โอนแล้ว {formatCurrency(fromMinorUnits(paidMinor), fund.currency)}
                    </p>
                  </div>
                  <Badge variant={isComplete ? "success" : "warning"}>
                    {isComplete
                      ? "ครบแล้ว"
                      : `ค้าง ${formatCurrency(fromMinorUnits(remainingMinor), fund.currency)}`}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">ยอดรับยืนยันแล้วทั้งหมด</p>
            <p className="mt-1 text-2xl font-bold text-[#39866A] tabular-nums">
              +{formatCurrency(fund.totalConfirmedIn, fund.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">ยอดคงเหลือกองกลาง</p>
            <p className="mt-1 text-2xl font-bold text-[#382D32] tabular-nums">
              {formatCurrency(fund.confirmedBalance, fund.currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending transfer slips */}
      <PendingContributionsList
        fundId={fund.id}
        items={contributions}
        currentUserId={user.id}
        canConfirm={fund.permissions.canRecordContribution}
      />

      {/* Money In Form with Slip Scanner */}
      {isClosed ? (
        <Alert variant="warning">
          กลุ่มนี้ปิดทริปแล้ว ไม่สามารถบันทึกรายการเงินเข้าเพิ่มเติมได้
        </Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowDownLeft
                className="h-4 w-4 text-[#39866A]"
                aria-hidden="true"
              />
              {fund.permissions.canRecordContribution
                ? "บันทึกรับเข้ากองกลาง"
                : "แจ้งโอนเข้ากองกลาง"}
            </CardTitle>
            <CardDescription>
              อัปโหลดสลิปเพื่อตรวจสอบบัญชีผู้รับและดึงจำนวนเงินอัตโนมัติ หรือกรอกยอดด้วยตนเอง
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContributionForm
              fundId={fund.id}
              members={fund.members}
              currentUserId={user.id}
              canDirectConfirm={fund.permissions.canRecordContribution}
              defaultContributionAmount={fund.defaultContributionAmount}
            />
          </CardContent>
        </Card>
      )}

      {/* Income History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#382D32]">
          ประวัติรายการรับที่ยืนยันแล้ว ({incomeTransactions.length})
        </h2>

        {incomeTransactions.length === 0 ? (
          <StateView
            kind="empty"
            title="ยังไม่มีรายการรับ"
            description="อัปโหลดสลิปหรือบันทึกรับเข้ากองกลางรายการแรกจากแบบฟอร์มด้านบน"
          />
        ) : (
          <div className="space-y-2.5">
            {incomeTransactions.map((tx) => (
              <Link
                key={tx.id}
                href={`/funds/${fund.id}/transactions/${tx.id}`}
                className="block group"
              >
                <Card className="transition-colors group-hover:border-[#D96C91]/50">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#39866A]/10 text-[#39866A]">
                        {tx.type === "REVERSAL" ? (
                          <RotateCcw className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate font-semibold text-[#382D32] group-hover:text-[#D96C91]">
                            {tx.description}
                          </p>
                          {tx.isReversed ? (
                            <Badge variant="neutral">กลับรายการแล้ว</Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#82747A]">
                          {tx.referenceNumber} · โดย {tx.postedByName} ·{" "}
                          {formatDateTime(tx.postedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-bold text-[#39866A] tabular-nums">
                        +{formatCurrency(tx.amount, tx.currency)}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 text-[#82747A] group-hover:text-[#D96C91]"
                        aria-hidden="true"
                      />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
