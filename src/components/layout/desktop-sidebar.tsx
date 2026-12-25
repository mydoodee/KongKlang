"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  PiggyBank,
  PlusCircle,
  User,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { cn } from "@/lib/utils";

interface DesktopSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onLogout: () => void;
  loggingOut: boolean;
  userDisplayName: string;
  userEmail: string;
  unreadCount?: number;
}

export function DesktopSidebar({
  collapsed,
  onToggleCollapse,
  onLogout,
  loggingOut,
  userDisplayName,
  userEmail,
  unreadCount = 0,
}: DesktopSidebarProps) {
  const pathname = usePathname();

  const activeLinks = [
    {
      href: "/dashboard",
      label: "หน้าหลัก",
      Icon: Home,
      isActive: pathname === "/dashboard",
      badge: 0,
    },
    {
      href: "/funds",
      label: "กองกลาง",
      Icon: PiggyBank,
      isActive: pathname.startsWith("/funds"),
      badge: 0,
    },
    {
      href: "/transactions/new",
      label: "เพิ่มรายการ",
      Icon: PlusCircle,
      isActive: pathname.startsWith("/transactions"),
      badge: 0,
    },
    {
      href: "/notifications",
      label: "กิจกรรม",
      Icon: Bell,
      isActive: pathname.startsWith("/notifications"),
      badge: unreadCount,
    },
    {
      href: "/groups",
      label: "กลุ่มและองค์กร",
      Icon: Building2,
      isActive:
        pathname.startsWith("/groups") || pathname.startsWith("/organizations"),
      badge: 0,
    },
    {
      href: "/profile",
      label: "โปรไฟล์",
      Icon: User,
      isActive: pathname.startsWith("/profile"),
      badge: 0,
    },
  ];

  return (
    <aside
      aria-label="แถบเมนูด้านข้าง"
      className={cn(
        "hidden lg:flex lg:flex-col lg:shrink-0 border-r border-[#F0E4E8] bg-white transition-all duration-200",
        collapsed ? "w-20" : "w-64"
      )}
    >
      <div className="flex h-18 items-center justify-between border-b border-[#F0E4E8] px-4">
        <BrandLogo compact={collapsed} />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-[#82747A] hover:bg-[#FBE8EF] hover:text-[#382D32] cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="h-5 w-5" />
          ) : (
            <ChevronLeft className="h-5 w-5" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 p-3">
        {activeLinks.map(({ href, label, Icon, isActive, badge }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-[#FBE8EF] text-[#382D32]"
                : "text-[#82747A] hover:bg-[#FFF9FA] hover:text-[#382D32]",
              collapsed && "justify-center px-0"
            )}
          >
            <Icon
              className={cn(
                "h-5 w-5 shrink-0",
                isActive ? "text-[#D96C91]" : "text-[#82747A]"
              )}
            />
            {!collapsed ? (
              <>
                <span className="flex-1">{label}</span>
                {badge > 0 ? (
                  <span className="rounded-full bg-[#D96C91] px-2 py-0.5 text-[11px] font-bold text-white">
                    {badge > 99 ? "99+" : badge}
                  </span>
                ) : null}
              </>
            ) : null}
          </Link>
        ))}
      </nav>

      <div className="border-t border-[#F0E4E8] p-3">
        {!collapsed ? (
          <div className="mb-2 rounded-xl bg-[#FFF9FA] px-3 py-2.5 border border-[#F0E4E8]">
            <p className="truncate text-sm font-semibold text-[#382D32]">
              {userDisplayName}
            </p>
            <p className="truncate text-xs text-[#82747A]">{userEmail}</p>
          </div>
        ) : null}
        <button
          type="button"
          disabled={loggingOut}
          onClick={onLogout}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#C65C64] transition-colors hover:bg-[#C65C64]/10 cursor-pointer disabled:opacity-50",
            collapsed && "justify-center px-0"
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed ? (
            <span>{loggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
          ) : null}
        </button>
      </div>
    </aside>
  );
}
