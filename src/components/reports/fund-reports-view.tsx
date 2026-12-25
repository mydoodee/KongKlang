"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  PieChart,
  Printer,
  Scale,
  TrendingUp,
  Users,
} from "lucide-react";
import { FundClosingPanel } from "@/components/reports/fund-closing-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDateTimeTH } from "@/lib/formatters";
import type { FundClosingChecklistDTO } from "@/modules/reports/closing.service";
import type { FundReportDTO } from "@/modules/reports/reports.service";

interface FundReportsViewProps {
  report: FundReportDTO;
  closingChecklist: FundClosingChecklistDTO;
}

export function FundReportsView({
  report,
  closingChecklist,
}: FundReportsViewProps) {
  const router = useRouter();
  const [from, setFrom] = React.useState(report.range.from ?? "");
  const [to, setTo] = React.useState(report.range.to ?? "");

  const queryParams = new URLSearchParams();
  if (from) queryParams.set("from", from);
  if (to) queryParams.set("to", to);
  const qs = queryParams.toString();

  const csvUrl = `/api/v1/funds/${report.fund.id}/reports/export?format=csv${qs ? `&${qs}` : ""}`;
  const xlsxUrl = `/api/v1/funds/${report.fund.id}/reports/export?format=xlsx${qs ? `&${qs}` : ""}`;
  const printUrl = `/funds/${report.fund.id}/reports/print${qs ? `?${qs}` : ""}`;

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/funds/${report.fund.id}/reports${qs ? `?${qs}` : ""}`);
  }

  function handleResetRange() {
    setFrom("");
    setTo("");
    router.push(`/funds/${report.fund.id}/reports`);
  }

  const maxPeriodValue = React.useMemo(() => {
    let max = 1;
    for (const p of report.byPeriod) {
      const i = Math.abs(Number(p.inAmount));
      const o = Math.abs(Number(p.outAmount));
      if (i > max) max = i;
      if (o > max) max = o;
    }
    return max;
  }, [report.byPeriod]);

  return (
    <div className="space-y-6">
      {/* Date Filter + Export Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            ตัวกรองช่วงเวลาและส่งออกรายงาน
          </CardTitle>
          <CardDescription>
            ยอดเงินทั้งหมดคำนวณจากรายการที่ยืนยันแล้ว (POSTED Ledger)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleFilterSubmit}
            className="grid gap-3 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <Label htmlFor="report-from">ตั้งแต่วันที่</Label>
              <Input
                id="report-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="report-to">ถึงวันที่</Label>
              <Input
                id="report-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="lg" className="flex-1">
                ดูรายงาน
              </Button>
              {from || to ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleResetRange}
                >
                  ล้าง
                </Button>
              ) : null}
            </div>
          </form>

          <div className="flex flex-wrap gap-2 border-t border-[#F0E4E8] pt-4">
            <a href={csvUrl} download>
              <Button variant="secondary" size="md">
                <Download className="h-4 w-4" aria-hidden="true" />
                ส่งออก CSV
              </Button>
            </a>
            <a href={xlsxUrl} download>
              <Button variant="secondary" size="md">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                ส่งออก Excel (.xlsx)
              </Button>
            </a>
            <Link href={printUrl}>
              <Button variant="outline" size="md">
                <Printer className="h-4 w-4" aria-hidden="true" />
                พิมพ์ / บันทึก PDF
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">ยอดคงเหลือยืนยันแล้ว</p>
            <p className="mt-1 text-xl font-bold text-[#382D32] tabular-nums">
              {formatCurrency(
                report.summary.confirmedBalance,
                report.fund.currency
              )}
            </p>
            <p className="mt-1 text-[11px] text-[#82747A]">ยอดสะสมทั้งหมด</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">เงินเข้า (ช่วงที่เลือก)</p>
            <p className="mt-1 text-xl font-bold text-[#39866A] tabular-nums">
              +{formatCurrency(report.summary.periodIn, report.fund.currency)}
            </p>
            <p className="mt-1 text-[11px] text-[#82747A]">
              สะสม +{formatCurrency(report.summary.totalConfirmedIn, report.fund.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">เงินออก (ช่วงที่เลือก)</p>
            <p className="mt-1 text-xl font-bold text-[#C65C64] tabular-nums">
              -{formatCurrency(report.summary.periodOut, report.fund.currency)}
            </p>
            <p className="mt-1 text-[11px] text-[#82747A]">
              สะสม -{formatCurrency(report.summary.totalConfirmedOut, report.fund.currency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">ยอดค้างชำระระหว่างสมาชิก</p>
            <p className="mt-1 text-xl font-bold text-[#C18A43] tabular-nums">
              {formatCurrency(
                report.settlements.totalUnsettledAmount,
                report.fund.currency
              )}
            </p>
            <p className="mt-1 text-[11px] text-[#82747A]">
              รออนุมัติ {report.summary.pendingExpenseCount} · รอยืนยัน{" "}
              {report.summary.pendingContributionCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown & Period Trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PieChart className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              รายงานแยกหมวดรายจ่าย
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.byCategory.length === 0 ? (
              <p className="text-sm text-[#82747A]">
                ยังไม่มีรายจ่ายที่ยืนยันแล้วในช่วงเวลานี้
              </p>
            ) : (
              report.byCategory.map((cat) => (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-medium text-[#382D32]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.categoryName}{" "}
                      <span className="text-xs text-[#82747A]">
                        ({cat.count} รายการ)
                      </span>
                    </span>
                    <span className="font-semibold text-[#382D32] tabular-nums">
                      {formatCurrency(cat.totalAmount, report.fund.currency)}{" "}
                      <span className="text-xs font-normal text-[#82747A]">
                        ({cat.percentOfExpenses}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#FBE8EF]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(2, cat.percentOfExpenses))}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              รายงานตามช่วงเวลา (รายวัน)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.byPeriod.length === 0 ? (
              <p className="text-sm text-[#82747A]">
                ยังไม่มีธุรกรรมในช่วงเวลาที่เลือก
              </p>
            ) : (
              report.byPeriod.slice(-10).map((point) => {
                const inPct = Math.round(
                  (Math.abs(Number(point.inAmount)) / maxPeriodValue) * 100
                );
                const outPct = Math.round(
                  (Math.abs(Number(point.outAmount)) / maxPeriodValue) * 100
                );
                return (
                  <div
                    key={point.periodKey}
                    className="space-y-1 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#382D32] tabular-nums">
                        {point.label}
                      </span>
                      <span className="text-[#82747A] tabular-nums">
                        เข้า{" "}
                        <strong className="text-[#39866A]">
                          +{formatCurrency(point.inAmount, report.fund.currency)}
                        </strong>{" "}
                        · ออก{" "}
                        <strong className="text-[#C65C64]">
                          -{formatCurrency(point.outAmount, report.fund.currency)}
                        </strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#39866A]/15">
                        <div
                          className="h-full rounded-full bg-[#39866A]"
                          style={{ width: `${inPct}%` }}
                        />
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#C65C64]/15">
                        <div
                          className="h-full rounded-full bg-[#C65C64]"
                          style={{ width: `${outPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Member Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            รายงานแยกสมาชิก ({report.byMember.length} คน)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {report.byMember.length === 0 ? (
            <p className="text-sm text-[#82747A]">ยังไม่มีข้อมูลสมาชิก</p>
          ) : (
            <div className="space-y-3">
              {report.byMember.map((m) => (
                <div
                  key={m.userId}
                  className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#382D32]">
                      {m.displayName}
                    </p>
                    <Badge
                      variant={
                        Number(m.netSettlementBalance) > 0
                          ? "success"
                          : Number(m.netSettlementBalance) < 0
                            ? "warning"
                            : "neutral"
                      }
                    >
                      สุทธิระหว่างสมาชิก:{" "}
                      {formatCurrency(
                        m.netSettlementBalance,
                        report.fund.currency
                      )}
                    </Badge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-[#82747A]">สมทบเข้ากองทุน</span>
                      <p className="font-semibold text-[#39866A] tabular-nums">
                        {formatCurrency(
                          m.contributedAmount,
                          report.fund.currency
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#82747A]">จ่ายจากกองทุน</span>
                      <p className="font-semibold text-[#382D32] tabular-nums">
                        {formatCurrency(
                          m.fundExpenseAmount,
                          report.fund.currency
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#82747A]">สำรองจ่ายส่วนตัว</span>
                      <p className="font-semibold text-[#382D32] tabular-nums">
                        {formatCurrency(
                          m.outOfPocketAmount,
                          report.fund.currency
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#82747A]">ส่วนแบ่งที่ต้องจ่าย</span>
                      <p className="font-semibold text-[#C65C64] tabular-nums">
                        {formatCurrency(m.shareAmount, report.fund.currency)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Approvals + Shared Expense Settlements */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-[#C18A43]" aria-hidden="true" />
              รายการรออนุมัติ / รอยืนยัน ({report.pendingItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.pendingItems.length === 0 ? (
              <p className="text-sm text-[#39866A]">
                ไม่มีรายการรออนุมัติหรือรอยืนยันค้างอยู่
              </p>
            ) : (
              report.pendingItems.map((item) => (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="warning">
                        {item.kind === "EXPENSE" ? "รายจ่ายรออนุมัติ" : "เงินเข้ารอยืนยัน"}
                      </Badge>
                      <span className="truncate text-sm font-medium text-[#382D32]">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#82747A]">
                      โดย {item.actorName} · {formatDateTimeTH(item.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-[#382D32] tabular-nums">
                    {formatCurrency(item.amount, item.currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Scale className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              สรุปการหารค่าใช้จ่ายและยอดต้องโอนเคลียร์
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.settlements.suggestedTransfers.length === 0 ? (
              <p className="text-sm text-[#39866A]">
                ไม่มียอดค้างชำระระหว่างสมาชิก
              </p>
            ) : (
              report.settlements.suggestedTransfers.map((tr, idx) => (
                <div
                  key={`${tr.fromUserId}-${tr.toUserId}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3 text-sm"
                >
                  <span className="text-[#382D32]">
                    <strong>{tr.fromName}</strong> → <strong>{tr.toName}</strong>
                  </span>
                  <span className="font-bold text-[#D96C91] tabular-nums">
                    {formatCurrency(tr.amount, tr.currency)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Posted Transactions Snapshot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            รายการธุรกรรมที่ยืนยันแล้วในช่วงรายงาน ({report.transactions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {report.transactions.length === 0 ? (
            <p className="text-sm text-[#82747A]">
              ไม่มีรายการธุรกรรมที่ยืนยันแล้วในช่วงเวลานี้
            </p>
          ) : (
            report.transactions.slice(0, 20).map((tx) => (
              <Link
                key={tx.id}
                href={`/funds/${report.fund.id}/transactions/${tx.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#F0E4E8] p-3 transition-colors hover:border-[#D96C91]/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#382D32]">
                    {tx.description}
                  </p>
                  <p className="text-xs text-[#82747A]">
                    {tx.referenceNumber} · {formatDateTimeTH(tx.occurredAt)} ·{" "}
                    {tx.postedByName}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    tx.type === "CONTRIBUTION"
                      ? "text-[#39866A]"
                      : tx.type === "EXPENSE"
                        ? "text-[#C65C64]"
                        : "text-[#82747A]"
                  }`}
                >
                  {tx.type === "CONTRIBUTION" ? "+" : tx.type === "EXPENSE" ? "-" : ""}
                  {formatCurrency(tx.amount, tx.currency)}
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {/* 7-Step Fund Closing Section */}
      <FundClosingPanel checklist={closingChecklist} />
    </div>
  );
}
