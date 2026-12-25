"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Split } from "lucide-react";
import { SlipScannerDropzone } from "@/components/financial/slip-scanner-dropzone";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { ExpenseCategoryDTO } from "@/modules/expenses/expenses.service";
import type { FundMemberDTO } from "@/modules/funds/funds.service";
import type { ParsedSlipResultDTO } from "@/modules/slips/slip-parser.service";

interface ExpenseFormProps {
  fundId: string;
  categories: ExpenseCategoryDTO[];
  members: FundMemberDTO[];
  currentUserId: string;
  canRecordFundMoney?: boolean;
  defaultFundingSource?: "FUND_MONEY" | "OUT_OF_POCKET";
  onSuccess?: () => void;
}

export function ExpenseForm({
  fundId,
  categories,
  members,
  currentUserId,
  canRecordFundMoney = true,
  defaultFundingSource = "FUND_MONEY",
  onSuccess,
}: ExpenseFormProps) {
  const router = useRouter();
  const [fundingSource, setFundingSource] = React.useState<
    "FUND_MONEY" | "OUT_OF_POCKET"
  >(canRecordFundMoney ? defaultFundingSource : "OUT_OF_POCKET");
  const [splitMethod, setSplitMethod] = React.useState<
    "NONE" | "EQUAL" | "PERCENTAGE" | "CUSTOM"
  >(canRecordFundMoney && defaultFundingSource === "FUND_MONEY" ? "NONE" : "EQUAL");
  const [selectedParticipantIds, setSelectedParticipantIds] = React.useState<
    string[]
  >(() => members.map((m) => m.userId));
  const [perMemberValues, setPerMemberValues] = React.useState<
    Record<string, string>
  >({});

  const [categoryId, setCategoryId] = React.useState(categories[0]?.id ?? "");
  const [amount, setAmount] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [vendorName, setVendorName] = React.useState("");
  const [incurredAtLocal, setIncurredAtLocal] = React.useState("");
  const [paidByUserId, setPaidByUserId] = React.useState(currentUserId);
  const [paymentMethod, setPaymentMethod] = React.useState<
    "BANK_TRANSFER" | "CASH" | "CARD" | "OTHER"
  >("BANK_TRANSFER");
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  function toggleParticipant(uid: string) {
    setSelectedParticipantIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  }

  function handleFundingSourceChange(next: "FUND_MONEY" | "OUT_OF_POCKET") {
    setFundingSource(next);
    if (next === "OUT_OF_POCKET" && splitMethod === "NONE") {
      setSplitMethod("EQUAL");
    }
  }

  function handleSlipParsed(parsed: ParsedSlipResultDTO) {
    if (parsed.amount) {
      setAmount(parsed.amount);
    }
    if (parsed.qrVerified || parsed.bankName) {
      setPaymentMethod("BANK_TRANSFER");
    }
    if (parsed.occurredAtLocal) {
      setIncurredAtLocal(parsed.occurredAtLocal);
    }
    if (parsed.vendorName) {
      setVendorName(parsed.vendorName);
    }
    if (parsed.description) {
      setDescription(parsed.description);
    }
    if (parsed.suggestedCategoryCode) {
      const matched = categories.find(
        (c) => c.code.toUpperCase() === parsed.suggestedCategoryCode
      );
      if (matched) {
        setCategoryId(matched.id);
      }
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

    const shares =
      splitMethod === "NONE"
        ? []
        : selectedParticipantIds.map((uid) => ({
            userId: uid,
            ...(splitMethod === "PERCENTAGE"
              ? { percent: perMemberValues[uid] ?? "" }
              : {}),
            ...(splitMethod === "CUSTOM"
              ? { customAmount: perMemberValues[uid] ?? "" }
              : {}),
          }));

    try {
      const res = await fetch(`/api/v1/funds/${fundId}/expenses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          categoryId,
          amount,
          description,
          vendorName,
          ...(incurredAtLocal
            ? { incurredAt: new Date(`${incurredAtLocal}:00+07:00`).toISOString() }
            : {}),
          paidByUserId,
          paymentMethod,
          fundingSource,
          splitMethod,
          shares,
        }),
      });
      const json = (await res.json()) as {
        data?: {
          expense: {
            id: string;
            status: "POSTED" | "APPROVED" | "PENDING_APPROVAL";
            requiredApprovals: number;
            referenceNumber: string | null;
          };
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "บันทึกรายจ่ายไม่สำเร็จ",
        });
        return;
      }

      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("entityType", "EXPENSE");
        fd.append("entityId", json.data.expense.id);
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
            text: `บันทึกรายจ่ายแล้ว แต่แนบใบเสร็จไม่สำเร็จ: ${upJson.error?.message ?? ""}`,
          });
          router.refresh();
          return;
        }
      }

      setAmount("");
      setDescription("");
      setVendorName("");
      setIncurredAtLocal("");
      setFile(null);
      setMessage({
        type: "success",
        text:
          json.data.expense.status === "POSTED"
            ? `บันทึกรายจ่ายและลงสมุดบัญชีเรียบร้อย (${json.data.expense.referenceNumber ?? ""})`
            : json.data.expense.status === "APPROVED"
              ? "บันทึกรายจ่ายหารร่วมและคำนวณส่วนแบ่งเรียบร้อยแล้ว (ดูยอดสรุปได้ที่แท็บหารยอด)"
              : `ส่งคำขออนุมัติรายจ่ายเรียบร้อย (ต้องอนุมัติ ${json.data.expense.requiredApprovals} คน ยังไม่หักยอดยืนยัน)`,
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
        mode="EXPENSE"
        file={file}
        onFileSelected={setFile}
        onParsed={handleSlipParsed}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="exp-source">แหล่งเงินที่ใช้จ่าย</Label>
          <Select
            id="exp-source"
            value={fundingSource}
            onChange={(e) =>
              handleFundingSourceChange(
                e.target.value as "FUND_MONEY" | "OUT_OF_POCKET"
              )
            }
          >
            {canRecordFundMoney ? (
              <option value="FUND_MONEY">
                จ่ายจากเงินกองกลาง (ตัดยอดกองกลางทันที)
              </option>
            ) : null}
            <option value="OUT_OF_POCKET">
              สมาชิกสำรองจ่าย — หารเพื่อน (ไม่ตัดยอดกองกลาง)
            </option>
          </Select>
          <p className="mt-1 text-[11px] text-[#82747A]">
            {fundingSource === "FUND_MONEY"
              ? "ระบบจะตัดยอดเงินคงเหลือของกองกลางทันทีที่บันทึก"
              : "ไม่ตัดยอดกองกลาง — ระบบจะคำนวณยอดโอนคืนระหว่างเพื่อนในแท็บ หารยอด"}
          </p>
        </div>

        <div>
          <Label htmlFor="exp-split">การหารค่าใช้จ่าย</Label>
          <Select
            id="exp-split"
            value={splitMethod}
            onChange={(e) =>
              setSplitMethod(
                e.target.value as "NONE" | "EQUAL" | "PERCENTAGE" | "CUSTOM"
              )
            }
          >
            {fundingSource === "FUND_MONEY" ? (
              <option value="NONE">ไม่หารรายคน (ใช้กองกลางรวม)</option>
            ) : null}
            <option value="EQUAL">หารเท่ากันตามผู้เข้าร่วม</option>
            <option value="PERCENTAGE">หารตามสัดส่วน (%)</option>
            <option value="CUSTOM">กำหนดจำนวนเงินแต่ละคน</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="exp-amount">จำนวนเงินรวม (บาท)</Label>
          <Input
            id="exp-amount"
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

        <div>
          <Label htmlFor="exp-cat">หมวดค่าใช้จ่าย</Label>
          <Select
            id="exp-cat"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="exp-desc">รายละเอียดรายจ่าย</Label>
        <Input
          id="exp-desc"
          placeholder="เช่น ค่าอาหารกลางวัน 6 คน, ค่าน้ำมันรถตู้"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="exp-vendor">ร้านค้า / ผู้รับเงิน (ไม่บังคับ)</Label>
          <Input
            id="exp-vendor"
            placeholder="เช่น ร้านครัวริมโขง, ปตท."
            value={vendorName}
            onChange={(e) => setVendorName(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="exp-method">วิธีจ่ายเงิน</Label>
          <Select
            id="exp-method"
            value={paymentMethod}
            onChange={(e) =>
              setPaymentMethod(
                e.target.value as "BANK_TRANSFER" | "CASH" | "CARD" | "OTHER"
              )
            }
          >
            <option value="BANK_TRANSFER">โอนเงิน / สแกน QR</option>
            <option value="CASH">เงินสด</option>
            <option value="CARD">บัตรเครดิต/เดบิต</option>
            <option value="OTHER">อื่น ๆ</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="exp-incurred-at">วัน–เวลาที่จ่าย (ดึงจากสลิปอัตโนมัติ)</Label>
          <Input
            id="exp-incurred-at"
            type="datetime-local"
            value={incurredAtLocal}
            onChange={(e) => setIncurredAtLocal(e.target.value)}
          />
        </div>

        {members.length > 0 ? (
          <div>
            <Label htmlFor="exp-paidby">ผู้จ่ายเงินจริง</Label>
            <Select
              id="exp-paidby"
              value={paidByUserId}
              onChange={(e) => setPaidByUserId(e.target.value)}
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      {splitMethod !== "NONE" && members.length > 0 ? (
        <div className="space-y-3 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[#382D32]">
            <Split className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            เลือกผู้ร่วมหาร ({selectedParticipantIds.length} คน)
          </p>
          <div className="space-y-2">
            {members.map((m) => {
              const checked = selectedParticipantIds.includes(m.userId);
              return (
                <div
                  key={m.userId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0E4E8] bg-white px-3 py-2"
                >
                  <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-[#382D32]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParticipant(m.userId)}
                      className="h-4 w-4 accent-[#D96C91]"
                    />
                    <span>{m.displayName}</span>
                  </label>
                  {checked && splitMethod !== "EQUAL" ? (
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder={
                        splitMethod === "PERCENTAGE" ? "% (รวม 100)" : "บาท"
                      }
                      value={perMemberValues[m.userId] ?? ""}
                      onChange={(e) =>
                        setPerMemberValues((prev) => ({
                          ...prev,
                          [m.userId]: e.target.value,
                        }))
                      }
                      className="min-h-10 w-32 text-sm"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <Button
        type="submit"
        variant="danger"
        size="lg"
        fullWidth
        loading={submitting}
      >
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        {submitting
          ? "กำลังบันทึก..."
          : fundingSource === "OUT_OF_POCKET"
            ? "บันทึกจ่ายหารร่วม"
            : "บันทึกจ่าย"}
      </Button>
    </form>
  );
}
