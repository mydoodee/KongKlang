import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createReportsService } from "@/modules/reports/reports.service";
import { reportQuerySchema } from "@/modules/reports/reports.validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const url = new URL(request.url);
    const query = reportQuerySchema.parse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });

    const report = await createReportsService().getFundReport(
      user.id,
      fundId,
      query
    );
    return jsonOk({ report });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
