"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Home,
  PiggyBank,
  Plus,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavItemNotice {
  label: string;
  phase: string;
  description: string;
}

interface MobileBottomNavProps {
  onComingSoon: (notice: NavItemNotice) => void;
}

export function MobileBottomNav({ onComingSoon }: MobileBottomNavProps) {
  const pathname = usePathname();
  const isHome = pathname === "/dashboard";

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

        <button
          type="button"
          onClick={() =>
            onComingSoon({
              label: "กองกลาง",
              phase: "Phase 1",
              description:
                "การสร้างกลุ่ม องค์กร และจัดการกองทุนจะเปิดใช้งานใน Phase 1",
            })
          }
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium text-[#82747A] transition-colors hover:text-[#382D32] cursor-pointer"
        >
          <PiggyBank className="h-5 w-5" aria-hidden="true" />
          <span>กองกลาง</span>
        </button>

        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            aria-label="เพิ่มรายการ"
            onClick={() =>
              onComingSoon({
                label: "เพิ่มรายการ",
                phase: "Phase 2",
                description:
                  "การบันทึกเงินเข้า รายจ่าย และบัญชี Double-entry Ledger จะเปิดใช้งานใน Phase 2",
              })
            }
            className="flex h-12 w-12 -mt-4 items-center justify-center rounded-2xl bg-[#D96C91] text-white shadow-[0_6px_16px_-4px_rgba(217,108,145,0.55)] transition-colors hover:bg-[#C85B80] active:bg-[#B94F74] cursor-pointer"
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </button>
          <span className="mt-1 text-[11px] font-medium text-[#82747A]">
            เพิ่มรายการ
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            onComingSoon({
              label: "กิจกรรม",
              phase: "Phase 3",
              description:
                "ศูนย์แจ้งเตือน กิจกรรมล่าสุด และคำขออนุมัติจะเปิดใช้งานใน Phase 3",
            })
          }
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium text-[#82747A] transition-colors hover:text-[#382D32] cursor-pointer"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          <span>กิจกรรม</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onComingSoon({
              label: "โปรไฟล์",
              phase: "Phase 1",
              description:
                "การแก้ไขโปรไฟล์และการตั้งค่ากลุ่ม/องค์กรจะเปิดใช้งานใน Phase 1",
            })
          }
          className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium text-[#82747A] transition-colors hover:text-[#382D32] cursor-pointer"
        >
          <User className="h-5 w-5" aria-hidden="true" />
          <span>โปรไฟล์</span>
        </button>
      </div>
    </nav>
  );
}
