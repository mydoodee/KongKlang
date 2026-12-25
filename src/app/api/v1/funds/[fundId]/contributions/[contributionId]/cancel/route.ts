import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createContributionsService } from "@/modules/contributions/contributions.service";

export async function POST(
  request: Request,
  context: {
    params: Promise<{ fundId: string; contributionId: string }>;
  }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, contributionId } = await context.params;

    await createContributionsService().cancelContribution(
      user.id,
      fundId,
      contributionId,
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );
    return jsonOk({ cancelled: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
