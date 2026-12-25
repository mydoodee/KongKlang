import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { createAuditService } from "@/modules/audit/audit.service";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { auditLogQuerySchema } from "@/modules/reports/reports.validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;
    const url = new URL(request.url);
    const query = auditLogQuerySchema.parse({
      action: url.searchParams.get("action") ?? undefined,
      entityType: url.searchParams.get("entityType") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      offset: url.searchParams.get("offset") ?? undefined,
    });

    const result = await createAuditService().listOrganizationAuditLogs(
      user.id,
      organizationId,
      query
    );
    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
