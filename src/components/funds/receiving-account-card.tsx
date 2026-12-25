"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, Landmark, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ReceivingAccountCardProps {
  fundId: string;
  bankName: string | null;
  accountNo: string | null;
  accountName: string | null;
  canEdit?: boolean;
}

export function ReceivingAccountCard({
  fundId,
  bankName,
  accountNo,
  accountName,
  canEdit = false,
}: ReceivingAccountCardProps) {
  const [copied, setCopied] = React.useState(false);

  const hasAccount = Boolean(bankName || accountNo || accountName);

  if (!hasAccount) {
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
                ยังไม่ได้ตั้งค่าบัญชีรับโอนกองกลาง
              </p>
              <p className="text-xs text-[#82747A]">
                ตั้งค่าธนาคาร/พร้อมเพย์ของผู้สร้างกลุ่มเป็นบัญชีกลาง เพื่อให้สมาชิกคัดลอกโอนได้ง่ายและตรวจสอบสลิปอัตโนมัติ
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

  return (
    <Card className="border-[#D96C91]/35 bg-[#FFF9FA]">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE8EF] text-[#D96C91]">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-[#8E3556]">
              บัญชีรับโอนกองกลาง (บัญชีคนกลาง)
            </p>
            {bankName ? (
              <p className="text-sm font-semibold text-[#382D32]">{bankName}</p>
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
          {canEdit ? (
            <Link href={`/funds/${fundId}/settings`}>
              <Button variant="ghost" size="md">
                แก้ไข
              </Button>
            </Link>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
