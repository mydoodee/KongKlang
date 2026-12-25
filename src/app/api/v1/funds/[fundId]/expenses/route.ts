import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import {
  extractIdempotencyKey,
  runWithIdempotency,
} from "@/lib/idempotency";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createExpensesService } from "@/modules/expenses/expenses.service";
import { createExpenseSchema } from "@/modules/expenses/expenses.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const items = await createExpensesService().listExpenses(user.id, fundId);
    return jsonOk({ expenses: items });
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
    const input = createExpenseSchema.parse(rawBody);
    const idempotencyKey = extractIdempotencyKey(request);

    const result = await runWithIdempotency(
      {
        key: idempotencyKey,
        actorUserId: user.id,
        method: "POST",
        path: `/api/v1/funds/${fundId}/expenses`,
        payload: input,
      },
      async () => {
        const created = await createExpensesService().createExpense(
          user.id,
          fundId,
          input,
          { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
        );
        return { status: 201, body: { expense: created } };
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
