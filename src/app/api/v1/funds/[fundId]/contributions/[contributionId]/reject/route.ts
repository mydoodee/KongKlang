import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createContributionsService } from "@/modules/contributions/contributions.service";
import { rejectContributionSchema } from "@/modules/contributions/contributions.validation";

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
    const body: unknown = await request.json();
    const input = rejectContributionSchema.parse(body);

    await createContributionsService().rejectContribution(
      user.id,
      fundId,
      contributionId,
      input.reason,
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );
    return jsonOk({ rejected: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
