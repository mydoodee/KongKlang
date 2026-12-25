import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { MembersManager } from "@/components/organizations/members-manager";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "สมาชิกองค์กร",
};

export const dynamic = "force-dynamic";

export default async function OrganizationMembersPage({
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

  const memberService = createMembershipService();
  const [members, invitations] = await Promise.all([
    memberService.listOrgMembers(user.id, organizationId).catch(() => []),
    memberService.listInvitations(user.id, organizationId).catch(() => []),
  ]);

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
          <h1 className="text-2xl font-bold text-[#382D32]">สมาชิกและคำเชิญ</h1>
        </div>
        <SectionSubNav items={navItems} />
      </div>

      <MembersManager
        organizationId={org.id}
        members={members}
        invitations={invitations}
        currentUserId={user.id}
        canInvite={org.permissions.canInviteMembers}
        canManage={org.permissions.canManageMembers}
      />
    </div>
  );
}
