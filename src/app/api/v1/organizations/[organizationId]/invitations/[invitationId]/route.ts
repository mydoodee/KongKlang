import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";

export async function DELETE(
  request: Request,
  context: {
    params: Promise<{ organizationId: string; invitationId: string }>;
  }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId, invitationId } = await context.params;

    const service = createMembershipService();
    await service.revokeInvitation(user.id, organizationId, invitationId, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ revoked: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
