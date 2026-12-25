import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createSettlementsService } from "@/modules/settlements/settlements.service";
import { rejectSettlementSchema } from "@/modules/settlements/settlements.validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string; settlementId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, settlementId } = await context.params;
    const body: unknown = await request.json();
    const input = rejectSettlementSchema.parse(body);

    await createSettlementsService().rejectSettlement(
      user.id,
      fundId,
      settlementId,
      input.reason,
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );
    return jsonOk({ rejected: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
