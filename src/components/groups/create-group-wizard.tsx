"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Calendar, Landmark, PiggyBank, Sparkles, Target } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function CreateGroupWizard() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [initialAmount, setInitialAmount] = React.useState("");
  const [targetAmount, setTargetAmount] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [receivingBankName, setReceivingBankName] = React.useState("");
  const [receivingAccountNo, setReceivingAccountNo] = React.useState("");
  const [receivingAccountName, setReceivingAccountName] = React.useState("");
  const [defaultContributionAmount, setDefaultContributionAmount] =
    React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (startDate && endDate && startDate > endDate) {
      setError("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด");
      return;
    }

    setSubmitting(true);
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `grp-${Date.now()}-${Math.random()}`;

    try {
      const res = await fetch("/api/v1/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          name,
          description: description || undefined,
          initialAmount: initialAmount || "0.00",
          targetAmount: targetAmount || null,
          startDate: startDate || null,
          endDate: endDate || null,
          receivingBankName: receivingBankName || null,
          receivingAccountNo: receivingAccountNo || null,
          receivingAccountName: receivingAccountName || null,
          defaultContributionAmount: defaultContributionAmount || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { organizationId: string; fundId: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "สร้างกลุ่มไม่สำเร็จ");
        return;
      }

      router.push(`/funds/${json.data.fundId}/overview`);
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? <Alert variant="danger">{error}</Alert> : null}

      <div>
        <Label htmlFor="group-name">ชื่อกลุ่ม / ชื่อทริป</Label>
        <Input
          id="group-name"
          placeholder="เช่น เที่ยวเลย, ทริปเชียงใหม่, ค่าบ้านร่วมกัน"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label
            htmlFor="group-initial-amount"
            className="flex items-center gap-1.5"
          >
            <PiggyBank className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            เงินกองกลางตั้งต้น (บาท)
          </Label>
          <Input
            id="group-initial-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="เช่น 5000 (เว้นว่างได้)"
            value={initialAmount}
            onChange={(e) => setInitialAmount(e.target.value)}
          />
          <p className="mt-1 text-xs text-[#82747A]">
            หากกรอก ระบบจะลงบัญชีเงินเข้าตั้งต้นให้อัตโนมัติทันที
          </p>
        </div>

        <div>
          <Label
            htmlFor="group-target-amount"
            className="flex items-center gap-1.5"
          >
            <Target className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            เป้าหมาย / งบประมาณ (บาท)
          </Label>
          <Input
            id="group-target-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="เช่น 20000 (ไม่บังคับ)"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label
            htmlFor="group-start-date"
            className="flex items-center gap-1.5"
          >
            <Calendar className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            วันที่เริ่มต้น (ไม่บังคับ)
          </Label>
          <Input
            id="group-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="group-end-date" className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            วันที่สิ้นสุด (ไม่บังคับ)
          </Label>
          <Input
            id="group-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[#382D32]">
            <Landmark className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            บัญชีรับโอนกองกลาง &amp; ยอดสมทบต่อคน (สร้าง QR พร้อมเพย์อัตโนมัติ — ไม่บังคับ)
          </p>
          <p className="text-xs text-[#82747A]">
            ใส่เบอร์พร้อมเพย์และยอดสมทบต่อคน (เช่น 2,500) ระบบจะสร้าง QR Code ให้สมาชิกสแกนโอนได้ทันที
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="group-recv-bank">ธนาคาร / พร้อมเพย์</Label>
            <Input
              id="group-recv-bank"
              placeholder="เช่น พร้อมเพย์, ธนาคารกสิกรไทย (KBank)"
              value={receivingBankName}
              onChange={(e) => setReceivingBankName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="group-recv-no">เบอร์พร้อมเพย์ / เลขที่บัญชี</Label>
            <Input
              id="group-recv-no"
              placeholder="เช่น 081-234-5678 (สร้าง QR ได้ทันที)"
              value={receivingAccountNo}
              onChange={(e) => setReceivingAccountNo(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="group-recv-name">ชื่อบัญชี (เจ้าของบัญชีกลาง)</Label>
            <Input
              id="group-recv-name"
              placeholder="เช่น นายปีเตอร์ ใจดี"
              value={receivingAccountName}
              onChange={(e) => setReceivingAccountName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="group-default-contrib">
              ยอดสมทบต่อคน (บาท — สำหรับ QR)
            </Label>
            <Input
              id="group-default-contrib"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="เช่น 2500 (เว้นว่างได้)"
              value={defaultContributionAmount}
              onChange={(e) => setDefaultContributionAmount(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div>
        <Label htmlFor="group-description">รายละเอียดเพิ่มเติม (ไม่บังคับ)</Label>
        <Textarea
          id="group-description"
          rows={2}
          placeholder="เช่น เลขบัญชีรับโอนกองกลาง หรือหมายเหตุทริป"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3 text-xs text-[#82747A]">
        <p className="flex items-center gap-1.5 font-medium text-[#382D32]">
          <Sparkles className="h-3.5 w-3.5 text-[#D96C91]" aria-hidden="true" />
          พร้อมใช้งานทันทีแบบผสม (เก็บกองกลาง + หารค่าใช้จ่ายร่วม)
        </p>
        <p className="mt-0.5">
          บันทึกเงินเข้า-ออกได้ทันที ไม่ต้องรออนุมัติ และเชิญเพื่อนด้วยลิงก์เข้ากลุ่มอัตโนมัติได้เลย
        </p>
      </div>

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        {submitting ? "กำลังสร้างกลุ่มและกองกลาง..." : "สร้างกลุ่มและเริ่มใช้งาน"}
      </Button>
    </form>
  );
}
