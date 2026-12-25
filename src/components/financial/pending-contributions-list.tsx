"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/formatters";
import type { ContributionDTO } from "@/modules/contributions/contributions.service";

interface PendingContributionsListProps {
  fundId: string;
  items: ContributionDTO[];
  currentUserId: string;
  canConfirm: boolean;
}

export function PendingContributionsList({
  fundId,
  items,
  currentUserId,
  canConfirm,
}: PendingContributionsListProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [rejectingId, setRejectingId] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const pending = items.filter(
    (item) => item.status === "SUBMITTED" || item.status === "UNDER_REVIEW"
  );

  if (pending.length === 0) {
    return null;
  }

  async function handleConfirm(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/contributions/${id}/confirm`,
        {
          method: "POST",
          headers: { "Idempotency-Key": `confirm-${id}` },
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? "ยืนยันเงินเข้าไม่สำเร็จ");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/contributions/${id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: rejectReason }),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? "ปฏิเสธรายการไม่สำเร็จ");
        return;
      }
      setRejectingId(null);
      setRejectReason("");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/contributions/${id}/cancel`,
        { method: "POST" }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? "ยกเลิกรายการไม่สำเร็จ");
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="border-[#C18A43]/35">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-base">
          <span>รายการแจ้งโอนรอตรวจสอบ ({pending.length})</span>
          <Badge variant="warning">ยังไม่รวมในยอดยืนยัน</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? <Alert variant="danger">{error}</Alert> : null}

        {pending.map((item) => (
          <div
            key={item.id}
            className="space-y-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-[#382D32]">
                  {item.contributorName}
                </p>
                {item.note ? (
                  <p className="text-sm text-[#82747A]">{item.note}</p>
                ) : null}
              </div>
              <p className="text-lg font-bold text-[#39866A] tabular-nums">
                +{formatCurrency(item.amount, item.currency)}
              </p>
            </div>

            {item.attachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {item.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={att.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#F0E4E8] bg-white px-3 py-1.5 text-xs font-medium text-[#D96C91] hover:bg-[#FBE8EF]"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {att.fileName}
                  </a>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {canConfirm ? (
                <>
                  <Button
                    size="md"
                    loading={busyId === item.id}
                    onClick={() => handleConfirm(item.id)}
                    className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ยืนยันเงินเข้า
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() =>
                      setRejectingId(rejectingId === item.id ? null : item.id)
                    }
                    className="text-[#C65C64]"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    ปฏิเสธ
                  </Button>
                </>
              ) : null}

              {item.recordedByUserId === currentUserId ? (
                <Button
                  variant="ghost"
                  size="md"
                  loading={busyId === item.id}
                  onClick={() => handleCancel(item.id)}
                >
                  ยกเลิกคำขอ
                </Button>
              ) : null}
            </div>

            {rejectingId === item.id ? (
              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <Input
                  placeholder="ระบุเหตุผลการปฏิเสธ (อย่างน้อย 3 ตัวอักษร)"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <Button
                  variant="danger"
                  size="md"
                  loading={busyId === item.id}
                  onClick={() => handleReject(item.id)}
                  className="sm:shrink-0"
                >
                  ยืนยันปฏิเสธ
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
