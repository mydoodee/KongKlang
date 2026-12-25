import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createFundClosingService } from "@/modules/reports/closing.service";
import { closeFundSchema } from "@/modules/reports/reports.validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const checklist = await createFundClosingService().getClosingChecklist(
      user.id,
      fundId
    );
    return jsonOk({ checklist });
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
    enforceRateLimit("fund:close", user.id, 10, 15 * 60 * 1000);

    const { fundId } = await context.params;
    const rawBody: unknown = await request.json();
    const input = closeFundSchema.parse(rawBody);

    const outcome = await runWithIdempotency(
      {
        key: extractIdempotencyKey(request),
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/closing`,
        payload: input,
      },
      async () => {
        const closing = await createFundClosingService().closeFund(
          user.id,
          fundId,
          input,
          {
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          }
        );
        return {
          status: 201,
          body: { data: { closing } },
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
