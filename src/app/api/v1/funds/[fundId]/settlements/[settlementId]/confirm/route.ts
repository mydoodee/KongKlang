import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createSettlementsService } from "@/modules/settlements/settlements.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string; settlementId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, settlementId } = await context.params;

    await createSettlementsService().confirmSettlement(
      user.id,
      fundId,
      settlementId,
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );
    return jsonOk({ confirmed: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
