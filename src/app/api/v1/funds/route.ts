import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";
import { createFundSchema } from "@/modules/funds/funds.validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const url = new URL(request.url);
    const organizationId = url.searchParams.get("organizationId") ?? undefined;
    const service = createFundsService();
    const funds = await service.listUserFunds(user.id, organizationId);
    return jsonOk({ funds });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const body: unknown = await request.json();
    const input = createFundSchema.parse(body);

    const service = createFundsService();
    const fund = await service.createFund(user.id, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ fund }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
