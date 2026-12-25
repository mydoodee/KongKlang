"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Paperclip,
  Send,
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
import { Select } from "@/components/ui/select";
import { StateView } from "@/components/ui/state-view";
import { formatCurrency } from "@/lib/formatters";
import type {
  MemberSettlementSummaryDTO,
  SettlementRecordDTO,
  SuggestedTransferDTO,
} from "@/modules/settlements/settlements.service";

interface SettlementsBoardProps {
  fundId: string;
  currency: string;
  currentUserId: string;
  memberBalances: MemberSettlementSummaryDTO[];
  suggestedTransfers: SuggestedTransferDTO[];
  settlements: SettlementRecordDTO[];
}

export function SettlementsBoard({
  fundId,
  currency,
  currentUserId,
  memberBalances,
  suggestedTransfers,
  settlements,
}: SettlementsBoardProps) {
  const router = useRouter();
  const otherMembers = memberBalances.filter((m) => m.userId !== currentUserId);
  const [toUserId, setToUserId] = React.useState(otherMembers[0]?.userId ?? "");
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [rejectReasonById, setRejectReasonById] = React.useState<
    Record<string, string>
  >({});
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  function prefillTransfer(t: SuggestedTransferDTO) {
    setToUserId(t.toUserId);
    setAmount(t.amount);
    setNote(`เคลียร์ยอดหารค่าใช้จ่ายให้ ${t.toName}`);
  }

  async function handleSubmitSettlement(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}`;

    try {
      const res = await fetch(`/api/v1/funds/${fundId}/settlements`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ toUserId, amount, note }),
      });
      const json = (await res.json()) as {
        data?: { settlement: { id: string } };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "แจ้งชำระคืนไม่สำเร็จ",
        });
        return;
      }

      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("entityType", "SETTLEMENT");
        fd.append("entityId", json.data.settlement.id);
        await fetch(`/api/v1/funds/${fundId}/attachments`, {
          method: "POST",
          body: fd,
        });
      }

      setAmount("");
      setNote("");
      setFile(null);
      setMessage({
        type: "success",
        text: "แจ้งชำระคืนเรียบร้อยแล้ว รอผู้รับเงินตรวจสอบและยืนยัน",
      });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirm(id: string) {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/settlements/${id}/confirm`,
        { method: "POST" }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ยืนยันรับชำระคืนไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "ยืนยันรับชำระคืนเรียบร้อยแล้ว" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id: string) {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/settlements/${id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: rejectReasonById[id] ?? "" }),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ปฏิเสธรายการไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      <Alert variant="info">
        ยอดหารและชำระคืนระหว่างสมาชิกแยกออกจากเงินกองกลาง (การโอนคืนระหว่างสมาชิกไม่ถูกนับเป็นรายรับของกองกลาง)
      </Alert>

      {/* Suggested Minimum Transfers */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            สรุปยอดหักกลบ (ใครต้องโอนให้ใคร)
          </CardTitle>
          <CardDescription>
            คำนวณจากรายจ่ายที่สมาชิกสำรองจ่ายและรายการชำระคืนที่ยืนยันแล้ว
          </CardDescription>
        </CardHeader>
        <CardContent>
          {suggestedTransfers.length === 0 ? (
            <StateView
              kind="success"
              title="เคลียร์ยอดกันครบถ้วนแล้ว"
              description="ไม่มียอดค้างชำระระหว่างสมาชิกในขณะนี้"
              className="border-0 py-6"
            />
          ) : (
            <div className="space-y-2.5">
              {suggestedTransfers.map((t) => (
                <div
                  key={`${t.fromUserId}-${t.toUserId}`}
                  className="flex flex-col gap-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <strong className="text-[#382D32]">{t.fromName}</strong>
                    <ArrowRight
                      className="h-4 w-4 text-[#D96C91]"
                      aria-hidden="true"
                    />
                    <strong className="text-[#382D32]">{t.toName}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-base font-bold text-[#D96C91] tabular-nums">
                      {formatCurrency(t.amount, t.currency)}
                    </span>
                    {t.fromUserId === currentUserId ? (
                      <Button
                        variant="secondary"
                        size="md"
                        onClick={() => prefillTransfer(t)}
                      >
                        กรอกแจ้งโอนคืน
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-member net balances */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ยอดสุทธิแยกตามสมาชิก</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {memberBalances.map((m) => {
            const netNum = Number(m.netBalance);
            return (
              <div
                key={m.userId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#382D32]">
                    {m.displayName}
                  </p>
                  <p className="text-xs text-[#82747A]">
                    สำรองจ่าย {formatCurrency(m.paidOutOfPocket, currency)} · ส่วนแบ่ง{" "}
                    {formatCurrency(m.shareTotal, currency)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`font-bold tabular-nums ${
                      netNum > 0
                        ? "text-[#39866A]"
                        : netNum < 0
                          ? "text-[#C65C64]"
                          : "text-[#82747A]"
                    }`}
                  >
                    {netNum > 0 ? "+" : ""}
                    {formatCurrency(m.netBalance, currency)}
                  </p>
                  <p className="text-[11px] text-[#82747A]">
                    {netNum > 0
                      ? "ควรได้รับคืน"
                      : netNum < 0
                        ? "ต้องชำระคืน"
                        : "สมดุลแล้ว"}
                  </p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Submit Settlement Form */}
      {otherMembers.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              แจ้งการชำระคืนระหว่างสมาชิก
            </CardTitle>
            <CardDescription>
              เมื่อโอนเงินคืนเพื่อนแล้ว แจ้งรายการพร้อมแนบสลิปเพื่อให้ผู้รับกดยืนยัน
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitSettlement} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="settle-to">ผู้รับเงินคืน</Label>
                  <Select
                    id="settle-to"
                    value={toUserId}
                    onChange={(e) => setToUserId(e.target.value)}
                    required
                  >
                    {otherMembers.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="settle-amount">จำนวนเงิน (บาท)</Label>
                  <Input
                    id="settle-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="settle-note">หมายเหตุ (ไม่บังคับ)</Label>
                <Input
                  id="settle-note"
                  placeholder="เช่น โอนพร้อมเพย์คืนค่าอาหารแล้ว"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <div>
                <Label
                  htmlFor="settle-file"
                  className="flex items-center gap-1.5"
                >
                  <Paperclip
                    className="h-4 w-4 text-[#D96C91]"
                    aria-hidden="true"
                  />
                  แนบสลิปการโอนคืน (ไม่บังคับ)
                </Label>
                <input
                  id="settle-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border border-[#F0E4E8] bg-white px-3 py-2.5 text-sm text-[#382D32] file:mr-3 file:rounded-lg file:border-0 file:bg-[#FBE8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#8E3556]"
                />
              </div>
              <Button type="submit" size="lg" fullWidth loading={submitting}>
                {submitting ? "กำลังส่ง..." : "ส่งแจ้งชำระคืน"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Settlement History */}
      {settlements.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              ประวัติการชำระคืน ({settlements.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {settlements.map((s) => (
              <div
                key={s.id}
                className="space-y-2.5 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#382D32]">
                      {s.fromName} → {s.toName}
                    </p>
                    {s.note ? (
                      <p className="text-xs text-[#82747A]">{s.note}</p>
                    ) : null}
                    {s.rejectionReason ? (
                      <p className="text-xs text-[#C65C64]">
                        เหตุผลปฏิเสธ: {s.rejectionReason}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        s.status === "CONFIRMED"
                          ? "success"
                          : s.status === "REJECTED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {s.status}
                    </Badge>
                    <span className="font-bold text-[#382D32] tabular-nums">
                      {formatCurrency(s.amount, s.currency)}
                    </span>
                  </div>
                </div>

                {s.attachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {s.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={att.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#F0E4E8] bg-white px-2.5 py-1 text-xs font-medium text-[#D96C91]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {att.fileName}
                      </a>
                    ))}
                  </div>
                ) : null}

                {s.canConfirmOrReject ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="md"
                        loading={busyId === s.id}
                        onClick={() => handleConfirm(s.id)}
                        className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ยืนยันได้รับเงินแล้ว
                      </Button>
                      <div className="flex flex-1 gap-2 min-w-[220px]">
                        <Input
                          placeholder="เหตุผลหากปฏิเสธ"
                          value={rejectReasonById[s.id] ?? ""}
                          onChange={(e) =>
                            setRejectReasonById((prev) => ({
                              ...prev,
                              [s.id]: e.target.value,
                            }))
                          }
                          className="min-h-11 text-sm"
                        />
                        <Button
                          variant="danger"
                          size="md"
                          loading={busyId === s.id}
                          onClick={() => handleReject(s.id)}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          ปฏิเสธ
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
