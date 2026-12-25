"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface SubNavProps {
  items: Array<{ href: string; label: string }>;
}

export function SectionSubNav({ items }: SubNavProps) {
  const pathname = usePathname();
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-medium transition-colors",
              active
                ? "bg-[#D96C91] text-white"
                : "border border-[#F0E4E8] bg-white text-[#82747A] hover:bg-[#FBE8EF]/60 hover:text-[#382D32]"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
