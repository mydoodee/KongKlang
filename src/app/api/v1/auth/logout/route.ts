import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { createAuthService } from "@/modules/auth/auth.service";
import { clearSessionCookie, readSessionToken } from "@/modules/auth/session";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const token = await readSessionToken(request);
    const authService = createAuthService();
    await authService.logout(token, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    await clearSessionCookie();
    return jsonOk({ loggedOut: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
