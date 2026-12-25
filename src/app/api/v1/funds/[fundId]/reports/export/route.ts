import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import {
  buildFundReportCsv,
  buildFundReportXlsx,
} from "@/modules/reports/export.builder";
import { createReportsService } from "@/modules/reports/reports.service";
import { reportExportQuerySchema } from "@/modules/reports/reports.validation";

function safeFilenameSlug(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "fund";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    enforceRateLimit("report:export", user.id, 30, 15 * 60 * 1000);

    const { fundId } = await context.params;
    const url = new URL(request.url);
    const query = reportExportQuerySchema.parse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      format: url.searchParams.get("format") ?? "csv",
    });

    const report = await createReportsService().getFundReport(user.id, fundId, {
      from: query.from,
      to: query.to,
    });

    const slug = safeFilenameSlug(report.fund.code);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (query.format === "xlsx") {
      const buffer = buildFundReportXlsx(report);
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="kongklang-${slug}-${dateStamp}.xlsx"`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const csvBuffer = buildFundReportCsv(report);
    return new Response(new Uint8Array(csvBuffer), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kongklang-${slug}-${dateStamp}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
