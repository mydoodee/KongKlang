import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { reverseTransactionSchema } from "@/modules/expenses/expenses.validation";
import { createLedgerService } from "@/modules/ledger/ledger.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string; transactionId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { fundId, transactionId } = await context.params;
    const rawBody: unknown = await request.json();
    const input = reverseTransactionSchema.parse(rawBody);
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/transactions/${transactionId}/reverse`,
        payload: input,
      },
      async () => {
        const reversal = await createLedgerService().reverseTransaction(
          user.id,
          fundId,
          transactionId,
          input.reason,
          { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
        );
        return { status: 201, body: { reversal } };
      }
    );

    return jsonOk(result.body, result.status);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
