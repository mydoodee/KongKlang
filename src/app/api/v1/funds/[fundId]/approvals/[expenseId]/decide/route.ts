import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { createApprovalsService } from "@/modules/approvals/approvals.service";
import { decideApprovalSchema } from "@/modules/approvals/approvals.validation";
import { requireApiUser } from "@/modules/auth/auth.guard";

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string; expenseId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, expenseId } = await context.params;
    const rawBody: unknown = await request.json();
    const input = decideApprovalSchema.parse(rawBody);
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/approvals/${expenseId}/decide`,
        payload: input,
      },
      async () => {
        const decision = await createApprovalsService().decideExpense(
          user.id,
          fundId,
          expenseId,
          input,
          { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
        );
        return { status: 200, body: { approval: decision } };
      }
    );

    return jsonOk(result.body, result.status);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
