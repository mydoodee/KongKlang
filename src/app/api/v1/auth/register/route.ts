import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { registerSchema } from "@/modules/auth/auth.validation";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    enforceRateLimit("auth:register", meta.ipAddress, 10, 15 * 60 * 1000);

    const rawBody: unknown = await request.json();
    const input = registerSchema.parse(rawBody);

    const origin = request.headers.get("origin") ?? undefined;
    const authService = createAuthService();
    const result = await authService.register(input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      appBaseUrl: origin,
    });

    await setSessionCookie(result.sessionToken, result.expiresAt);

    return jsonOk(
      {
        user: result.user,
        ...(result.verificationPreviewUrl
          ? { verificationPreviewUrl: result.verificationPreviewUrl }
          : {}),
      },
      201
    );
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
