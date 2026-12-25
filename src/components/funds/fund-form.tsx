"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FundDetailDTO } from "@/modules/funds/funds.service";
import type {
  DepartmentDTO,
  OrganizationSummaryDTO,
} from "@/modules/organizations/organizations.service";

interface FundFormProps {
  mode: "create" | "edit";
  organizations?: OrganizationSummaryDTO[];
  defaultOrganizationId?: string;
  departments?: DepartmentDTO[];
  fund?: FundDetailDTO;
}

export function FundForm({
  mode,
  organizations = [],
  defaultOrganizationId,
  departments = [],
  fund,
}: FundFormProps) {
  const router = useRouter();
  const [organizationId, setOrganizationId] = React.useState(
    fund?.organizationId ??
      defaultOrganizationId ??
      organizations[0]?.id ??
      ""
  );
  const [departmentId, setDepartmentId] = React.useState(
    fund?.departmentId ?? ""
  );
  const [code, setCode] = React.useState(fund?.code ?? "");
  const [name, setName] = React.useState(fund?.name ?? "");
  const [description, setDescription] = React.useState(fund?.description ?? "");
  const [type, setType] = React.useState<FundDetailDTO["type"]>(
    fund?.type ?? "TRIP"
  );
  const [targetAmount, setTargetAmount] = React.useState(
    fund?.targetAmount ?? ""
  );
  const [startDate, setStartDate] = React.useState(fund?.startDate ?? "");
  const [endDate, setEndDate] = React.useState(fund?.endDate ?? "");
  const [receivingBankName, setReceivingBankName] = React.useState(
    fund?.receivingBankName ?? ""
  );
  const [receivingAccountNo, setReceivingAccountNo] = React.useState(
    fund?.receivingAccountNo ?? ""
  );
  const [receivingAccountName, setReceivingAccountName] = React.useState(
    fund?.receivingAccountName ?? ""
  );
  const [defaultContributionAmount, setDefaultContributionAmount] =
    React.useState(fund?.defaultContributionAmount ?? "");
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const endpoint =
        mode === "create" ? "/api/v1/funds" : `/api/v1/funds/${fund?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const body =
        mode === "create"
          ? {
              organizationId,
              departmentId: departmentId || null,
              code,
              name,
              description,
              type,
              mode: "HYBRID" as const,
              currency: "THB",
              initialAmount: "0.00",
              targetAmount: targetAmount || null,
              startDate: startDate || null,
              endDate: endDate || null,
              receivingBankName: receivingBankName || null,
              receivingAccountNo: receivingAccountNo || null,
              receivingAccountName: receivingAccountName || null,
              defaultContributionAmount: defaultContributionAmount || null,
              status: "ACTIVE" as const,
              policy: {
                approvalMode: "NONE" as const,
                requireSeparationOfDuties: false,
                managerApprovalLimit: "0.00",
                singleApproverLimit: "0.00",
                lowBalanceAlertAmount: null,
              },
            }
          : {
              name,
              description,
              departmentId: departmentId || null,
              type,
              mode: "HYBRID" as const,
              targetAmount: targetAmount || null,
              startDate: startDate || null,
              endDate: endDate || null,
              receivingBankName: receivingBankName || null,
              receivingAccountNo: receivingAccountNo || null,
              receivingAccountName: receivingAccountName || null,
              defaultContributionAmount: defaultContributionAmount || null,
            };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        data?: { fund: { id: string } };
        error?: { message?: string };
      };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ไม่สามารถบันทึกข้อมูลได้",
        });
        return;
      }

      if (mode === "create" && json.data?.fund) {
        router.push(`/funds/${json.data.fund.id}/overview`);
        router.refresh();
        return;
      }

      setMessage({ type: "success", text: "บันทึกการตั้งค่าเรียบร้อยแล้ว" });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      {mode === "create" ? (
        <div>
          <Label htmlFor="fund-org">กลุ่ม</Label>
          <Select
            id="fund-org"
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
            required
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name} ({org.myRoleLabel})
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="fund-name">ชื่อกลุ่ม / กองกลาง</Label>
          <Input
            id="fund-name"
            placeholder="เช่น เที่ยวเลย, ทริปเชียงคาน"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="fund-type">ประเภทกิจกรรม</Label>
          <Select
            id="fund-type"
            value={type}
            onChange={(e) => setType(e.target.value as FundDetailDTO["type"])}
          >
            <option value="TRIP">ทริปท่องเที่ยว</option>
            <option value="ACTIVITY">กิจกรรม / งานเลี้ยง</option>
            <option value="FAMILY">ครอบครัว</option>
            <option value="GENERAL">ทั่วไป</option>
            <option value="PROJECT">โครงการ</option>
            <option value="DEPARTMENT">แผนก</option>
          </Select>
        </div>
      </div>

      {mode === "create" ? (
        <div>
          <Label htmlFor="fund-code">รหัสอ้างอิง</Label>
          <Input
            id="fund-code"
            placeholder="เช่น TRIP-2026"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />
        </div>
      ) : null}

      {departments.length > 0 ? (
        <div>
          <Label htmlFor="fund-dept">แผนกที่สังกัด (ไม่บังคับ)</Label>
          <Select
            id="fund-dept"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">ไม่ระบุแผนก</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="fund-target">เป้าหมาย / งบประมาณ (บาท)</Label>
          <Input
            id="fund-target"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="เช่น 20000"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="fund-start">วันที่เริ่มต้น</Label>
          <Input
            id="fund-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="fund-end">วันที่สิ้นสุด</Label>
          <Input
            id="fund-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-[#382D32]">
            บัญชีรับโอนกองกลาง &amp; ยอดสมทบต่อคน (QR พร้อมเพย์)
          </p>
          <p className="text-xs text-[#82747A]">
            ใส่เบอร์พร้อมเพย์และยอดสมทบต่อคน (เช่น 2,500) ระบบจะสร้าง QR Code ให้สมาชิกสแกนโอนและช่วยตรวจชื่อผู้รับบนสลิปให้
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="fund-recv-bank">ธนาคาร / พร้อมเพย์</Label>
            <Input
              id="fund-recv-bank"
              placeholder="เช่น พร้อมเพย์, ธนาคารกสิกรไทย (KBank)"
              value={receivingBankName}
              onChange={(e) => setReceivingBankName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fund-recv-no">เบอร์พร้อมเพย์ / เลขที่บัญชี</Label>
            <Input
              id="fund-recv-no"
              placeholder="เช่น 081-234-5678 (สร้าง QR ได้ทันที)"
              value={receivingAccountNo}
              onChange={(e) => setReceivingAccountNo(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="fund-recv-name">ชื่อบัญชี (เจ้าของบัญชีกลาง)</Label>
            <Input
              id="fund-recv-name"
              placeholder="เช่น นายปีเตอร์ ใจดี"
              value={receivingAccountName}
              onChange={(e) => setReceivingAccountName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fund-default-contrib">
              ยอดสมทบต่อคน (บาท — สำหรับ QR)
            </Label>
            <Input
              id="fund-default-contrib"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="เช่น 2500"
              value={defaultContributionAmount}
              onChange={(e) => setDefaultContributionAmount(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div>
        <Label htmlFor="fund-desc">คำอธิบาย (ไม่บังคับ)</Label>
        <Textarea
          id="fund-desc"
          placeholder="ระบุรายละเอียดหรือเลขบัญชีรับโอนกองกลาง"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        {submitting
          ? "กำลังบันทึก..."
          : mode === "create"
            ? "สร้างกองกลาง"
            : "บันทึกการตั้งค่า"}
      </Button>
    </form>
  );
}
