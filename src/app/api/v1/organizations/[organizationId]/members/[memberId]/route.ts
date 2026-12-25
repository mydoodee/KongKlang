import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";
import { updateOrgMemberSchema } from "@/modules/memberships/membership.validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ organizationId: string; memberId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId, memberId } = await context.params;
    const body: unknown = await request.json();
    const input = updateOrgMemberSchema.parse(body);

    const service = createMembershipService();
    await service.updateOrgMember(user.id, organizationId, memberId, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ updated: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ organizationId: string; memberId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId, memberId } = await context.params;

    const service = createMembershipService();
    await service.removeOrgMember(user.id, organizationId, memberId, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ removed: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
