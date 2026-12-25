import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight, Split } from "lucide-react";
import { ExpenseForm } from "@/components/financial/expense-form";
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
import { getFundNavItems } from "@/lib/section-nav";
import { formatDateTime } from "@/lib/utils";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createExpensesService } from "@/modules/expenses/expenses.service";
import { createFundsService } from "@/modules/funds/funds.service";
import {
  PERMISSIONS,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";

export const metadata: Metadata = {
  title: "เงินออก / บันทึกจ่าย",
};

export const dynamic = "force-dynamic";

export default async function FundExpensesPage({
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

  const [expenses, categories] = await Promise.all([
    createExpensesService().listExpenses(user.id, fundId),
    createExpensesService().listCategories(user.id, fundId),
  ]);

  const navItems = getFundNavItems(
    fundId,
    roleHasPermission(fund.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  const isClosed = fund.status === "CLOSED" || fund.status === "ARCHIVED";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#382D32]">
              เงินออก — {fund.name}
            </h1>
            <Badge variant={isClosed ? "neutral" : "success"}>
              {FUND_STATUS_LABELS[fund.status] ?? fund.status}
            </Badge>
          </div>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">เงินออกกองกลางทั้งหมด</p>
            <p className="mt-1 text-2xl font-bold text-[#C65C64] tabular-nums">
              -{formatCurrency(fund.totalConfirmedOut, fund.currency)}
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

      {/* Money Out Form with Slip Auto-Fill */}
      {isClosed ? (
        <Alert variant="warning">
          กลุ่มนี้ปิดทริปแล้ว ไม่สามารถบันทึกรายจ่ายเพิ่มเติมได้
        </Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowUpRight
                className="h-4 w-4 text-[#C65C64]"
                aria-hidden="true"
              />
              บันทึกรายจ่าย / ค่าใช้จ่ายร่วม
            </CardTitle>
            <CardDescription>
              อัปโหลดสลิปโอนจ่ายหรือใบเสร็จเพื่อดึงจำนวนเงินลงบันทึกจ่ายได้ทันที
              รองรับทั้งจ่ายจากเงินกองกลางและสำรองจ่ายหารเพื่อน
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
                fund.permissions.canRecordExpense
                  ? "FUND_MONEY"
                  : "OUT_OF_POCKET"
              }
            />
          </CardContent>
        </Card>
      )}

      {/* Expense History */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#382D32]">
          ประวัติรายการจ่าย ({expenses.length})
        </h2>

        {expenses.length === 0 ? (
          <StateView
            kind="empty"
            title="ยังไม่มีรายการเงินออก"
            description="อัปโหลดสลิปหรือบันทึกรายจ่ายรายการแรกจากแบบฟอร์มด้านบน"
          />
        ) : (
          <div className="space-y-2.5">
            {expenses.map((exp) => {
              const cardInner = (
                <Card className="transition-colors hover:border-[#D96C91]/50">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          exp.fundingSource === "OUT_OF_POCKET"
                            ? "bg-[#FBE8EF] text-[#D96C91]"
                            : "bg-[#C65C64]/10 text-[#C65C64]"
                        }`}
                      >
                        {exp.fundingSource === "OUT_OF_POCKET" ? (
                          <Split className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate font-semibold text-[#382D32]">
                            {exp.description}
                          </p>
                          <Badge variant="neutral">{exp.categoryName}</Badge>
                          {exp.fundingSource === "OUT_OF_POCKET" ? (
                            <Badge variant="primary">สำรองจ่ายหารเพื่อน</Badge>
                          ) : null}
                          {exp.status === "PENDING_APPROVAL" ? (
                            <Badge variant="warning">รออนุมัติ</Badge>
                          ) : exp.status === "REJECTED" ? (
                            <Badge variant="danger">ถูกปฏิเสธ</Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#82747A]">
                          จ่ายโดย {exp.paidByName}
                          {exp.vendorName ? ` · ${exp.vendorName}` : ""} ·{" "}
                          {formatDateTime(exp.incurredAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-bold text-[#C65C64] tabular-nums">
                        -{formatCurrency(exp.amount, exp.currency)}
                      </span>
                      {exp.transactionId ? (
                        <ArrowRight
                          className="h-4 w-4 text-[#82747A]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );

              return exp.transactionId ? (
                <Link
                  key={exp.id}
                  href={`/funds/${fund.id}/transactions/${exp.transactionId}`}
                  className="block"
                >
                  {cardInner}
                </Link>
              ) : (
                <div key={exp.id}>{cardInner}</div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
