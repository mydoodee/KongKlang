import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createUsersService } from "@/modules/users/users.service";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    enforceRateLimit("auth:resend-verify", user.id, 3, 15 * 60 * 1000);

    const origin = request.headers.get("origin") ?? undefined;
    const service = createUsersService();
    const result = await service.resendVerificationEmail(user.id, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      appBaseUrl: origin,
    });
    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
