import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createNotificationsService } from "@/modules/notifications/notifications.service";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requirePageUser();
  const unreadCount = await createNotificationsService()
    .countUnread(user.id)
    .catch(() => 0);

  return (
    <AppShell user={user} initialUnreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
