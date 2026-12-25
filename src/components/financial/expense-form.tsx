"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Paperclip } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { ExpenseCategoryDTO } from "@/modules/expenses/expenses.service";
import type { FundMemberDTO } from "@/modules/funds/funds.service";

interface ExpenseFormProps {
  fundId: string;
  categories: ExpenseCategoryDTO[];
  members: FundMemberDTO[];
  currentUserId: string;
  onSuccess?: () => void;
}

export function ExpenseForm({
  fundId,
  categories,
  members,
  currentUserId,
  onSuccess,
}: ExpenseFormProps) {
  const router = useRouter();
  const [categoryId, setCategoryId] = React.useState(categories[0]?.id ?? "");
  const [amount, setAmount] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [vendorName, setVendorName] = React.useState("");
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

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
          paidByUserId,
          paymentMethod,
        }),
      });
      const json = (await res.json()) as {
        data?: {
          expense: {
            id: string;
            status: "POSTED" | "PENDING_APPROVAL";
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
      setFile(null);
      setMessage({
        type: "success",
        text:
          json.data.expense.status === "POSTED"
            ? `บันทึกรายจ่ายและลงสมุดบัญชีเรียบร้อย (${json.data.expense.referenceNumber ?? ""})`
            : "บันทึกรายจ่ายในสถานะรออนุมัติเรียบร้อย (ยังไม่หักยอดคงเหลือยืนยันตามนโยบายกองทุน)",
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="exp-amount">จำนวนเงิน (บาท)</Label>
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

      <div>
        <Label htmlFor="exp-file" className="flex items-center gap-1.5">
          <Paperclip className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
          แนบใบเสร็จ / สลิป (ถ่ายรูปหรือเลือกไฟล์ สูงสุด 5 MB)
        </Label>
        <input
          id="exp-file"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full rounded-xl border border-[#F0E4E8] bg-white px-3 py-2.5 text-sm text-[#382D32] file:mr-3 file:rounded-lg file:border-0 file:bg-[#FBE8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#8E3556]"
        />
      </div>

      <Button
        type="submit"
        variant="danger"
        size="lg"
        fullWidth
        loading={submitting}
      >
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        {submitting ? "กำลังบันทึก..." : "บันทึกรายจ่าย"}
      </Button>
    </form>
  );
}
