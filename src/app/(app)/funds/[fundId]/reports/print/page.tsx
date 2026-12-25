import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PrintReportButton } from "@/components/reports/print-report-button";
import { Button } from "@/components/ui/button";
import {
  formatCurrency,
  formatDateTimeTH,
  FUND_STATUS_LABELS,
} from "@/lib/formatters";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createReportsService } from "@/modules/reports/reports.service";
import { reportQuerySchema } from "@/modules/reports/reports.validation";

export const metadata: Metadata = {
  title: "ใบสรุปรายงาน / ปิดกองทุน (PDF)",
};

export const dynamic = "force-dynamic";

export default async function FundReportPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ fundId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await requirePageUser();
  const [{ fundId }, sp] = await Promise.all([params, searchParams]);

  const parsedRange = reportQuerySchema.safeParse({
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
  });
  const range = parsedRange.success
    ? parsedRange.data
    : { from: undefined, to: undefined };

  let report;
  try {
    report = await createReportsService().getFundReport(user.id, fundId, range);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/funds/${fundId}/reports`}>
          <Button variant="outline" size="md">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            กลับหน้ารายงาน
          </Button>
        </Link>
        <PrintReportButton />
      </div>

      {/* Print-ready statement */}
      <article className="space-y-6 rounded-2xl border border-[#F0E4E8] bg-white p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="border-b border-[#F0E4E8] pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D96C91]">
            KongKlang (กองกลาง) —{" "}
            {report.closing ? "รายงานสรุปปิดกองทุน" : "รายงานสรุปการเงินกองกลาง"}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#382D32]">
            {report.fund.name} ({report.fund.code})
          </h1>
          <p className="mt-1 text-sm text-[#82747A]">
            กลุ่ม/องค์กร: {report.fund.organizationName} · สถานะ:{" "}
            {FUND_STATUS_LABELS[report.fund.status] ?? report.fund.status} ·
            ช่วงรายงาน:{" "}
            {report.range.from || report.range.to
              ? `${report.range.from ?? "เริ่มต้น"} ถึง ${report.range.to ?? "ปัจจุบัน"}`
              : "ทั้งหมด"}
          </p>
          <p className="mt-0.5 text-xs text-[#82747A]">
            ออกรายงานเมื่อ: {formatDateTimeTH(report.generatedAt)}
          </p>
        </header>

        {/* Summary Numbers */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">ยอดคงเหลือ Ledger</p>
            <p className="mt-1 text-lg font-bold text-[#382D32] tabular-nums">
              {formatCurrency(
                report.summary.confirmedBalance,
                report.fund.currency
              )}
            </p>
          </div>
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">เงินเข้ายืนยันแล้ว</p>
            <p className="mt-1 text-lg font-bold text-[#39866A] tabular-nums">
              +{formatCurrency(report.summary.periodIn, report.fund.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">เงินออกยืนยันแล้ว</p>
            <p className="mt-1 text-lg font-bold text-[#C65C64] tabular-nums">
              -{formatCurrency(report.summary.periodOut, report.fund.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">ยอดค้างชำระระหว่างสมาชิก</p>
            <p className="mt-1 text-lg font-bold text-[#C18A43] tabular-nums">
              {formatCurrency(
                report.settlements.totalUnsettledAmount,
                report.fund.currency
              )}
            </p>
          </div>
        </section>

        {/* Closing Reconciliation Block if Closed */}
        {report.closing ? (
          <section className="rounded-xl border border-[#39866A]/40 bg-[#39866A]/5 p-4 space-y-2">
            <h2 className="text-sm font-bold text-[#39866A]">
              ข้อมูลการปิดกองทุนและกระทบยอดเงินจริง
            </h2>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-[#82747A]">ยอดบัญชี Ledger:</span>{" "}
                <strong>
                  {formatCurrency(
                    report.closing.ledgerBalance,
                    report.fund.currency
                  )}
                </strong>
              </div>
              <div>
                <span className="text-[#82747A]">ยอดเงินจริง:</span>{" "}
                <strong>
                  {formatCurrency(
                    report.closing.actualCashBalance,
                    report.fund.currency
                  )}
                </strong>
              </div>
              <div>
                <span className="text-[#82747A]">ส่วนต่าง:</span>{" "}
                <strong>
                  {formatCurrency(
                    report.closing.varianceAmount,
                    report.fund.currency
                  )}
                </strong>
              </div>
            </div>
            <p className="text-xs text-[#82747A]">
              ปิดโดย {report.closing.closedByName} เมื่อ{" "}
              {formatDateTimeTH(report.closing.closedAt)}
              {report.closing.reconciliationNote
                ? ` · หมายเหตุ: ${report.closing.reconciliationNote}`
                : ""}
            </p>
          </section>
        ) : null}

        {/* Category Breakdown */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#382D32]">
            สรุปรายจ่ายแยกตามหมวดหมู่
          </h2>
          {report.byCategory.length === 0 ? (
            <p className="text-xs text-[#82747A]">ไม่มีรายการรายจ่าย</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F0E4E8] text-[#82747A]">
                    <th className="py-2 pr-3">หมวดหมู่</th>
                    <th className="py-2 pr-3 text-right">จำนวนรายการ</th>
                    <th className="py-2 pr-3 text-right">ยอดรวม</th>
                    <th className="py-2 text-right">สัดส่วน</th>
                  </tr>
                </thead>
                <tbody>
                  {report.byCategory.map((c) => (
                    <tr key={c.categoryId} className="border-b border-[#F0E4E8]/60">
                      <td className="py-2 pr-3 font-medium">{c.categoryName}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {c.count}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {formatCurrency(c.totalAmount, report.fund.currency)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {c.percentOfExpenses}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Member Breakdown */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#382D32]">สรุปแยกสมาชิก</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#F0E4E8] text-[#82747A]">
                  <th className="py-2 pr-3">สมาชิก</th>
                  <th className="py-2 pr-3 text-right">สมทบเข้ากองทุน</th>
                  <th className="py-2 pr-3 text-right">สำรองจ่าย</th>
                  <th className="py-2 pr-3 text-right">ส่วนแบ่ง</th>
                  <th className="py-2 text-right">สุทธิระหว่างสมาชิก</th>
                </tr>
              </thead>
              <tbody>
                {report.byMember.map((m) => (
                  <tr key={m.userId} className="border-b border-[#F0E4E8]/60">
                    <td className="py-2 pr-3 font-medium">{m.displayName}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {formatCurrency(m.contributedAmount, report.fund.currency)}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {formatCurrency(m.outOfPocketAmount, report.fund.currency)}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {formatCurrency(m.shareAmount, report.fund.currency)}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {formatCurrency(
                        m.netSettlementBalance,
                        report.fund.currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Transactions Table */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#382D32]">
            รายการธุรกรรมที่ยืนยันแล้ว ({report.transactions.length})
          </h2>
          {report.transactions.length === 0 ? (
            <p className="text-xs text-[#82747A]">ไม่มีรายการธุรกรรม</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F0E4E8] text-[#82747A]">
                    <th className="py-2 pr-3">เลขอ้างอิง</th>
                    <th className="py-2 pr-3">วันที่</th>
                    <th className="py-2 pr-3">รายละเอียด</th>
                    <th className="py-2 text-right">จำนวนเงิน</th>
                  </tr>
                </thead>
                <tbody>
                  {report.transactions.map((t) => (
                    <tr key={t.id} className="border-b border-[#F0E4E8]/60">
                      <td className="py-2 pr-3 font-mono">{t.referenceNumber}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {formatDateTimeTH(t.occurredAt)}
                      </td>
                      <td className="py-2 pr-3">{t.description}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">
                        {t.type === "CONTRIBUTION"
                          ? "+"
                          : t.type === "EXPENSE"
                            ? "-"
                            : ""}
                        {formatCurrency(t.amount, t.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
