import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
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
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/contributions/${contributionId}/confirm`,
        payload: { contributionId },
      },
      async () => {
        const confirmed =
          await createContributionsService().confirmContribution(
            user.id,
            fundId,
            contributionId,
            { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
          );
        return { status: 200, body: { contribution: confirmed } };
      }
    );

    return jsonOk(result.body, result.status);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
