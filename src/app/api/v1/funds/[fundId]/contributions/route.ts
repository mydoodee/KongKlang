import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createContributionsService } from "@/modules/contributions/contributions.service";
import { createContributionSchema } from "@/modules/contributions/contributions.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const items = await createContributionsService().listContributions(
      user.id,
      fundId
    );
    return jsonOk({ contributions: items });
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
    const rawBody: unknown = await request.json();
    const input = createContributionSchema.parse(rawBody);
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/contributions`,
        payload: input,
      },
      async () => {
        const created = await createContributionsService().createContribution(
          user.id,
          fundId,
          input,
          { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
        );
        return { status: 201, body: { contribution: created } };
      }
    );

    return jsonOk(
      result.body,
      result.status,
      result.replayed ? { "X-Idempotent-Replayed": "true" } : undefined
    );
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
