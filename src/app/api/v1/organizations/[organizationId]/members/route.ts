import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;
    const service = createMembershipService();
    const members = await service.listOrgMembers(user.id, organizationId);
    return jsonOk({ members });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
