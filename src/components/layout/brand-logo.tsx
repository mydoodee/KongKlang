import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D96C91] text-white shadow-[0_4px_12px_-4px_rgba(217,108,145,0.45)]">
        <Wallet className="h-5 w-5" aria-hidden="true" />
      </span>
      {!compact ? (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-[#382D32]">
            KongKlang
          </div>
          <div className="text-xs font-medium text-[#82747A]">กองกลาง</div>
        </div>
      ) : null}
    </div>
  );
}
