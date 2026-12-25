import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import {
  formatCurrency,
  FUND_MODE_LABELS,
  FUND_STATUS_LABELS,
  FUND_TYPE_LABELS,
} from "@/lib/formatters";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "กองกลางทั้งหมด",
};

export const dynamic = "force-dynamic";

export default async function FundsListPage() {
  const user = await requirePageUser();
  const [funds, orgs] = await Promise.all([
    createFundsService().listUserFunds(user.id),
    createOrganizationsService().listUserOrganizations(user.id),
  ]);

  const canCreateFund = orgs.some(
    (o) => o.myRoleCode === "ORG_OWNER" || o.myRoleCode === "ORG_ADMIN"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#382D32]">กองกลางทั้งหมด</h1>
          <p className="mt-1 text-sm text-[#82747A]">
            แสดงยอดแยกอิสระต่อกองทุน ไม่รวมยอดข้ามกองทุนเป็นก้อนเดียว
          </p>
        </div>
        {canCreateFund ? (
          <Link href="/funds/new">
            <Button size="md">
              <Plus className="h-4 w-4" aria-hidden="true" />
              สร้างกองกลาง
            </Button>
          </Link>
        ) : null}
      </div>

      {funds.length === 0 ? (
        <StateView
          kind="empty"
          title="ยังไม่มีกองกลางในบัญชีของคุณ"
          description={
            orgs.length === 0
              ? "เริ่มต้นด้วยการสร้างกลุ่มหรือองค์กรแรกก่อน แล้วจึงสร้างกองกลาง"
              : "สร้างกองกลางเพื่อเริ่มตั้งงบประมาณ โหมดการใช้งาน และสมาชิก"
          }
          action={
            orgs.length === 0 ? (
              <Link href="/groups/new">
                <Button size="lg">สร้างกลุ่มแรก</Button>
              </Link>
            ) : canCreateFund ? (
              <Link href="/funds/new">
                <Button size="lg">สร้างกองกลางแรก</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {funds.map((fund) => (
            <Link
              key={fund.id}
              href={`/funds/${fund.id}/overview`}
              className="block group"
            >
              <Card className="h-full transition-colors group-hover:border-[#D96C91]/50">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-[#82747A]">
                        {fund.organizationName} · {fund.code}
                      </p>
                      <CardTitle className="mt-0.5 text-base group-hover:text-[#D96C91]">
                        {fund.name}
                      </CardTitle>
                    </div>
                    <Badge variant="primary">{fund.myRoleLabel}</Badge>
                  </div>
                  <CardDescription>
                    {FUND_TYPE_LABELS[fund.type] ?? fund.type} ·{" "}
                    {FUND_MODE_LABELS[fund.mode] ?? fund.mode}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3">
                    <p className="text-xs text-[#82747A]">ยอดคงเหลือยืนยันแล้ว</p>
                    <p className="mt-0.5 text-xl font-bold text-[#382D32] tabular-nums">
                      {formatCurrency(fund.confirmedBalance, fund.currency)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#82747A]">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {fund.memberCount} คน
                      </span>
                      <Badge variant="success">
                        {FUND_STATUS_LABELS[fund.status] ?? fund.status}
                      </Badge>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-[#D96C91]"
                      aria-hidden="true"
                    />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
