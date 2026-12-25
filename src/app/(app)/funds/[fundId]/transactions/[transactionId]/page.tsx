import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, FileText, RotateCcw } from "lucide-react";
import { ReversalForm } from "@/components/financial/reversal-form";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import { formatDateTime } from "@/lib/utils";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createLedgerService } from "@/modules/ledger/ledger.service";

export const metadata: Metadata = {
  title: "รายละเอียดธุรกรรม",
};

export const dynamic = "force-dynamic";

export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ fundId: string; transactionId: string }>;
}) {
  const user = await requirePageUser();
  const { fundId, transactionId } = await params;

  let tx;
  try {
    tx = await createLedgerService().getTransactionDetail(
      user.id,
      fundId,
      transactionId
    );
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href={`/funds/${fundId}/transactions`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#82747A] hover:text-[#382D32]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้ารายการเงิน
      </Link>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{tx.referenceNumber}</Badge>
            <Badge
              variant={
                tx.type === "CONTRIBUTION"
                  ? "success"
                  : tx.type === "EXPENSE"
                    ? "danger"
                    : "warning"
              }
            >
              {tx.type}
            </Badge>
            {tx.isReversed ? (
              <Badge variant="warning">ถูกกลับรายการแล้ว</Badge>
            ) : null}
          </div>
          <CardTitle className="mt-2 text-xl">{tx.description}</CardTitle>
          <CardDescription>
            บันทึกโดย {tx.postedByName} เมื่อ{" "}
            {formatDateTime(tx.postedAt, "th", user.timezone)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
            <p className="text-xs text-[#82747A]">จำนวนเงิน</p>
            <p className="mt-1 text-3xl font-bold text-[#382D32] tabular-nums">
              {formatCurrency(tx.amount, tx.currency)}
            </p>
            {tx.reversalReason ? (
              <p className="mt-2 text-xs text-[#C18A43]">
                เหตุผลการกลับรายการ: {tx.reversalReason}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Double-entry Journal Lines */}
      {tx.journalEntry ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              สมุดรายวัน Double-entry ({tx.journalEntry.entryNumber})
            </CardTitle>
            <CardDescription>
              สถานะ: {tx.journalEntry.status} — แก้ไขหรือลบโดยตรงไม่ได้ (Immutable Ledger)
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#F0E4E8] text-xs text-[#82747A]">
                  <th className="py-2 pr-3">รหัสบัญชี</th>
                  <th className="py-2 pr-3">ชื่อบัญชี</th>
                  <th className="py-2 pr-3 text-right">เดบิต (Debit)</th>
                  <th className="py-2 text-right">เครดิต (Credit)</th>
                </tr>
              </thead>
              <tbody>
                {tx.journalEntry.lines.map((line) => (
                  <tr key={line.id} className="border-b border-[#F0E4E8]/60">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-[#D96C91]">
                      {line.accountCode}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#382D32]">
                      {line.accountName}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold text-[#39866A] tabular-nums">
                      {Number(line.debit) > 0
                        ? formatCurrency(line.debit, line.currency)
                        : "—"}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#C65C64] tabular-nums">
                      {Number(line.credit) > 0
                        ? formatCurrency(line.credit, line.currency)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}

      {/* Private Attachments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            ไฟล์หลักฐานแบบส่วนตัว ({tx.attachments.length})
          </CardTitle>
          <CardDescription>
            เข้าถึงได้เฉพาะสมาชิกที่มีสิทธิ์ในกองทุนนี้เท่านั้น (ไม่เปิด Public URL)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tx.attachments.length === 0 ? (
            <p className="text-sm text-[#82747A]">ไม่มีไฟล์หลักฐานแนบในรายการนี้</p>
          ) : (
            <div className="space-y-3">
              {tx.attachments.map((att) => (
                <div
                  key={att.id}
                  className="space-y-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#382D32]">
                      {att.fileName}
                    </span>
                    <a
                      href={att.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#D96C91] hover:underline"
                    >
                      เปิดไฟล์หลักฐาน
                    </a>
                  </div>
                  {att.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={att.downloadUrl}
                      alt={att.fileName}
                      className="max-h-72 rounded-xl border border-[#F0E4E8] object-contain"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reversal Section */}
      {tx.canReverse ? (
        <Card className="border-[#C65C64]/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-[#C65C64]">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              กลับรายการบัญชี (Reversal)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ReversalForm fundId={fundId} transactionId={tx.id} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
