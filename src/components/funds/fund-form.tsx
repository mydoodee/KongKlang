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
    fund?.type ?? "GENERAL"
  );
  const [fundMode, setFundMode] = React.useState<FundDetailDTO["mode"]>(
    fund?.mode ?? "SHARED_FUND"
  );
  const [targetAmount, setTargetAmount] = React.useState(
    fund?.targetAmount ?? ""
  );
  const [startDate, setStartDate] = React.useState(fund?.startDate ?? "");
  const [endDate, setEndDate] = React.useState(fund?.endDate ?? "");
  const [status, setStatus] = React.useState<FundDetailDTO["status"]>(
    fund?.status ?? "ACTIVE"
  );
  const [approvalMode, setApprovalMode] = React.useState<
    "NONE" | "THRESHOLD" | "ALL"
  >(fund?.policy.approvalMode ?? "THRESHOLD");
  const [requireSeparationOfDuties, setRequireSeparationOfDuties] =
    React.useState(fund?.policy.requireSeparationOfDuties ?? true);
  const [managerApprovalLimit, setManagerApprovalLimit] = React.useState(
    fund?.policy.managerApprovalLimit ?? "1000.00"
  );
  const [singleApproverLimit, setSingleApproverLimit] = React.useState(
    fund?.policy.singleApproverLimit ?? "5000.00"
  );
  const [lowBalanceAlertAmount, setLowBalanceAlertAmount] = React.useState(
    fund?.policy.lowBalanceAlertAmount ?? ""
  );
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

      const policyPayload = {
        approvalMode,
        requireSeparationOfDuties,
        managerApprovalLimit: managerApprovalLimit || "1000.00",
        singleApproverLimit: singleApproverLimit || "5000.00",
        lowBalanceAlertAmount: lowBalanceAlertAmount || null,
      };

      const body =
        mode === "create"
          ? {
              organizationId,
              departmentId: departmentId || null,
              code,
              name,
              description,
              type,
              mode: fundMode,
              currency: "THB",
              initialAmount: "0.00",
              targetAmount: targetAmount || null,
              startDate: startDate || null,
              endDate: endDate || null,
              status: status === "DRAFT" ? "DRAFT" : "ACTIVE",
              policy: policyPayload,
            }
          : {
              name,
              description,
              departmentId: departmentId || null,
              type,
              mode: fundMode,
              targetAmount: targetAmount || null,
              startDate: startDate || null,
              endDate: endDate || null,
              ...(fund?.permissions.canUpdateStatus ? { status } : {}),
              ...(fund?.permissions.canUpdatePolicy
                ? { policy: policyPayload }
                : {}),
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
          text: json.error?.message ?? "ไม่สามารถบันทึกกองทุนได้",
        });
        return;
      }

      if (mode === "create" && json.data?.fund) {
        router.push(`/funds/${json.data.fund.id}/overview`);
        router.refresh();
        return;
      }

      setMessage({ type: "success", text: "บันทึกข้อมูลกองทุนเรียบร้อยแล้ว" });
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
          <Label htmlFor="fund-org">กลุ่มหรือองค์กร</Label>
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
          <Label htmlFor="fund-name">ชื่อกองทุน</Label>
          <Input
            id="fund-name"
            placeholder="เช่น กองกลางทริปเชียงคาน, กองกลางฝ่ายการตลาด"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="fund-code">รหัสกองทุน</Label>
          <Input
            id="fund-code"
            placeholder="เช่น TRIP-2026, MKT-Q1"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={mode === "edit"}
            required
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="fund-type">ประเภทกองทุน</Label>
          <Select
            id="fund-type"
            value={type}
            onChange={(e) => setType(e.target.value as FundDetailDTO["type"])}
          >
            <option value="GENERAL">ทั่วไป</option>
            <option value="TRIP">ทริปท่องเที่ยว</option>
            <option value="FAMILY">ครอบครัว</option>
            <option value="ACTIVITY">กิจกรรม / งานเลี้ยง</option>
            <option value="DEPARTMENT">แผนก</option>
            <option value="PROJECT">โครงการ</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="fund-mode">รูปแบบการใช้งาน</Label>
          <Select
            id="fund-mode"
            value={fundMode}
            onChange={(e) =>
              setFundMode(e.target.value as FundDetailDTO["mode"])
            }
          >
            <option value="SHARED_FUND">เงินกองกลาง (Shared Fund)</option>
            <option value="SHARED_EXPENSE">หารค่าใช้จ่าย (Shared Expense)</option>
            <option value="HYBRID">ผสม (Hybrid)</option>
          </Select>
        </div>
      </div>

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

      <div>
        <Label htmlFor="fund-desc">คำอธิบาย (ไม่บังคับ)</Label>
        <Textarea
          id="fund-desc"
          placeholder="ระบุรายละเอียดหรือกติกาการใช้เงินกองกลางนี้"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="fund-target">เป้าหมาย / งบประมาณ (บาท)</Label>
          <Input
            id="fund-target"
            type="number"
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

      {mode === "edit" && fund?.permissions.canUpdateStatus ? (
        <div>
          <Label htmlFor="fund-status">สถานะกองทุน</Label>
          <Select
            id="fund-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as FundDetailDTO["status"])
            }
          >
            <option value="DRAFT">ฉบับร่าง (Draft)</option>
            <option value="ACTIVE">เปิดใช้งาน (Active)</option>
            <option value="FROZEN">ระงับชั่วคราว (Frozen)</option>
            <option value="CLOSED">ปิดกองทุน (Closed)</option>
            <option value="ARCHIVED">เก็บถาวร (Archived)</option>
          </Select>
        </div>
      ) : null}

      {mode === "create" || fund?.permissions.canUpdatePolicy ? (
        <div className="space-y-4 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
          <h3 className="text-sm font-semibold text-[#382D32]">
            นโยบายการอนุมัติและแจ้งเตือน
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="policy-mode">รูปแบบการอนุมัติ</Label>
              <Select
                id="policy-mode"
                value={approvalMode}
                onChange={(e) =>
                  setApprovalMode(
                    e.target.value as "NONE" | "THRESHOLD" | "ALL"
                  )
                }
              >
                <option value="NONE">ไม่ต้องอนุมัติ</option>
                <option value="THRESHOLD">อนุมัติตามวงเงิน</option>
                <option value="ALL">ต้องอนุมัติทุกรายการ</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="policy-low-alert">แจ้งเตือนเมื่อยอดต่ำกว่า (บาท)</Label>
              <Input
                id="policy-low-alert"
                type="number"
                step="0.01"
                min="0"
                placeholder="เช่น 2000"
                value={lowBalanceAlertAmount}
                onChange={(e) => setLowBalanceAlertAmount(e.target.value)}
              />
            </div>
          </div>

          {approvalMode === "THRESHOLD" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="policy-mgr-limit">
                  วงเงินผู้จัดการกองทุน (บาท)
                </Label>
                <Input
                  id="policy-mgr-limit"
                  type="number"
                  step="0.01"
                  min="0"
                  value={managerApprovalLimit}
                  onChange={(e) => setManagerApprovalLimit(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="policy-single-limit">
                  วงเงินผู้อนุมัติ 1 คน (บาท)
                </Label>
                <Input
                  id="policy-single-limit"
                  type="number"
                  step="0.01"
                  min="0"
                  value={singleApproverLimit}
                  onChange={(e) => setSingleApproverLimit(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#382D32]">
            <input
              type="checkbox"
              checked={requireSeparationOfDuties}
              onChange={(e) => setRequireSeparationOfDuties(e.target.checked)}
              className="h-5 w-5 rounded accent-[#D96C91]"
            />
            <span>เปิดใช้ Separation of Duties (ผู้สร้างรายการไม่สามารถอนุมัติรายการตัวเอง)</span>
          </label>
        </div>
      ) : null}

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        {submitting
          ? "กำลังบันทึก..."
          : mode === "create"
            ? "สร้างกองทุน"
            : "บันทึกการตั้งค่ากองทุน"}
      </Button>
    </form>
  );
}
