import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createLedgerService } from "@/modules/ledger/ledger.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string; transactionId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId, transactionId } = await context.params;
    const transaction = await createLedgerService().getTransactionDetail(
      user.id,
      fundId,
      transactionId
    );
    return jsonOk({ transaction });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
