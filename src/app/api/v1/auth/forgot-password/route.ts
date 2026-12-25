import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { forgotPasswordSchema } from "@/modules/auth/auth.validation";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    enforceRateLimit("auth:forgot-password", meta.ipAddress, 5, 15 * 60 * 1000);

    const rawBody: unknown = await request.json();
    const input = forgotPasswordSchema.parse(rawBody);

    const origin = request.headers.get("origin") ?? undefined;
    const authService = createAuthService();
    const result = await authService.requestPasswordReset(input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      appBaseUrl: origin,
    });

    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
