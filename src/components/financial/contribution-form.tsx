"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft } from "lucide-react";
import { SlipScannerDropzone } from "@/components/financial/slip-scanner-dropzone";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { FundMemberDTO } from "@/modules/funds/funds.service";
import type { ParsedSlipResultDTO } from "@/modules/slips/slip-parser.service";

interface ContributionFormProps {
  fundId: string;
  members: FundMemberDTO[];
  currentUserId: string;
  canDirectConfirm: boolean;
  defaultContributionAmount?: string | null;
  onSuccess?: () => void;
}

export function ContributionForm({
  fundId,
  members,
  currentUserId,
  canDirectConfirm,
  defaultContributionAmount = null,
  onSuccess,
}: ContributionFormProps) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"DIRECT_CONFIRM" | "SUBMIT_REQUEST">(
    canDirectConfirm ? "DIRECT_CONFIRM" : "SUBMIT_REQUEST"
  );
  const [contributorUserId, setContributorUserId] =
    React.useState(currentUserId);
  const [type, setType] = React.useState<
    "MEMBER_CONTRIBUTION" | "INITIAL_FUND" | "REFUND" | "OTHER"
  >("MEMBER_CONTRIBUTION");
  const [amount, setAmount] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<
    "BANK_TRANSFER" | "CASH" | "CARD" | "OTHER"
  >("BANK_TRANSFER");
  const [note, setNote] = React.useState("");
  const [receivedAtLocal, setReceivedAtLocal] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  function handleSlipParsed(parsed: ParsedSlipResultDTO) {
    if (parsed.amount) {
      setAmount(parsed.amount);
    }
    if (parsed.qrVerified || parsed.bankName) {
      setPaymentMethod("BANK_TRANSFER");
    }
    if (parsed.occurredAtLocal) {
      setReceivedAtLocal(parsed.occurredAtLocal);
    }
    if (parsed.description) {
      setNote(parsed.description);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

    try {
      const res = await fetch(`/api/v1/funds/${fundId}/contributions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          mode,
          contributorUserId,
          type,
          amount,
          paymentMethod,
          ...(receivedAtLocal
            ? { receivedAt: new Date(`${receivedAtLocal}:00+07:00`).toISOString() }
            : {}),
          note,
        }),
      });
      const json = (await res.json()) as {
        data?: {
          contribution: {
            id: string;
            status: string;
            referenceNumber: string | null;
          };
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "บันทึกรายการเงินเข้าไม่สำเร็จ",
        });
        return;
      }

      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("entityType", "CONTRIBUTION");
        fd.append("entityId", json.data.contribution.id);
        const upRes = await fetch(`/api/v1/funds/${fundId}/attachments`, {
          method: "POST",
          body: fd,
        });
        if (!upRes.ok) {
          const upJson = (await upRes.json()) as {
            error?: { message?: string };
          };
          setMessage({
            type: "danger",
            text: `บันทึกรายการแล้ว แต่แนบสลิปไม่สำเร็จ: ${upJson.error?.message ?? ""}`,
          });
          router.refresh();
          return;
        }
      }

      setAmount("");
      setNote("");
      setReceivedAtLocal("");
      setFile(null);
      setMessage({
        type: "success",
        text:
          json.data.contribution.status === "CONFIRMED"
            ? `บันทึกและยืนยันเงินเข้าเรียบร้อย (${json.data.contribution.referenceNumber ?? ""})`
            : "ส่งคำขอแจ้งโอนเงินเรียบร้อยแล้ว รอผู้ดูแลกลุ่มตรวจสอบและยืนยัน",
      });
      router.refresh();
      onSuccess?.();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      <SlipScannerDropzone
        fundId={fundId}
        mode="INCOME"
        file={file}
        onFileSelected={setFile}
        onParsed={handleSlipParsed}
      />

      {canDirectConfirm ? (
        <div>
          <Label htmlFor="contrib-mode">รูปแบบการบันทึก</Label>
          <Select
            id="contrib-mode"
            value={mode}
            onChange={(e) =>
              setMode(e.target.value as "DIRECT_CONFIRM" | "SUBMIT_REQUEST")
            }
          >
            <option value="DIRECT_CONFIRM">
              บันทึกและยืนยันเข้ากองกลางทันที
            </option>
            <option value="SUBMIT_REQUEST">ส่งเป็นรายการรอตรวจสอบ</option>
          </Select>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label htmlFor="contrib-amount" className="mb-0">
              จำนวนเงิน (บาท)
            </Label>
            {defaultContributionAmount && Number(defaultContributionAmount) > 0 ? (
              <button
                type="button"
                onClick={() => setAmount(defaultContributionAmount)}
                className="rounded-lg bg-[#FBE8EF] px-2 py-0.5 text-[11px] font-semibold text-[#8E3556] hover:bg-[#F5D6E1] cursor-pointer"
              >
                ใช้ยอดสมทบ {defaultContributionAmount}
              </button>
            ) : null}
          </div>
          <Input
            id="contrib-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            placeholder={defaultContributionAmount || "0.00"}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="contrib-type">ประเภทรายการรับ</Label>
          <Select
            id="contrib-type"
            value={type}
            onChange={(e) =>
              setType(
                e.target.value as
                  | "MEMBER_CONTRIBUTION"
                  | "INITIAL_FUND"
                  | "REFUND"
                  | "OTHER"
              )
            }
          >
            <option value="MEMBER_CONTRIBUTION">เงินสมทบกองกลาง</option>
            <option value="INITIAL_FUND">เงินตั้งต้นกองกลาง</option>
            <option value="REFUND">เงินคืนจากร้านค้า/ยกเลิกรายการ</option>
            <option value="OTHER">อื่น ๆ</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {canDirectConfirm && members.length > 0 ? (
          <div>
            <Label htmlFor="contrib-user">ผู้โอน / ผู้สมทบ</Label>
            <Select
              id="contrib-user"
              value={contributorUserId}
              onChange={(e) => setContributorUserId(e.target.value)}
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        <div>
          <Label htmlFor="contrib-method">วิธีชำระ</Label>
          <Select
            id="contrib-method"
            value={paymentMethod}
            onChange={(e) =>
              setPaymentMethod(
                e.target.value as "BANK_TRANSFER" | "CASH" | "CARD" | "OTHER"
              )
            }
          >
            <option value="BANK_TRANSFER">โอนผ่านธนาคาร / พร้อมเพย์</option>
            <option value="CASH">เงินสด</option>
            <option value="CARD">บัตรเครดิต/เดบิต</option>
            <option value="OTHER">อื่น ๆ</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contrib-received-at">วัน–เวลาโอน (ดึงจากสลิปอัตโนมัติ)</Label>
          <Input
            id="contrib-received-at"
            type="datetime-local"
            value={receivedAtLocal}
            onChange={(e) => setReceivedAtLocal(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="contrib-note">หมายเหตุ (ไม่บังคับ)</Label>
          <Input
            id="contrib-note"
            placeholder="เช่น เงินกองกลางรอบแรก หรือชื่อผู้โอน"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={submitting}
        className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
      >
        <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
        {submitting
          ? "กำลังบันทึก..."
          : mode === "DIRECT_CONFIRM"
            ? "บันทึกรับเข้ากองกลาง"
            : "ส่งคำขอแจ้งโอน"}
      </Button>
    </form>
  );
}
