"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  PiggyBank,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  formatCurrency,
  FUND_STATUS_LABELS,
} from "@/lib/formatters";
import type { FundSummaryDTO } from "@/modules/funds/funds.service";

export function DashboardFundSwitcher({ funds }: { funds: FundSummaryDTO[] }) {
  const [selectedId, setSelectedId] = React.useState(funds[0]?.id ?? "");
  const activeFund = funds.find((f) => f.id === selectedId) ?? funds[0];

  if (!activeFund) {
    return null;
  }

  return (
    <Card className="overflow-hidden">
      <div className="bg-[#FBE8EF]/65 px-5 py-4 border-b border-[#F0E4E8]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-[#8E3556]">
            <PiggyBank className="h-4 w-4" aria-hidden="true" />
            <span>กองกลางที่เลือกดู (แสดงแยกทีละกองทุน)</span>
          </div>
          {funds.length > 1 ? (
            <Select
              aria-label="เลือกกองกลาง"
              value={activeFund.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-10 sm:w-64 text-sm"
            >
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.organizationName})
                </option>
              ))}
            </Select>
          ) : null}
        </div>
      </div>

      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs text-[#82747A]">
              {activeFund.organizationName} · {activeFund.code}
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#382D32]">
              {activeFund.name}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="primary">{activeFund.myRoleLabel}</Badge>
            <Badge variant="success">
              {FUND_STATUS_LABELS[activeFund.status] ?? activeFund.status}
            </Badge>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-[#F0E4E8] bg-[#FFF9FA] p-4">
          <p className="text-xs text-[#82747A]">ยอดเงินคงเหลือที่ยืนยันแล้ว</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-[#382D32] tabular-nums">
            {formatCurrency(activeFund.confirmedBalance, activeFund.currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#82747A]">
            คำนวณจากสมุดบัญชี Double-entry เฉพาะรายการที่ยืนยันแล้ว
            {activeFund.pendingContributionCount > 0
              ? ` · มีแจ้งโอนรอตรวจสอบ ${activeFund.pendingContributionCount} รายการ`
              : ""}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">เงินเข้า (ยืนยันแล้ว)</p>
            <p className="mt-1 font-semibold text-[#39866A] tabular-nums">
              +{formatCurrency(activeFund.totalConfirmedIn, activeFund.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#F0E4E8] p-3">
            <p className="text-xs text-[#82747A]">เงินออก (ยืนยันแล้ว)</p>
            <p className="mt-1 font-semibold text-[#C65C64] tabular-nums">
              -{formatCurrency(activeFund.totalConfirmedOut, activeFund.currency)}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0E4E8]">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#82747A]">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              สมาชิก {activeFund.memberCount} คน
            </span>
            {activeFund.targetAmount ? (
              <>
                <span>·</span>
                <span>
                  งบประมาณ{" "}
                  {formatCurrency(activeFund.targetAmount, activeFund.currency)}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeFund.status === "ACTIVE" ? (
              <>
                <Link href={`/funds/${activeFund.id}/income`}>
                  <Button
                    size="md"
                    className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
                  >
                    <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                    เงินเข้า
                  </Button>
                </Link>
                <Link href={`/funds/${activeFund.id}/expenses`}>
                  <Button variant="danger" size="md">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    เงินออก
                  </Button>
                </Link>
              </>
            ) : null}
            <Link href={`/funds/${activeFund.id}/reports`}>
              <Button variant="outline" size="md">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                สรุปยอด
              </Button>
            </Link>
            <Link href={`/funds/${activeFund.id}/overview`}>
              <Button variant="secondary" size="md">
                <span>เข้ากลุ่ม</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
