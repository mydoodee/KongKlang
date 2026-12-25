"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import {
  MobileBottomNav,
  type NavItemNotice,
} from "@/components/layout/mobile-bottom-nav";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { PublicUser } from "@/modules/auth/auth.service";

interface AppShellProps {
  user: PublicUser;
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [notice, setNotice] = React.useState<NavItemNotice | null>(null);
  const [loggingOut, setLoggingOut] = React.useState(false);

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
    <div className="flex min-h-dvh bg-[#FFF9FA] text-[#382D32]">
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onComingSoon={(item) => setNotice(item)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        userDisplayName={user.displayName}
        userEmail={user.email}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#F0E4E8] bg-white/95 px-4 backdrop-blur-md lg:hidden pt-safe">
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

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-10">
          {notice ? (
            <div className="mb-5">
              <Alert
                variant="info"
                title={`${notice.label} (${notice.phase})`}
                className="relative pr-12"
              >
                <p>{notice.description}</p>
                <button
                  type="button"
                  aria-label="ปิดข้อความ"
                  onClick={() => setNotice(null)}
                  className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </Alert>
            </div>
          ) : null}

          {children}
        </main>
      </div>

      <MobileBottomNav onComingSoon={(item) => setNotice(item)} />
    </div>
  );
}
