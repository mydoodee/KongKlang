"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  PiggyBank,
  PlusCircle,
  User,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import type { NavItemNotice } from "@/components/layout/mobile-bottom-nav";
import { cn } from "@/lib/utils";

interface DesktopSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onComingSoon: (notice: NavItemNotice) => void;
  onLogout: () => void;
  loggingOut: boolean;
  userDisplayName: string;
  userEmail: string;
}

export function DesktopSidebar({
  collapsed,
  onToggleCollapse,
  onComingSoon,
  onLogout,
  loggingOut,
  userDisplayName,
  userEmail,
}: DesktopSidebarProps) {
  const pathname = usePathname();
  const isHome = pathname === "/dashboard";

  const futureItems: Array<{
    key: string;
    label: string;
    phase: string;
    description: string;
    Icon: typeof PiggyBank;
  }> = [
    {
      key: "funds",
      label: "กองกลาง",
      phase: "Phase 1",
      description:
        "การสร้างกลุ่ม องค์กร และจัดการกองทุนจะเปิดใช้งานใน Phase 1",
      Icon: PiggyBank,
    },
    {
      key: "add",
      label: "เพิ่มรายการ",
      phase: "Phase 2",
      description:
        "การบันทึกเงินเข้า รายจ่าย และบัญชี Double-entry Ledger จะเปิดใช้งานใน Phase 2",
      Icon: PlusCircle,
    },
    {
      key: "activity",
      label: "กิจกรรม",
      phase: "Phase 3",
      description:
        "ศูนย์แจ้งเตือน กิจกรรมล่าสุด และคำขออนุมัติจะเปิดใช้งานใน Phase 3",
      Icon: Bell,
    },
    {
      key: "profile",
      label: "โปรไฟล์",
      phase: "Phase 1",
      description:
        "การแก้ไขโปรไฟล์และการตั้งค่ากลุ่ม/องค์กรจะเปิดใช้งานใน Phase 1",
      Icon: User,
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
        <Link
          href="/dashboard"
          className={cn(
            "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
            isHome
              ? "bg-[#FBE8EF] text-[#382D32]"
              : "text-[#82747A] hover:bg-[#FFF9FA] hover:text-[#382D32]",
            collapsed && "justify-center px-0"
          )}
        >
          <Home
            className={cn(
              "h-5 w-5 shrink-0",
              isHome ? "text-[#D96C91]" : "text-[#82747A]"
            )}
          />
          {!collapsed ? <span>หน้าหลัก</span> : null}
        </Link>

        {futureItems.map(({ key, label, phase, description, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onComingSoon({ label, phase, description })}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#82747A] transition-colors hover:bg-[#FFF9FA] hover:text-[#382D32] cursor-pointer",
              collapsed && "justify-center px-0"
            )}
          >
            <Icon className="h-5 w-5 shrink-0" />
            {!collapsed ? (
              <>
                <span className="flex-1 text-left">{label}</span>
                <span className="rounded-full bg-[#FBE8EF] px-2 py-0.5 text-[10px] font-medium text-[#8E3556]">
                  {phase}
                </span>
              </>
            ) : null}
          </button>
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
