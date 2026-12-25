import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createExpensesService } from "@/modules/expenses/expenses.service";
import { createCategorySchema } from "@/modules/expenses/expenses.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const categories = await createExpensesService().listCategories(
      user.id,
      fundId
    );
    return jsonOk({ categories });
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
    const body: unknown = await request.json();
    const input = createCategorySchema.parse(body);

    const category = await createExpensesService().createCategory(
      user.id,
      fundId,
      input,
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );
    return jsonOk({ category }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
