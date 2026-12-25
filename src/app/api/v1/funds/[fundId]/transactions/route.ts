import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createLedgerService } from "@/modules/ledger/ledger.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId } = await context.params;
    const transactions = await createLedgerService().listFundTransactions(
      user.id,
      fundId
    );
    return jsonOk({ transactions });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
