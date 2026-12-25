import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FundForm } from "@/components/funds/fund-form";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { DeleteGroupCard } from "@/components/organizations/delete-group-card";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getFundNavItems } from "@/lib/section-nav";
import {
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "ตั้งค่ากองกลาง",
};

export const dynamic = "force-dynamic";

export default async function FundSettingsPage({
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

  const [departments, org] = await Promise.all([
    createOrganizationsService()
      .listDepartments(user.id, fund.organizationId)
      .catch(() => []),
    createOrganizationsService()
      .getOrganizationDetail(user.id, fund.organizationId)
      .catch(() => null),
  ]);

  const isOrgOwner = org?.myRoleCode === ROLE_CODES.ORG_OWNER;

  const navItems = getFundNavItems(
    fundId,
    roleHasPermission(fund.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
          </p>
          <h1 className="text-2xl font-bold text-[#382D32]">
            ตั้งค่ากลุ่มและบัญชีรับโอน: {fund.name}
          </h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {!fund.permissions.canUpdateFund ? (
        <Alert variant="warning">
          บทบาทของคุณ ({fund.myRoleLabel}) ไม่มีสิทธิ์แก้ไขการตั้งค่าของกลุ่มนี้
        </Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">รายละเอียดกลุ่ม งบประมาณ และบัญชีรับโอน</CardTitle>
          </CardHeader>
          <CardContent>
            <FundForm mode="edit" fund={fund} departments={departments} />
          </CardContent>
        </Card>
      )}

      {isOrgOwner ? (
        <DeleteGroupCard
          organizationId={fund.organizationId}
          organizationName={fund.organizationName}
        />
      ) : null}
    </div>
  );
}
