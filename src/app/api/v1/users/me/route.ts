import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createUsersService } from "@/modules/users/users.service";
import { updateProfileSchema } from "@/modules/users/users.validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const service = createUsersService();
    const profile = await service.getProfile(user.id);
    return jsonOk({ user: profile });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function PATCH(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const body: unknown = await request.json();
    const input = updateProfileSchema.parse(body);

    const service = createUsersService();
    const updated = await service.updateProfile(user.id, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ user: updated });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
