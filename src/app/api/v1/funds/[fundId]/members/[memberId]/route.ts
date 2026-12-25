import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ fundId: string; memberId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, memberId } = await context.params;

    const service = createFundsService();
    await service.removeFundMember(user.id, fundId, memberId, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ removed: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
