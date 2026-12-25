"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ReversalForm({
  fundId,
  transactionId,
}: {
  fundId: string;
  transactionId: string;
}) {
  const router = useRouter();
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleReverse(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/transactions/${transactionId}/reverse`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": `rev-${transactionId}`,
          },
          body: JSON.stringify({ reason }),
        }
      );
      const json = (await res.json()) as {
        data?: { reversal: { reversalTransactionId: string } };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "กลับรายการไม่สำเร็จ");
        return;
      }
      router.push(`/funds/${fundId}/transactions`);
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleReverse} className="space-y-3">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Alert variant="warning">
        รายการที่ลงบัญชี (POSTED) แล้วไม่สามารถแก้ไขหรือลบโดยตรงได้
        การกลับรายการจะสร้างรายการ Reversal ใหม่เพื่อหักล้างยอดอย่างโปร่งใส
      </Alert>
      <div>
        <Label htmlFor="reversal-reason">เหตุผลการกลับรายการ</Label>
        <Input
          id="reversal-reason"
          placeholder="เช่น บันทึกจำนวนเงินผิดพลาด, ยกเลิกรายการซื้อ"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          minLength={3}
        />
      </div>
      <Button type="submit" variant="danger" size="lg" loading={submitting}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {submitting ? "กำลังกลับรายการ..." : "ยืนยันกลับรายการ (Reversal)"}
      </Button>
    </form>
  );
}
