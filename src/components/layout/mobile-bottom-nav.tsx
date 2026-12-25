"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import {
  CuteBellIcon,
  CuteFundDrumIcon,
  CuteHomeIcon,
  CuteProfileIcon,
} from "@/components/icons/cute-icons";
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
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-1.5">
        <Link
          href="/dashboard"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isHome ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <CuteHomeIcon className={cn("h-6 w-6", !isHome && "opacity-80")} />
          <span>หน้าหลัก</span>
        </Link>

        <Link
          href="/funds"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isFunds ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <CuteFundDrumIcon className={cn("h-6 w-6", !isFunds && "opacity-80")} />
          <span>กองกลาง</span>
        </Link>

        <div className="flex flex-col items-center justify-center">
          <Link
            href="/transactions/new"
            aria-label="เพิ่มรายการ"
            className="flex h-12 w-12 -mt-4 items-center justify-center rounded-2xl border-2 border-[#382D32]/15 bg-[#D96C91] text-white shadow-[0_6px_16px_-4px_rgba(217,108,145,0.55)] transition-transform hover:bg-[#C85B80] active:scale-95"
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
            "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isActivity ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <span className="relative">
            <CuteBellIcon className={cn("h-6 w-6", !isActivity && "opacity-80")} />
            {unreadCount > 0 ? (
              <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D96C91] px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </span>
          <span>กิจกรรม</span>
        </Link>

        <Link
          href="/profile"
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors",
            isProfile ? "text-[#D96C91]" : "text-[#82747A] hover:text-[#382D32]"
          )}
        >
          <CuteProfileIcon className={cn("h-6 w-6", !isProfile && "opacity-80")} />
          <span>โปรไฟล์</span>
        </Link>
      </div>
    </nav>
  );
}
