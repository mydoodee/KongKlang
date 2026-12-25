import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionSubNav } from "@/components/layout/section-subnav";
import { FundReportsView } from "@/components/reports/fund-reports-view";
import { Badge } from "@/components/ui/badge";
import { FUND_STATUS_LABELS } from "@/lib/formatters";
import { getFundNavItems } from "@/lib/section-nav";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createPermissionService } from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";
import { createFundClosingService } from "@/modules/reports/closing.service";
import { createReportsService } from "@/modules/reports/reports.service";
import { reportQuerySchema } from "@/modules/reports/reports.validation";

export const metadata: Metadata = {
  title: "รายงานและการปิดกองทุน",
};

export const dynamic = "force-dynamic";

export default async function FundReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ fundId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await requirePageUser();
  const [{ fundId }, sp] = await Promise.all([params, searchParams]);

  const parsedRange = reportQuerySchema.safeParse({
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
  });
  const range = parsedRange.success
    ? parsedRange.data
    : { from: undefined, to: undefined };

  let fund;
  let report;
  let closingChecklist;
  let canViewAudit = false;

  try {
    [fund, report, closingChecklist] = await Promise.all([
      createFundsService().getFundDetail(user.id, fundId),
      createReportsService().getFundReport(user.id, fundId, range),
      createFundClosingService().getClosingChecklist(user.id, fundId),
    ]);
    canViewAudit = await createPermissionService()
      .assertFundPermission(user.id, fundId, PERMISSIONS.AUDIT_VIEW)
      .then(() => true)
      .catch(() => false);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#82747A]">
            {fund.organizationName} · {fund.code}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[#382D32]">
              รายงานและปิดกองทุน — {fund.name}
            </h1>
            <Badge variant="primary">{fund.myRoleLabel}</Badge>
            <Badge variant={fund.status === "CLOSED" ? "neutral" : "success"}>
              {FUND_STATUS_LABELS[fund.status] ?? fund.status}
            </Badge>
          </div>
        </div>
        <SectionSubNav items={getFundNavItems(fundId, canViewAudit)} />
      </div>

      <FundReportsView report={report} closingChecklist={closingChecklist} />
    </div>
  );
}
