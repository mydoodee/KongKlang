import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { verifyEmailSchema } from "@/modules/auth/auth.validation";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    enforceRateLimit("auth:verify-email", meta.ipAddress, 15, 15 * 60 * 1000);

    const rawBody: unknown = await request.json();
    const input = verifyEmailSchema.parse(rawBody);

    const authService = createAuthService();
    const result = await authService.verifyEmail(input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return jsonOk(result);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
