import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, ShieldCheck, Users } from "lucide-react";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  APPROVAL_MODE_LABELS,
  formatCurrency,
  FUND_MODE_LABELS,
  FUND_STATUS_LABELS,
  FUND_TYPE_LABELS,
} from "@/lib/formatters";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";

export const metadata: Metadata = {
  title: "ภาพรวมกองกลาง",
};

export const dynamic = "force-dynamic";

export default async function FundOverviewPage({
  params,
}: {
  params: Promise<{ fundId: string }>;
}) {
  const user = await requirePageUser();
  const { fundId } = await params;

  let fund;
  try {
    fund = await createFundsService().getFundDetail(user.id, fundId);
  } catch {
    notFound();
  }

  const navItems = [
    { href: `/funds/${fundId}/overview`, label: "ภาพรวม" },
    { href: `/funds/${fundId}/members`, label: "สมาชิก" },
    { href: `/funds/${fundId}/settings`, label: "ตั้งค่าและนโยบาย" },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
            {fund.departmentName ? ` · แผนก ${fund.departmentName}` : ""}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#382D32]">{fund.name}</h1>
            <Badge variant="primary">{fund.myRoleLabel}</Badge>
            <Badge variant="success">
              {FUND_STATUS_LABELS[fund.status] ?? fund.status}
            </Badge>
          </div>
          {fund.description ? (
            <p className="mt-1 text-sm text-[#82747A]">{fund.description}</p>
          ) : null}
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {/* Confirmed Balance Card */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#82747A]">
            ยอดคงเหลือที่ยืนยันแล้ว ({fund.currency})
          </p>
          <p className="mt-1 text-3xl font-bold text-[#382D32] tabular-nums">
            {formatCurrency(fund.confirmedBalance, fund.currency)}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">เงินเข้ายืนยันแล้ว</p>
              <p className="mt-1 font-semibold text-[#39866A] tabular-nums">
                {formatCurrency("0.00", fund.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">เงินออกยืนยันแล้ว</p>
              <p className="mt-1 font-semibold text-[#C65C64] tabular-nums">
                {formatCurrency("0.00", fund.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">เป้าหมาย / งบประมาณ</p>
              <p className="mt-1 font-semibold text-[#382D32] tabular-nums">
                {fund.targetAmount
                  ? formatCurrency(fund.targetAmount, fund.currency)
                  : "ไม่กำหนด"}
              </p>
            </div>
            <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
              <p className="text-xs text-[#82747A]">สมาชิกกองทุน</p>
              <p className="mt-1 flex items-center gap-1 font-semibold text-[#382D32]">
                <Users className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
                {fund.memberCount} คน
              </p>
            </div>
          </div>

          <Alert variant="info" className="mt-4">
            ระบบบันทึกเงินเข้า รายจ่าย แนบสลิป และสมุดบัญชีคู่ (Double-entry Ledger)
            จะเปิดใช้งานใน Phase 2 — ยอดคงเหลือจะคำนวณจากรายการที่ยืนยันเท่านั้น
          </Alert>
        </CardContent>
      </Card>

      {/* Policy & Metadata */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck
                className="h-4 w-4 text-[#D96C91]"
                aria-hidden="true"
              />
              รายละเอียดและนโยบายอนุมัติ
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2 border-b border-[#F0E4E8] pb-2">
              <span className="text-[#82747A]">ประเภท</span>
              <span className="font-medium">
                {FUND_TYPE_LABELS[fund.type] ?? fund.type}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#F0E4E8] pb-2">
              <span className="text-[#82747A]">โหมด</span>
              <span className="font-medium">
                {FUND_MODE_LABELS[fund.mode] ?? fund.mode}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#F0E4E8] pb-2">
              <span className="text-[#82747A]">การอนุมัติ</span>
              <span className="font-medium">
                {APPROVAL_MODE_LABELS[fund.policy.approvalMode] ??
                  fund.policy.approvalMode}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#F0E4E8] pb-2">
              <span className="text-[#82747A]">วงเงินผู้จัดการ</span>
              <span className="font-medium tabular-nums">
                {formatCurrency(fund.policy.managerApprovalLimit, fund.currency)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#82747A]">Separation of Duties</span>
              <span className="font-medium">
                {fund.policy.requireSeparationOfDuties ? "เปิดใช้งาน" : "ปิด"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              ผังบัญชีเริ่มต้นของกองทุน (เตรียมรับ Ledger)
            </CardTitle>
            <CardDescription>
              สร้างอัตโนมัติสำหรับลงบัญชี Double-entry ใน Phase 2
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {fund.accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] px-3 py-2"
              >
                <div>
                  <span className="font-mono text-xs font-semibold text-[#D96C91]">
                    {acc.code}
                  </span>{" "}
                  <span className="font-medium text-[#382D32]">{acc.name}</span>
                </div>
                <Badge variant="neutral">{acc.accountType}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
