import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { OrganizationForm } from "@/components/organizations/organization-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "ตั้งค่าองค์กร",
};

export const dynamic = "force-dynamic";

export default async function OrganizationSettingsPage({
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

  const navItems = [
    { href: `/organizations/${organizationId}/overview`, label: "ภาพรวม" },
    { href: `/organizations/${organizationId}/departments`, label: "แผนก" },
    { href: `/organizations/${organizationId}/members`, label: "สมาชิก" },
    { href: `/organizations/${organizationId}/settings`, label: "ตั้งค่า" },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">{org.name}</p>
          <h1 className="text-2xl font-bold text-[#382D32]">ตั้งค่ากลุ่ม / องค์กร</h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      {!org.permissions.canUpdateOrg ? (
        <Alert variant="warning">
          บทบาทของคุณ ({org.myRoleLabel}) ไม่มีสิทธิ์แก้ไขการตั้งค่าของกลุ่มหรือองค์กรนี้
        </Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ข้อมูลทั่วไปและสถานะ</CardTitle>
          </CardHeader>
          <CardContent>
            <OrganizationForm mode="edit" organization={org} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
