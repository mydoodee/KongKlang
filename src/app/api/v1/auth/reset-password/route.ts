import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { resetPasswordSchema } from "@/modules/auth/auth.validation";
import { clearSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    enforceRateLimit("auth:reset-password", meta.ipAddress, 10, 15 * 60 * 1000);

    const rawBody: unknown = await request.json();
    const input = resetPasswordSchema.parse(rawBody);

    const authService = createAuthService();
    const result = await authService.resetPassword(input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await clearSessionCookie();

    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
