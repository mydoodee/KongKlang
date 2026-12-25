import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { createGroupWithFundSchema } from "@/modules/organizations/organizations.validation";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);

    const rawBody: unknown = await request.json();
    const input = createGroupWithFundSchema.parse(rawBody);

    const outcome = await runWithIdempotency(
      {
        key: extractIdempotencyKey(request),
        actorUserId: user.id,
        method: "POST",
        path: "/api/v1/groups",
        payload: input,
      },
      async () => {
        const result = await createOrganizationsService().createGroupWithFund(
          user.id,
          input,
          {
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          }
        );
        return {
          status: 201,
          body: { data: result },
        };
      }
    );

    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: outcome.replayed ? { "X-Idempotency-Replayed": "true" } : {},
    });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
