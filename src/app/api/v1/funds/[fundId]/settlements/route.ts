import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createSettlementsService } from "@/modules/settlements/settlements.service";
import { createSettlementSchema } from "@/modules/settlements/settlements.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const board = await createSettlementsService().getFundSettlementBoard(
      user.id,
      fundId
    );
    return jsonOk(board);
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
    const input = createSettlementSchema.parse(rawBody);
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/settlements`,
        payload: input,
      },
      async () => {
        const created = await createSettlementsService().createSettlement(
          user.id,
          fundId,
          input,
          { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
        );
        return { status: 201, body: { settlement: created } };
      }
    );

    return jsonOk(result.body, result.status);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
