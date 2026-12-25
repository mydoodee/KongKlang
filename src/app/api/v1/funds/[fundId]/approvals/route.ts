import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { createApprovalsService } from "@/modules/approvals/approvals.service";
import { requireApiUser } from "@/modules/auth/auth.guard";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const queue = await createApprovalsService().listFundApprovalQueue(
      user.id,
      fundId
    );
    return jsonOk(queue);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
