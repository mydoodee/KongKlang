import { cn } from "@/lib/utils";

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#F0E4E8] bg-white shadow-[0_4px_12px_-4px_rgba(217,108,145,0.35)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/app-icon-192.png"
          alt="โลโก้ KongKlang กองกลาง"
          className="h-full w-full object-contain"
        />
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
