import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FundForm } from "@/components/funds/fund-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "สร้างกองกลางใหม่",
};

export const dynamic = "force-dynamic";

export default async function NewFundPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const orgService = createOrganizationsService();
  const allOrgs = await orgService.listUserOrganizations(user.id);
  const eligibleOrgs = allOrgs.filter(
    (o) => o.myRoleCode === "ORG_OWNER" || o.myRoleCode === "ORG_ADMIN"
  );

  const defaultOrgId =
    params.organizationId &&
    eligibleOrgs.some((o) => o.id === params.organizationId)
      ? params.organizationId
      : eligibleOrgs[0]?.id;

  const departments = defaultOrgId
    ? await orgService.listDepartments(user.id, defaultOrgId).catch(() => [])
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        href="/funds"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#82747A] hover:text-[#382D32]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้ารายการกองกลาง
      </Link>

      {eligibleOrgs.length === 0 ? (
        <StateView
          kind="empty"
          title="ต้องมีกลุ่มหรือองค์กรที่จัดการได้ก่อนสร้างกองกลาง"
          description="สร้างกลุ่มหรือองค์กรใหม่ก่อน เพื่อกำหนดสิทธิ์เจ้าของและสร้างกองกลาง"
          action={
            <Link href="/groups/new">
              <Button size="lg">สร้างกลุ่มใหม่</Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>สร้างกองกลางใหม่</CardTitle>
            <CardDescription>
              กำหนดรหัสกองทุน รูปแบบการใช้งาน และนโยบายการอนุมัติเบื้องต้น
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FundForm
              mode="create"
              organizations={eligibleOrgs}
              defaultOrganizationId={defaultOrgId}
              departments={departments}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
