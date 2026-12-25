import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { DepartmentsManager } from "@/components/organizations/departments-manager";
import { getOrgNavItems } from "@/lib/section-nav";
import { PERMISSIONS, roleHasPermission } from "@/modules/memberships/rbac.constants";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "จัดการแผนก",
};

export const dynamic = "force-dynamic";

export default async function OrganizationDepartmentsPage({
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

  const navItems = getOrgNavItems(
    organizationId,
    roleHasPermission(org.myRoleCode, PERMISSIONS.AUDIT_VIEW)
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">{org.name}</p>
          <h1 className="text-2xl font-bold text-[#382D32]">แผนกในองค์กร</h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <DepartmentsManager
        organizationId={org.id}
        departments={org.departments}
        canManage={org.permissions.canManageDepartments}
      />
    </div>
  );
}
