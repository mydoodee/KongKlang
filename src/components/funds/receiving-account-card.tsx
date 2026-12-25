"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Landmark,
  QrCode,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/formatters";
import {
  buildPromptPayQrPayload,
  detectPromptPayTarget,
} from "@/lib/promptpay-qr";

interface ReceivingAccountCardProps {
  fundId: string;
  fundName?: string;
  bankName: string | null;
  accountNo: string | null;
  accountName: string | null;
  defaultContributionAmount?: string | null;
  currency?: string;
  canEdit?: boolean;
}

type QrAmountMode = "DEFAULT" | "CUSTOM" | "OPEN";

export function ReceivingAccountCard({
  fundId,
  fundName = "กองกลาง",
  bankName,
  accountNo,
  accountName,
  defaultContributionAmount = null,
  currency = "THB",
  canEdit = false,
}: ReceivingAccountCardProps) {
  const [copied, setCopied] = React.useState(false);
  const [showQr, setShowQr] = React.useState(true);
  const hasDefaultAmount = Boolean(
    defaultContributionAmount && Number(defaultContributionAmount) > 0
  );
  const [qrMode, setQrMode] = React.useState<QrAmountMode>(
    hasDefaultAmount ? "DEFAULT" : "OPEN"
  );
  const [customAmount, setCustomAmount] = React.useState(
    defaultContributionAmount ?? ""
  );
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);

  const hasAccount = Boolean(bankName || accountNo || accountName);
  const promptPayTarget = React.useMemo(
    () => detectPromptPayTarget(accountNo),
    [accountNo]
  );

  const effectiveQrAmount =
    qrMode === "DEFAULT"
      ? defaultContributionAmount
      : qrMode === "CUSTOM"
        ? customAmount
        : null;

  const builtQr = React.useMemo(() => {
    if (!promptPayTarget) return null;
    return buildPromptPayQrPayload({
      accountNo,
      amount: effectiveQrAmount,
    });
  }, [promptPayTarget, accountNo, effectiveQrAmount]);

  React.useEffect(() => {
    let active = true;
    if (!builtQr?.payload) {
      return () => {
        active = false;
      };
    }

    QRCode.toDataURL(builtQr.payload, {
      errorCorrectionLevel: "M",
      width: 280,
      margin: 2,
      color: {
        dark: "#382D32",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [builtQr]);

  const activeQrDataUrl = builtQr ? qrDataUrl : null;

  if (!hasAccount && !hasDefaultAmount) {
    if (!canEdit) return null;
    return (
      <Card className="border-dashed border-[#D96C91]/40 bg-[#FFF9FA]">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE8EF] text-[#D96C91]">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#382D32]">
                ยังไม่ได้ตั้งค่าบัญชีรับโอน / QR พร้อมเพย์กองกลาง
              </p>
              <p className="text-xs text-[#82747A]">
                ตั้งค่าเบอร์พร้อมเพย์และยอดสมทบต่อคน (เช่น 2,500 บาท) เพื่อสร้าง QR Code ให้สมาชิกสแกนโอนได้เลย
              </p>
            </div>
          </div>
          <Link href={`/funds/${fundId}/settings`}>
            <Button variant="secondary" size="md">
              <Settings className="h-4 w-4" aria-hidden="true" />
              ตั้งค่าบัญชีรับโอน
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  async function handleCopy() {
    if (!accountNo) return;
    try {
      await navigator.clipboard.writeText(accountNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable
    }
  }

  function handleDownloadQr() {
    if (!activeQrDataUrl) return;
    const link = document.createElement("a");
    link.href = activeQrDataUrl;
    const safeName = fundName.replace(/[^A-Za-z0-9ก-๙_-]+/g, "-") || "kongklang";
    link.download = `promptpay-${safeName}${builtQr?.amount ? `-${builtQr.amount}` : ""}.png`;
    link.click();
  }

  return (
    <Card className="border-[#D96C91]/35 bg-[#FFF9FA]">
      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Top Row: Bank Info + Copy / Toggle QR */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE8EF] text-[#D96C91]">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-medium text-[#8E3556]">
                  บัญชีรับโอนกองกลาง (บัญชีคนกลาง)
                </p>
                {hasDefaultAmount ? (
                  <Badge variant="primary">
                    สมทบคนละ{" "}
                    {formatCurrency(defaultContributionAmount!, currency)}
                  </Badge>
                ) : null}
              </div>
              {bankName ? (
                <p className="text-sm font-semibold text-[#382D32]">
                  {bankName}
                </p>
              ) : null}
              {accountNo ? (
                <p className="font-mono text-base font-bold tracking-wide text-[#D96C91]">
                  {accountNo}
                </p>
              ) : null}
              {accountName ? (
                <p className="text-xs text-[#82747A]">
                  ชื่อบัญชี:{" "}
                  <strong className="text-[#382D32]">{accountName}</strong>
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {accountNo ? (
              <Button variant="secondary" size="md" onClick={handleCopy}>
                {copied ? (
                  <Check className="h-4 w-4 text-[#39866A]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "คัดลอกแล้ว" : "คัดลอกเลขบัญชี"}
              </Button>
            ) : null}
            {promptPayTarget ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => setShowQr((prev) => !prev)}
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {showQr ? "ซ่อน QR" : "แสดง QR โอน"}
              </Button>
            ) : null}
            {canEdit ? (
              <Link href={`/funds/${fundId}/settings`}>
                <Button variant="ghost" size="md">
                  แก้ไข
                </Button>
              </Link>
            ) : null}
          </div>
        </div>

        {/* PromptPay QR Code Section (when PromptPay target is detected) */}
        {promptPayTarget && showQr ? (
          <div className="rounded-2xl border border-[#F0E4E8] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#382D32]">
                  สแกน QR พร้อมเพย์เพื่อโอนเข้ากองกลาง
                </p>
                <p className="text-xs text-[#82747A]">
                  {promptPayTarget.displayLabel} · สแกนได้ทุกแอปธนาคารไทย
                </p>
              </div>
              {activeQrDataUrl ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleDownloadQr}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  บันทึกรูป QR
                </Button>
              ) : null}
            </div>

            {/* Mode Switcher: Fixed Default Amount / Custom Amount / Open Amount (Legacy) */}
            <div className="flex flex-wrap gap-2">
              {hasDefaultAmount ? (
                <button
                  type="button"
                  onClick={() => setQrMode("DEFAULT")}
                  className={`min-h-10 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    qrMode === "DEFAULT"
                      ? "bg-[#D96C91] text-white"
                      : "bg-[#FBE8EF]/70 text-[#8E3556] hover:bg-[#FBE8EF]"
                  }`}
                >
                  ยอดสมทบ {formatCurrency(defaultContributionAmount!, currency)}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setQrMode("CUSTOM")}
                className={`min-h-10 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  qrMode === "CUSTOM"
                    ? "bg-[#D96C91] text-white"
                    : "bg-[#FBE8EF]/70 text-[#8E3556] hover:bg-[#FBE8EF]"
                }`}
              >
                ระบุยอดเอง
              </button>
              <button
                type="button"
                onClick={() => setQrMode("OPEN")}
                className={`min-h-10 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  qrMode === "OPEN"
                    ? "bg-[#D96C91] text-white"
                    : "bg-[#FBE8EF]/70 text-[#8E3556] hover:bg-[#FBE8EF]"
                }`}
              >
                ไม่ระบุยอด (แบบเดิม)
              </button>
            </div>

            {qrMode === "CUSTOM" ? (
              <div className="max-w-xs">
                <Input
                  aria-label="จำนวนเงินสำหรับ QR พร้อมเพย์"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="กรอกจำนวนเงิน (บาท) เช่น 2500"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                />
              </div>
            ) : null}

            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4 text-center">
              <div className="mb-2 rounded-full bg-[#113566] px-3 py-0.5 text-[11px] font-bold tracking-wide text-white">
                Thai QR Payment · PromptPay
              </div>

              {activeQrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeQrDataUrl}
                  alt="QR Code พร้อมเพย์สำหรับโอนเงินเข้ากองกลาง"
                  className="h-52 w-52 rounded-xl border border-[#F0E4E8] bg-white p-2 shadow-xs"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-[#F0E4E8] bg-white text-xs text-[#82747A]">
                  กำลังสร้าง QR Code...
                </div>
              )}

              <p className="mt-3 text-lg font-bold text-[#382D32] tabular-nums">
                {builtQr?.amount
                  ? formatCurrency(builtQr.amount, currency)
                  : "กรอกจำนวนเงินในแอปธนาคาร"}
              </p>
              {accountName ? (
                <p className="text-xs text-[#82747A]">
                  ชื่อบัญชี: <strong className="text-[#382D32]">{accountName}</strong>
                </p>
              ) : null}
              <p className="mt-1 text-[11px] text-[#82747A]">
                โอนเสร็จแล้วอัปโหลดสลิปด้านล่างเพื่อให้ระบบอ่านยอดและลงบัญชีอัตโนมัติ
              </p>
            </div>
          </div>
        ) : accountNo && !promptPayTarget ? (
          <p className="rounded-xl border border-[#F0E4E8] bg-white px-3 py-2 text-xs text-[#82747A]">
            💡 เลขที่บัญชีนี้เป็นบัญชีธนาคารทั่วไป (คัดลอกโอนได้ปกติ) — หากต้องการให้ระบบสร้าง{" "}
            <strong className="text-[#382D32]">QR Code พร้อมเพย์</strong> สแกนโอนอัตโนมัติ
            ให้ใส่เบอร์มือถือพร้อมเพย์ (เช่น 08x-xxx-xxxx) หรือเลขประจำตัว 13 หลักในหน้าตั้งค่า
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
