import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { upsertFundMemberSchema } from "@/modules/funds/funds.validation";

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
    return jsonOk({ members: fund.members });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const body: unknown = await request.json();
    const input = upsertFundMemberSchema.parse(body);

    const service = createFundsService();
    await service.upsertFundMember(user.id, fundId, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ updated: true }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
