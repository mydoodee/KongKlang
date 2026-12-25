import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react";
import { ContributionForm } from "@/components/financial/contribution-form";
import { ExpenseForm } from "@/components/financial/expense-form";
import { PendingContributionsList } from "@/components/financial/pending-contributions-list";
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
import { formatCurrency } from "@/lib/formatters";
import { formatDateTime } from "@/lib/utils";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createContributionsService } from "@/modules/contributions/contributions.service";
import { createExpensesService } from "@/modules/expenses/expenses.service";
import { createFundsService } from "@/modules/funds/funds.service";
import { createLedgerService } from "@/modules/ledger/ledger.service";

export const metadata: Metadata = {
  title: "รายการเงินเข้า–ออก",
};

export const dynamic = "force-dynamic";

export default async function FundTransactionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ fundId: string }>;
  searchParams: Promise<{ action?: string }>;
}) {
  const user = await requirePageUser();
  const { fundId } = await params;
  const query = await searchParams;
  const preferredAction = query.action === "out" ? "out" : "in";

  let fund;
  try {
    fund = await createFundsService().getFundDetail(user.id, fundId);
  } catch {
    notFound();
  }

  const [transactions, contributions, expenses, categories] = await Promise.all([
    createLedgerService().listFundTransactions(user.id, fundId),
    createContributionsService().listContributions(user.id, fundId),
    createExpensesService().listExpenses(user.id, fundId),
    createExpensesService().listCategories(user.id, fundId),
  ]);

  const pendingExpenses = expenses.filter(
    (e) => e.status === "PENDING_APPROVAL" || e.status === "SUBMITTED"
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
            รายการเงิน: {fund.name}
          </h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {/* Live Ledger Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">ยอดคงเหลือยืนยันแล้ว</p>
            <p className="mt-1 text-2xl font-bold text-[#382D32] tabular-nums">
              {formatCurrency(fund.confirmedBalance, fund.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">เงินเข้ายืนยันแล้ว</p>
            <p className="mt-1 text-xl font-bold text-[#39866A] tabular-nums">
              +{formatCurrency(fund.totalConfirmedIn, fund.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">เงินออกยืนยันแล้ว</p>
            <p className="mt-1 text-xl font-bold text-[#C65C64] tabular-nums">
              -{formatCurrency(fund.totalConfirmedOut, fund.currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Contributions (Never included in confirmed balance) */}
      <PendingContributionsList
        fundId={fund.id}
        items={contributions}
        currentUserId={user.id}
        canConfirm={fund.permissions.canRecordContribution}
      />

      {/* Pending Approval Expenses */}
      {pendingExpenses.length > 0 ? (
        <Card className="border-[#C18A43]/35">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-base">
              <span>รายจ่ายรออนุมัติ ({pendingExpenses.length})</span>
              <Badge variant="warning">ยังไม่หักยอดยืนยัน</Badge>
            </CardTitle>
            <CardDescription>
              รายการที่เกินวงเงินตามนโยบายกองทุน (Workflow การอนุมัติหลายคนจะเปิดเต็มรูปแบบใน Phase 3)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingExpenses.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5"
              >
                <div>
                  <p className="font-semibold text-[#382D32]">
                    {exp.description}
                  </p>
                  <p className="text-xs text-[#82747A]">
                    หมวด {exp.categoryName} · จ่ายโดย {exp.paidByName}
                  </p>
                </div>
                <p className="font-bold text-[#C65C64] tabular-nums">
                  -{formatCurrency(exp.amount, exp.currency)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Forms: Money In & Money Out */}
      {fund.status === "ACTIVE" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card
            className={
              preferredAction === "in" ? "ring-2 ring-[#39866A]/25" : undefined
            }
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#39866A]">
                <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
                {fund.permissions.canRecordContribution
                  ? "บันทึกเงินเข้า / รับเงินสมทบ"
                  : "แจ้งโอนเงินเข้ากองกลาง"}
              </CardTitle>
              <CardDescription>
                {fund.permissions.canRecordContribution
                  ? "ลงบัญชีคู่ (Debit เงินสด / Credit เงินสมทบ) ภายใน Transaction เดียว"
                  : "ส่งคำขอแจ้งโอนพร้อมสลิปเพื่อให้ผู้จัดการกองทุนตรวจสอบและยืนยัน"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ContributionForm
                fundId={fund.id}
                members={fund.members}
                currentUserId={user.id}
                canDirectConfirm={fund.permissions.canRecordContribution}
              />
            </CardContent>
          </Card>

          <Card
            className={
              preferredAction === "out"
                ? "ring-2 ring-[#C65C64]/25"
                : undefined
            }
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#C65C64]">
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                {fund.permissions.canRecordExpense
                  ? "บันทึกรายจ่าย / หารค่าใช้จ่าย"
                  : "บันทึกรายจ่ายสำรองจ่าย (หารร่วม)"}
              </CardTitle>
              <CardDescription>
                {fund.permissions.canRecordExpense
                  ? "เลือกจ่ายจากกองกลางหรือสมาชิกสำรองจ่าย และกำหนดการหารค่าใช้จ่ายได้"
                  : "บันทึกค่าใช้จ่ายที่คุณสำรองจ่ายเองเพื่อให้ระบบคำนวณส่วนแบ่งและยอดคืน"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ExpenseForm
                fundId={fund.id}
                categories={categories}
                members={fund.members}
                currentUserId={user.id}
                canRecordFundMoney={fund.permissions.canRecordExpense}
                defaultFundingSource={
                  fund.mode === "SHARED_EXPENSE" ? "OUT_OF_POCKET" : "FUND_MONEY"
                }
              />
            </CardContent>
          </Card>
        </div>
      ) : (
        <Alert variant="warning">
          กองทุนนี้อยู่ในสถานะ {fund.status} จึงไม่สามารถบันทึกรายการใหม่ได้
        </Alert>
      )}

      {/* Posted Ledger Transactions History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#382D32]">
          ประวัติรายการที่ลงบัญชีแล้ว ({transactions.length})
        </h2>

        {transactions.length === 0 ? (
          <StateView
            kind="empty"
            title="ยังไม่มีรายการธุรกรรมที่ยืนยันในกองทุนนี้"
            description="บันทึกเงินเข้าหรือรายจ่ายด้านบนเพื่อเริ่มเดินบัญชีแบบ Double-entry"
          />
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => {
              const isIn = tx.type === "CONTRIBUTION";
              const isReversal = tx.type === "REVERSAL";
              return (
                <Link
                  key={tx.id}
                  href={`/funds/${fund.id}/transactions/${tx.id}`}
                  className="block group"
                >
                  <Card className="transition-colors group-hover:border-[#D96C91]/50">
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isReversal
                              ? "bg-[#C18A43]/15 text-[#C18A43]"
                              : isIn
                                ? "bg-[#39866A]/12 text-[#39866A]"
                                : "bg-[#C65C64]/12 text-[#C65C64]"
                          }`}
                        >
                          {isReversal ? (
                            <RotateCcw className="h-5 w-5" aria-hidden="true" />
                          ) : isIn ? (
                            <ArrowDownLeft
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowUpRight
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-semibold text-[#382D32] group-hover:text-[#D96C91]">
                              {tx.description}
                            </p>
                            {tx.isReversed ? (
                              <Badge variant="warning">ถูกกลับรายการแล้ว</Badge>
                            ) : null}
                            {isReversal ? (
                              <Badge variant="info">Reversal</Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-[#82747A]">
                            {tx.referenceNumber} · โดย {tx.postedByName} ·{" "}
                            {formatDateTime(tx.postedAt, "th", user.timezone)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`text-base font-bold tabular-nums ${
                            isReversal
                              ? "text-[#C18A43]"
                              : isIn
                                ? "text-[#39866A]"
                                : "text-[#C65C64]"
                          }`}
                        >
                          {isReversal ? "" : isIn ? "+" : "-"}
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                        <ArrowRight
                          className="h-4 w-4 text-[#82747A] group-hover:text-[#D96C91]"
                          aria-hidden="true"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
