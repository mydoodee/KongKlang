import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ codeOrToken: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const { codeOrToken } = await context.params;
    const service = createMembershipService();
    const invitation = await service.previewInvitation(codeOrToken);
    return jsonOk({ invitation });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ codeOrToken: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    enforceRateLimit("invite:accept", user.id, 15, 15 * 60 * 1000);

    const { codeOrToken } = await context.params;
    const service = createMembershipService();
    const result = await service.acceptInvitation(
      user.id,
      user.email,
      codeOrToken,
      {
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }
    );
    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
