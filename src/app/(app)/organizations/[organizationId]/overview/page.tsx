import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2, PiggyBank, Plus, Users } from "lucide-react";
import { SectionSubNav } from "@/components/layout/section-subnav";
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
  ORG_TYPE_LABELS,
} from "@/lib/formatters";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "ภาพรวมองค์กร",
};

export const dynamic = "force-dynamic";

export default async function OrganizationOverviewPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const user = await requirePageUser();
  const { organizationId } = await params;

  let org;
  try {
    org = await createOrganizationsService().getOrganizationDetail(
      user.id,
      organizationId
    );
  } catch {
    notFound();
  }

  const funds = await createFundsService().listUserFunds(
    user.id,
    organizationId
  );

  const navItems = [
    { href: `/organizations/${organizationId}/overview`, label: "ภาพรวม" },
    { href: `/organizations/${organizationId}/departments`, label: "แผนก" },
    { href: `/organizations/${organizationId}/members`, label: "สมาชิก" },
    { href: `/organizations/${organizationId}/settings`, label: "ตั้งค่า" },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                {ORG_TYPE_LABELS[org.type] ?? org.type}
              </Badge>
              <Badge variant="neutral">{org.myRoleLabel}</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[#382D32]">
              {org.name}
            </h1>
            {org.description ? (
              <p className="mt-1 text-sm text-[#82747A]">{org.description}</p>
            ) : null}
          </div>
          {org.permissions.canCreateFund ? (
            <Link href={`/funds/new?organizationId=${org.id}`}>
              <Button size="md">
                <Plus className="h-4 w-4" aria-hidden="true" />
                สร้างกองทุนใหม่
              </Button>
            </Link>
          ) : null}
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">สมาชิก</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-[#382D32] tabular-nums">
              <Users className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              {org.memberCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">แผนก</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-[#382D32] tabular-nums">
              <Building2 className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              {org.departments.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#82747A]">กองทุน</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-[#382D32] tabular-nums">
              <PiggyBank className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              {org.fundCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#382D32]">
          กองทุนในองค์กร ({funds.length})
        </h2>
        {funds.length === 0 ? (
          <StateView
            kind="empty"
            title="ยังไม่มีกองทุนในองค์กรนี้"
            description="สร้างกองทุนสำหรับแผนก โครงการ หรือกิจกรรมขององค์กร"
            action={
              org.permissions.canCreateFund ? (
                <Link href={`/funds/new?organizationId=${org.id}`}>
                  <Button size="lg">สร้างกองทุนแรก</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {funds.map((fund) => (
              <Link
                key={fund.id}
                href={`/funds/${fund.id}/overview`}
                className="block group"
              >
                <Card className="h-full transition-colors group-hover:border-[#D96C91]/50">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#82747A]">{fund.code}</p>
                        <CardTitle className="text-base group-hover:text-[#D96C91]">
                          {fund.name}
                        </CardTitle>
                      </div>
                      <Badge variant="primary">{fund.myRoleLabel}</Badge>
                    </div>
                    <CardDescription>
                      {FUND_MODE_LABELS[fund.mode] ?? fund.mode}
                      {fund.departmentName ? ` · แผนก ${fund.departmentName}` : ""}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between pt-2">
                    <div>
                      <p className="text-xs text-[#82747A]">ยอดยืนยันแล้ว</p>
                      <p className="text-lg font-bold text-[#382D32] tabular-nums">
                        {formatCurrency(fund.confirmedBalance, fund.currency)}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-[#D96C91]"
                      aria-hidden="true"
                    />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
