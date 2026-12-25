import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditLogViewer } from "@/components/audit/audit-log-viewer";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";
import { ForbiddenError } from "@/lib/errors";
import { getOrgNavItems } from "@/lib/section-nav";
import { createAuditService } from "@/modules/audit/audit.service";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { auditLogQuerySchema } from "@/modules/reports/reports.validation";

export const metadata: Metadata = {
  title: "Audit Log องค์กร",
};

export const dynamic = "force-dynamic";

export default async function OrganizationAuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<{
    action?: string;
    entityType?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const user = await requirePageUser();
  const [{ organizationId }, sp] = await Promise.all([params, searchParams]);

  let org;
  try {
    org = await createOrganizationsService().getOrganizationDetail(
      user.id,
      organizationId
    );
  } catch {
    notFound();
  }

  const parsed = auditLogQuerySchema.safeParse({
    action: typeof sp.action === "string" ? sp.action : undefined,
    entityType: typeof sp.entityType === "string" ? sp.entityType : undefined,
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
    limit: 50,
    offset: 0,
  });
  const query = parsed.success
    ? parsed.data
    : {
        action: undefined,
        entityType: undefined,
        from: undefined,
        to: undefined,
        limit: 50,
        offset: 0,
      };

  let auditResult: Awaited<
    ReturnType<
      ReturnType<typeof createAuditService>["listOrganizationAuditLogs"]
    >
  > | null = null;
  let forbidden = false;

  try {
    auditResult = await createAuditService().listOrganizationAuditLogs(
      user.id,
      organizationId,
      query
    );
  } catch (err) {
    if (err instanceof ForbiddenError) {
      forbidden = true;
    } else {
      notFound();
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#382D32]">
              Audit Log — {org.name}
            </h1>
            <Badge variant="primary">{org.myRoleLabel}</Badge>
          </div>
        </div>
        <SectionSubNav items={getOrgNavItems(organizationId, !forbidden)} />
      </div>

      {forbidden || !auditResult ? (
        <StateView
          kind="error"
          title="ไม่มีสิทธิ์เข้าถึง Audit Log"
          description="เฉพาะเจ้าขององค์กร ผู้ดูแลองค์กร หรือผู้ตรวจสอบ (Auditor) เท่านั้นที่ดูประวัติการกระทำระดับองค์กรได้"
          action={
            <Link href={`/organizations/${organizationId}/overview`}>
              <Button variant="secondary" size="lg">
                กลับหน้าภาพรวมองค์กร
              </Button>
            </Link>
          }
        />
      ) : (
        <AuditLogViewer
          basePath={`/organizations/${organizationId}/audit`}
          items={auditResult.items}
          total={auditResult.total}
          initialAction={query.action}
          initialEntityType={query.entityType}
          initialFrom={query.from}
          initialTo={query.to}
        />
      )}
    </div>
  );
}
