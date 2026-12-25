import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createNotificationsService } from "@/modules/notifications/notifications.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { notificationId } = await context.params;
    await createNotificationsService().markAsRead(user.id, notificationId);
    return jsonOk({ read: true });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
