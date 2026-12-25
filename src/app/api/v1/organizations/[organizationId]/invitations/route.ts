import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";
import { createInvitationSchema } from "@/modules/memberships/membership.validation";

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
    const invitations = await service.listInvitations(user.id, organizationId);
    return jsonOk({ invitations });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    enforceRateLimit("org:invite", user.id, 30, 15 * 60 * 1000);

    const { organizationId } = await context.params;
    const body: unknown = await request.json();
    const input = createInvitationSchema.parse(body);

    const origin = request.headers.get("origin") ?? undefined;
    const service = createMembershipService();
    const result = await service.createInvitation(
      user.id,
      organizationId,
      input,
      {
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        appBaseUrl: origin,
      }
    );
    return jsonOk(result, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
