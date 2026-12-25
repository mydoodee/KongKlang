import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, PiggyBank, Plus, Settings, ShieldCheck, Users } from "lucide-react";
import { DeleteGroupCard } from "@/components/organizations/delete-group-card";
import { MembersManager } from "@/components/organizations/members-manager";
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
import { createMembershipService } from "@/modules/memberships/membership.service";
import {
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "รายละเอียดกลุ่ม",
};

export const dynamic = "force-dynamic";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const user = await requirePageUser();
  const { groupId } = await params;

  const orgService = createOrganizationsService();
  const memberService = createMembershipService();
  const fundsService = createFundsService();

  let org;
  try {
    org = await orgService.getOrganizationDetail(user.id, groupId);
  } catch {
    notFound();
  }

  const [members, invitations, funds] = await Promise.all([
    memberService.listOrgMembers(user.id, groupId).catch(() => []),
    memberService.listInvitations(user.id, groupId).catch(() => []),
    fundsService.listUserFunds(user.id, groupId),
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#F0E4E8] bg-white p-5 sm:p-6">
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

          <div className="flex flex-wrap gap-2">
            {org.permissions.canCreateFund ? (
              <Link href={`/funds/new?organizationId=${org.id}`}>
                <Button size="md">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  สร้างกองกลาง
                </Button>
              </Link>
            ) : null}
            {roleHasPermission(org.myRoleCode, PERMISSIONS.AUDIT_VIEW) ? (
              <Link href={`/organizations/${org.id}/audit`}>
                <Button variant="outline" size="md">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Audit Log
                </Button>
              </Link>
            ) : null}
            {org.permissions.canUpdateOrg ? (
              <Link href={`/organizations/${org.id}/settings`}>
                <Button variant="outline" size="md">
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  ตั้งค่า
                </Button>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* Funds inside this group */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#382D32]">
          <PiggyBank className="h-5 w-5 text-[#D96C91]" aria-hidden="true" />
          กองกลางในกลุ่มนี้ ({funds.length})
        </h2>

        {funds.length === 0 ? (
          <StateView
            kind="empty"
            title="ยังไม่มีกองกลางในกลุ่มนี้"
            description="สร้างกองกลางแรกเพื่อเริ่มตั้งงบประมาณ โหมดการใช้งาน และสมาชิกกองทุน"
            action={
              org.permissions.canCreateFund ? (
                <Link href={`/funds/new?organizationId=${org.id}`}>
                  <Button size="lg">สร้างกองกลาง</Button>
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

      {/* Members & Invitations */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#382D32]">
          <Users className="h-5 w-5 text-[#D96C91]" aria-hidden="true" />
          สมาชิกและคำเชิญ
        </h2>
        <MembersManager
          organizationId={org.id}
          members={members}
          invitations={invitations}
          currentUserId={user.id}
          canInvite={org.permissions.canInviteMembers}
          canManage={org.permissions.canManageMembers}
        />
      </section>

      {org.myRoleCode === ROLE_CODES.ORG_OWNER ? (
        <DeleteGroupCard organizationId={org.id} organizationName={org.name} />
      ) : null}
    </div>
  );
}
