"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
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

const FUND_PATH_REGEX = /^\/funds\/([0-9a-f-]{36})(?:\/|$)/i;

export function AppShell({
  user,
  initialUnreadCount = 0,
  children,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [polledUnread, setPolledUnread] = React.useState<number | null>(null);
  const [liveSyncedNotice, setLiveSyncedNotice] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const unreadCount = polledUnread ?? initialUnreadCount;

  const activeFundId = React.useMemo(() => {
    const match = pathname.match(FUND_PATH_REGEX);
    return match?.[1] ?? null;
  }, [pathname]);

  const lastVersionRef = React.useRef<string | null>(null);
  const lastScopeRef = React.useRef<string | null>(null);

  // Live Realtime Sync (Section 4.9: notifies client to pull authoritative DB state)
  React.useEffect(() => {
    const scopeKey = activeFundId ?? "global";
    if (lastScopeRef.current !== scopeKey) {
      lastScopeRef.current = scopeKey;
      lastVersionRef.current = null;
    }

    let noticeTimer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;

    async function checkPulse() {
      if (inFlight) return;
      if (document.visibilityState !== "visible") return;
      if (!navigator.onLine) return;

      inFlight = true;
      try {
        const qs = activeFundId
          ? `?fundId=${encodeURIComponent(activeFundId)}`
          : "";
        const res = await fetch(`/api/v1/realtime/pulse${qs}`, {
          cache: "no-store",
        });
        if (!res.ok) return;

        const json = (await res.json()) as {
          data?: { unreadCount?: number; version?: string };
        };
        if (typeof json.data?.unreadCount === "number") {
          setPolledUnread(json.data.unreadCount);
        }
        const nextVersion = json.data?.version;
        if (nextVersion) {
          if (
            lastVersionRef.current !== null &&
            lastVersionRef.current !== nextVersion
          ) {
            lastVersionRef.current = nextVersion;
            router.refresh();
            setLiveSyncedNotice(true);
            if (noticeTimer) clearTimeout(noticeTimer);
            noticeTimer = setTimeout(() => setLiveSyncedNotice(false), 2500);
          } else {
            lastVersionRef.current = nextVersion;
          }
        }
      } catch {
        // Ignore transient network hiccups
      } finally {
        inFlight = false;
      }
    }

    // Initial baseline check + 5s live sync interval + instant check on tab focus
    void checkPulse();
    const timer = setInterval(() => {
      void checkPulse();
    }, 5_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkPulse();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(timer);
      if (noticeTimer) clearTimeout(noticeTimer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [activeFundId, router]);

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
            <div className="flex items-center gap-1.5">
              <span
                title="ซิงก์ข้อมูลอัตโนมัติแบบเรียลไทม์"
                className="inline-flex items-center gap-1 rounded-full bg-[#EBF7F2] px-2.5 py-1 text-[11px] font-medium text-[#2A6851]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#39866A] animate-pulse" />
                สด
              </span>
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
            </div>
          </header>

          {liveSyncedNotice ? (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-20 right-4 z-50 flex items-center gap-1.5 rounded-full border border-[#D96C91]/30 bg-white px-3.5 py-2 text-xs font-medium text-[#8E3556] shadow-md lg:bottom-6 print:hidden"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#D96C91]" aria-hidden="true" />
              อัปเดตยอดล่าสุดแล้ว
            </div>
          ) : null}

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
