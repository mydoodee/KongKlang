import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { loginSchema } from "@/modules/auth/auth.validation";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    enforceRateLimit("auth:login:ip", meta.ipAddress, 20, 15 * 60 * 1000);

    const rawBody: unknown = await request.json();
    const input = loginSchema.parse(rawBody);

    enforceRateLimit(
      "auth:login:account",
      `${meta.ipAddress}:${input.email}`,
      10,
      15 * 60 * 1000
    );

    const authService = createAuthService();
    const result = await authService.login(input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await setSessionCookie(result.sessionToken, result.expiresAt);

    return jsonOk({ user: result.user });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
