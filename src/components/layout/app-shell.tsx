"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { Button } from "@/components/ui/button";
import type { PublicUser } from "@/modules/auth/auth.service";

interface AppShellProps {
  user: PublicUser;
  initialUnreadCount?: number;
  children: React.ReactNode;
}

export function AppShell({
  user,
  initialUnreadCount = 0,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [polledUnread, setPolledUnread] = React.useState<number | null>(null);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const unreadCount = polledUnread ?? initialUnreadCount;

  // Lightweight live notification check (database remains single source of truth)
  React.useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/v1/notifications/unread-count");
        if (res.ok) {
          const json = (await res.json()) as {
            data?: { unreadCount?: number };
          };
          if (typeof json.data?.unreadCount === "number") {
            setPolledUnread(json.data.unreadCount);
          }
        }
      } catch {
        // Ignore transient network hiccups
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <PwaProvider>
      <div className="flex min-h-dvh bg-[#FFF9FA] text-[#382D32] print:block print:bg-white">
        <div className="print:hidden lg:flex">
          <DesktopSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            onLogout={handleLogout}
            loggingOut={loggingOut}
            userDisplayName={user.displayName}
            userEmail={user.email}
            unreadCount={unreadCount}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#F0E4E8] bg-white/95 px-4 backdrop-blur-md lg:hidden pt-safe print:hidden">
            <BrandLogo />
            <Button
              variant="ghost"
              size="md"
              loading={loggingOut}
              onClick={handleLogout}
              className="text-[#C65C64] hover:bg-[#C65C64]/10"
            >
              <LogOut className="h-4 w-4" />
              <span>ออก</span>
            </Button>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-10 print:max-w-none print:p-0">
            {children}
          </main>
        </div>

        <div className="print:hidden">
          <MobileBottomNav unreadCount={unreadCount} />
        </div>
      </div>
    </PwaProvider>
  );
}
