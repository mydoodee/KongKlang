"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Lock,
  Printer,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDateTimeTH } from "@/lib/formatters";
import type { FundClosingChecklistDTO } from "@/modules/reports/closing.service";

interface FundClosingPanelProps {
  checklist: FundClosingChecklistDTO;
}

function parseMinorSafe(val: string): bigint | null {
  const trimmed = val.trim();
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const neg = trimmed.startsWith("-");
  const unsigned = neg ? trimmed.slice(1) : trimmed;
  const [whole = "0", frac = ""] = unsigned.split(".");
  const minor = BigInt(whole) * BigInt(100) + BigInt(frac.padEnd(2, "0"));
  return neg ? -minor : minor;
}

function formatMinor(minor: bigint): string {
  const neg = minor < BigInt(0);
  const abs = neg ? -minor : minor;
  const whole = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${neg ? "-" : ""}${whole.toString()}.${frac}`;
}

export function FundClosingPanel({ checklist }: FundClosingPanelProps) {
  const router = useRouter();
  const [actualCashBalance, setActualCashBalance] = React.useState(
    checklist.ledgerBalance
  );
  const [reconciliationNote, setReconciliationNote] = React.useState("");
  const [acknowledgeUnsettled, setAcknowledgeUnsettled] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const ledgerMinor = parseMinorSafe(checklist.ledgerBalance) ?? BigInt(0);
  const actualMinor = parseMinorSafe(actualCashBalance);
  const varianceMinor =
    actualMinor !== null ? actualMinor - ledgerMinor : null;
  const hasVariance = varianceMinor !== null && varianceMinor !== BigInt(0);
  const hasUnsettled =
    (parseMinorSafe(checklist.unsettledBalanceTotal) ?? BigInt(0)) > BigInt(0);

  async function handleCloseFund(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (actualMinor === null) {
      setError("กรุณากรอกยอดเงินจริงที่นับได้ให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)");
      return;
    }
    if (hasVariance && !reconciliationNote.trim()) {
      setError("ยอดเงินจริงไม่ตรงกับยอดในบัญชี กรุณาระบุหมายเหตุกระทบยอด");
      return;
    }
    if (hasUnsettled && (!acknowledgeUnsettled || !reconciliationNote.trim())) {
      setError("กรุณายืนยันรับทราบและระบุหมายเหตุสำหรับยอดค้างชำระระหว่างสมาชิก");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/funds/${checklist.fundId}/closing`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `close-fund-${checklist.fundId}`,
        },
        body: JSON.stringify({
          actualCashBalance: formatMinor(actualMinor),
          reconciliationNote: reconciliationNote.trim() || undefined,
          acknowledgeUnsettled,
        }),
      });
      const json = (await res.json()) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "ไม่สามารถปิดกองทุนได้");
        return;
      }
      setSuccess("ปิดกองทุนและบันทึกใบสรุปปิดกองทุนเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card id="fund-closing">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              ปิดกลุ่มเมื่อจบทริป (กระทบยอดและปิดกองกลาง)
            </CardTitle>
            <CardDescription>
              ตรวจสอบรายการค้าง กระทบยอดเงินจริง และสร้างใบสรุปยอดปิดทริปอย่างถาวร
            </CardDescription>
          </div>
          <Badge
            variant={
              checklist.fundStatus === "CLOSED"
                ? "success"
                : checklist.blockers.length > 0
                  ? "warning"
                  : "primary"
            }
          >
            สถานะ: {checklist.fundStatus}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* 7-Step Checklist */}
        <ol className="space-y-2.5">
          {checklist.steps.map((step) => (
            <li
              key={step.step}
              className="flex items-start gap-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3"
            >
              <div className="mt-0.5 shrink-0">
                {step.status === "DONE" ? (
                  <CheckCircle2
                    className="h-5 w-5 text-[#39866A]"
                    aria-hidden="true"
                  />
                ) : step.status === "BLOCKED" ? (
                  <XCircle
                    className="h-5 w-5 text-[#C65C64]"
                    aria-hidden="true"
                  />
                ) : step.status === "WARNING" ? (
                  <AlertTriangle
                    className="h-5 w-5 text-[#C18A43]"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-5 w-5 text-[#D96C91]/60"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#382D32]">
                  {step.step}. {step.title}
                </p>
                <p className="mt-0.5 text-xs text-[#82747A]">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Already Closed Certificate */}
        {checklist.closingRecord ? (
          <div className="space-y-4 rounded-2xl border border-[#39866A]/30 bg-[#39866A]/5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#39866A]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <p className="font-semibold">บันทึกการปิดกองทุนเรียบร้อยแล้ว</p>
              </div>
              <Link href={`/funds/${checklist.fundId}/reports/print`}>
                <Button variant="secondary" size="md">
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  พิมพ์ใบสรุปปิดกองทุน (PDF)
                </Button>
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#F0E4E8] bg-white p-3">
                <p className="text-xs text-[#82747A]">ยอดตาม Ledger</p>
                <p className="mt-1 font-bold text-[#382D32] tabular-nums">
                  {formatCurrency(
                    checklist.closingRecord.ledgerBalance,
                    checklist.currency
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[#F0E4E8] bg-white p-3">
                <p className="text-xs text-[#82747A]">ยอดเงินจริงที่นับได้</p>
                <p className="mt-1 font-bold text-[#382D32] tabular-nums">
                  {formatCurrency(
                    checklist.closingRecord.actualCashBalance,
                    checklist.currency
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[#F0E4E8] bg-white p-3">
                <p className="text-xs text-[#82747A]">ส่วนต่างกระทบยอด</p>
                <p className="mt-1 font-bold text-[#382D32] tabular-nums">
                  {formatCurrency(
                    checklist.closingRecord.varianceAmount,
                    checklist.currency
                  )}
                </p>
              </div>
            </div>
            <div className="text-xs text-[#82747A] space-y-1">
              <p>
                ปิดโดย:{" "}
                <strong className="text-[#382D32]">
                  {checklist.closingRecord.closedByName}
                </strong>{" "}
                เมื่อ {formatDateTimeTH(checklist.closingRecord.closedAt)}
              </p>
              {checklist.closingRecord.reconciliationNote ? (
                <p>
                  หมายเหตุกระทบยอด:{" "}
                  <span className="text-[#382D32]">
                    {checklist.closingRecord.reconciliationNote}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {checklist.blockers.length > 0 ? (
              <Alert variant="danger" title="ยังไม่สามารถปิดกองทุนได้">
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {checklist.blockers.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </Alert>
            ) : null}

            {checklist.warnings.length > 0 ? (
              <Alert variant="warning" title="ข้อควรระวังก่อนปิดกองทุน">
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {checklist.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </Alert>
            ) : null}

            {error ? <Alert variant="danger">{error}</Alert> : null}
            {success ? <Alert variant="success">{success}</Alert> : null}

            {!checklist.hasPermissionToClose ? (
              <Alert variant="info">
                เฉพาะเจ้าของกองทุน (Fund Owner) หรือเจ้าขององค์กร (Org Owner)
                เท่านั้นที่สามารถยืนยันปิดกองทุนได้
              </Alert>
            ) : checklist.blockers.length === 0 ? (
              <form
                onSubmit={handleCloseFund}
                className="space-y-4 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4 sm:p-5"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="closing-actual-cash">
                      ยอดเงินคงเหลือจริงที่นับได้ ({checklist.currency})
                    </Label>
                    <Input
                      id="closing-actual-cash"
                      type="text"
                      inputMode="decimal"
                      value={actualCashBalance}
                      onChange={(e) => setActualCashBalance(e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="rounded-xl border border-[#F0E4E8] bg-white p-3">
                    <p className="text-xs text-[#82747A]">
                      ส่วนต่าง (เงินจริง − ยอดบัญชี Ledger)
                    </p>
                    <p
                      className={`mt-1 text-lg font-bold tabular-nums ${
                        hasVariance ? "text-[#C18A43]" : "text-[#39866A]"
                      }`}
                    >
                      {varianceMinor !== null
                        ? formatCurrency(
                            formatMinor(varianceMinor),
                            checklist.currency
                          )
                        : "—"}
                    </p>
                  </div>
                </div>

                <div>
                  <Label htmlFor="closing-note">
                    หมายเหตุกระทบยอด{" "}
                    {hasVariance || hasUnsettled ? "(จำเป็น)" : "(ไม่บังคับ)"}
                  </Label>
                  <Textarea
                    id="closing-note"
                    rows={3}
                    value={reconciliationNote}
                    onChange={(e) => setReconciliationNote(e.target.value)}
                    placeholder="เช่น ตรวจนับเงินสดและยอดบัญชีธนาคารตรงตาม Ledger ครบถ้วน"
                  />
                </div>

                {hasUnsettled ? (
                  <label className="flex min-h-11 items-start gap-2.5 rounded-xl border border-[#C18A43]/30 bg-white p-3 text-sm text-[#382D32] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acknowledgeUnsettled}
                      onChange={(e) => setAcknowledgeUnsettled(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#D96C91]"
                    />
                    <span>
                      รับทราบว่ายังมียอดค้างชำระระหว่างสมาชิก{" "}
                      <strong>
                        {formatCurrency(
                          checklist.unsettledBalanceTotal,
                          checklist.currency
                        )}
                      </strong>{" "}
                      และต้องการดำเนินการปิดกองทุน
                    </span>
                  </label>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  fullWidth
                  loading={submitting}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {submitting
                    ? "กำลังบันทึกยอดปิดและปิดกลุ่ม..."
                    : "ยืนยันกระทบยอดและปิดกลุ่ม (จบทริป)"}
                </Button>
              </form>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
