import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  PiggyBank,
  Plus,
  Users,
} from "lucide-react";
import { DashboardFundSwitcher } from "@/components/dashboard/dashboard-fund-switcher";
import { JoinByCodeCard } from "@/components/organizations/join-by-code-card";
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
import { StateView } from "@/components/ui/state-view";
import { ORG_TYPE_LABELS, formatCurrency } from "@/lib/formatters";
import { createApprovalsService } from "@/modules/approvals/approvals.service";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "หน้าหลัก",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser();
  const orgService = createOrganizationsService();
  const fundsService = createFundsService();
  const approvalsService = createApprovalsService();

  const [orgs, funds, pendingApprovals] = await Promise.all([
    orgService.listUserOrganizations(user.id),
    fundsService.listUserFunds(user.id),
    approvalsService.listUserPendingApprovals(user.id).catch(() => []),
  ]);

  const canCreateAnyFund = orgs.some(
    (o) => o.myRoleCode === "ORG_OWNER" || o.myRoleCode === "ORG_ADMIN"
  );

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <section className="rounded-2xl border border-[#F0E4E8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-[#82747A]">สวัสดี</p>
            <h1 className="mt-0.5 text-2xl font-bold text-[#382D32]">
              {user.displayName}
            </h1>
            <p className="mt-1 text-xs text-[#82747A]">{user.email}</p>
          </div>
          <Badge variant={user.emailVerified ? "success" : "warning"}>
            {user.emailVerified ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ยืนยันอีเมลแล้ว
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                รอยืนยันอีเมล
              </>
            )}
          </Badge>
        </div>

        {!user.emailVerified ? (
          <Alert variant="warning" className="mt-4">
            อีเมลของคุณยังไม่ได้รับการยืนยัน — สามารถกดส่งอีเมลยืนยันซ้ำได้ที่หน้า{" "}
            <Link href="/profile" className="font-semibold underline">
              โปรไฟล์
            </Link>
          </Alert>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link href="/groups/new">
            <Button size="md">
              <Plus className="h-4 w-4" aria-hidden="true" />
              สร้างกลุ่มใหม่
            </Button>
          </Link>
          <Link href="/organizations/new">
            <Button variant="secondary" size="md">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              สร้างองค์กร
            </Button>
          </Link>
          {canCreateAnyFund ? (
            <Link href="/funds/new">
              <Button variant="outline" size="md">
                <PiggyBank className="h-4 w-4" aria-hidden="true" />
                สร้างกองกลาง
              </Button>
            </Link>
          ) : null}
        </div>
      </section>

      {/* Onboarding if user has no groups/orgs yet */}
      {orgs.length === 0 ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <StateView
            kind="empty"
            title="เริ่มต้นสร้างกลุ่มหรือองค์กรแรกของคุณ"
            description="สร้างกลุ่มเพื่อน ทริปท่องเที่ยว ครอบครัว หรือองค์กร เพื่อตั้งกองกลางและเชิญสมาชิกมาร่วมตรวจสอบได้อย่างโปร่งใส"
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link href="/groups/new">
                  <Button size="lg">สร้างกลุ่มแรก</Button>
                </Link>
                <Link href="/organizations/new">
                  <Button variant="secondary" size="lg">
                    สร้างองค์กร
                  </Button>
                </Link>
              </div>
            }
          />
          <JoinByCodeCard />
        </div>
      ) : null}

      {/* Selected Fund Balance Card (never sums multiple funds into one figure) */}
      {funds.length > 0 ? (
        <DashboardFundSwitcher funds={funds} />
      ) : orgs.length > 0 ? (
        <StateView
          kind="empty"
          title="ยังไม่มีกองกลางในกลุ่มของคุณ"
          description="สร้างกองกลางเพื่อเริ่มกำหนดโหมดการบริหารเงิน นโยบายการอนุมัติ และเชิญสมาชิกเข้าร่วม"
          action={
            canCreateAnyFund ? (
              <Link href="/funds/new">
                <Button size="lg">สร้างกองกลางแรก</Button>
              </Link>
            ) : undefined
          }
        />
      ) : null}

      {/* Pending Approvals (visible only to authorized approvers) */}
      {pendingApprovals.length > 0 ? (
        <Card className="border-[#C18A43]/35">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-base">
              <span>รายการที่รออนุมัติ ({pendingApprovals.length})</span>
              <Badge variant="warning">รอพิจารณา</Badge>
            </CardTitle>
            <CardDescription>
              รายการรายจ่ายที่เกินวงเงินตามนโยบายและรอการอนุมัติจากคุณ
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingApprovals.slice(0, 5).map((item) => (
              <Link
                key={item.expenseId}
                href={`/funds/${item.fundId}/approvals`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3 text-sm hover:border-[#D96C91]/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#382D32]">
                    {item.description}
                  </p>
                  <p className="text-xs text-[#82747A]">
                    {item.fundName} · อนุมัติแล้ว {item.approvedCount}/
                    {item.requiredApprovals} คน
                  </p>
                </div>
                <span className="shrink-0 font-bold text-[#C65C64] tabular-nums">
                  -{formatCurrency(item.amount, item.currency)}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Groups & Organizations List */}
      {orgs.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#382D32]">
              กลุ่มและองค์กรของคุณ ({orgs.length})
            </h2>
            <Link
              href="/groups"
              className="text-sm font-medium text-[#D96C91] hover:text-[#C85B80]"
            >
              ดูทั้งหมด
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {orgs.slice(0, 4).map((org) => {
              const href =
                org.type === "ORGANIZATION"
                  ? `/organizations/${org.id}/overview`
                  : `/groups/${org.id}`;
              return (
                <Link key={org.id} href={href} className="block group">
                  <Card className="h-full transition-colors group-hover:border-[#D96C91]/50">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base group-hover:text-[#D96C91]">
                          {org.name}
                        </CardTitle>
                        <Badge variant="primary">{org.myRoleLabel}</Badge>
                      </div>
                      <CardDescription>
                        {ORG_TYPE_LABELS[org.type] ?? org.type}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between pt-1 text-xs text-[#82747A]">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {org.memberCount} คน
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <PiggyBank
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {org.fundCount} กองทุน
                        </span>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 text-[#D96C91]"
                        aria-hidden="true"
                      />
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
