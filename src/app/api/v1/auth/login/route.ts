import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createAuthService } from "@/modules/auth/auth.service";
import { loginSchema } from "@/modules/auth/auth.validation";
import { setSessionCookie } from "@/modules/auth/session";
import { createMembershipService } from "@/modules/memberships/membership.service";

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

    let joinedOrganizationId: string | undefined;
    let joinedOrganizationType: string | undefined;
    let joinedFundId: string | null | undefined;
    let inviteError: string | undefined;

    if (input.inviteToken) {
      try {
        const joined = await createMembershipService().acceptInvitation(
          result.user.id,
          result.user.email,
          input.inviteToken,
          {
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
          }
        );
        joinedOrganizationId = joined.organizationId;
        joinedOrganizationType = joined.organizationType;
        joinedFundId = joined.fundId;
      } catch (err) {
        inviteError =
          err instanceof AppError
            ? err.message
            : "ไม่สามารถเข้าร่วมกลุ่มอัตโนมัติได้ กรุณาตรวจสอบคำเชิญอีกครั้ง";
        logger.warn("Auto-accept invitation on login failed", {
          userId: result.user.id,
          reason: inviteError,
        });
      }
    }

    return jsonOk({
      user: result.user,
      ...(joinedOrganizationId
        ? {
            joinedOrganizationId,
            joinedOrganizationType,
            joinedFundId: joinedFundId ?? null,
          }
        : {}),
      ...(inviteError ? { inviteError } : {}),
    });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
