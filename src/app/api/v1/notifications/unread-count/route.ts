import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createNotificationsService } from "@/modules/notifications/notifications.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const unreadCount = await createNotificationsService().countUnread(user.id);
    return jsonOk({ unreadCount });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
