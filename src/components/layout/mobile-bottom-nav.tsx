"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Home, PiggyBank, Plus, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  unreadCount?: number;
}

export function MobileBottomNav({ unreadCount = 0 }: MobileBottomNavProps) {
  const pathname = usePathname();
  const isHome = pathname === "/dashboard";
  const isFunds = pathname.startsWith("/funds");
  const isActivity = pathname.startsWith("/notifications");
  const isProfile =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/groups") ||
    pathname.startsWith("/organizations");

  return (
    <nav
      aria-label="เมนูนำทางหลักบนมือถือ"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F0E4E8] bg-white/95 backdrop-blur-md lg:hidden pb-safe"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-2">
        <Link
          href="/dashboard"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isHome ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>หน้าหลัก</span>
        </Link>

        <Link
          href="/funds"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isFunds ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <PiggyBank className="h-5 w-5" aria-hidden="true" />
          <span>กองกลาง</span>
        </Link>

        <div className="flex flex-col items-center justify-center">
          <Link
            href="/transactions/new"
            aria-label="เพิ่มรายการ"
            className="flex h-12 w-12 -mt-4 items-center justify-center rounded-2xl bg-[#D96C91] text-white shadow-[0_6px_16px_-4px_rgba(217,108,145,0.55)] transition-colors hover:bg-[#C85B80] active:bg-[#B94F74]"
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </Link>
          <span className="mt-1 text-[11px] font-medium text-[#82747A]">
            เพิ่มรายการ
          </span>
        </div>

        <Link
          href="/notifications"
          className={cn(
            "relative flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isActivity ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <span className="relative">
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 ? (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D96C91] px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </span>
          <span>กิจกรรม</span>
        </Link>

        <Link
          href="/profile"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isProfile ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <User className="h-5 w-5" aria-hidden="true" />
          <span>โปรไฟล์</span>
        </Link>
      </div>
    </nav>
  );
}
