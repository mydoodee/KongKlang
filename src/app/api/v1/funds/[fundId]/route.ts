import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { updateFundSchema } from "@/modules/funds/funds.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const service = createFundsService();
    const fund = await service.getFundDetail(user.id, fundId);
    return jsonOk({ fund });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const body: unknown = await request.json();
    const input = updateFundSchema.parse(body);

    const service = createFundsService();
    const fund = await service.updateFund(user.id, fundId, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ fund });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
