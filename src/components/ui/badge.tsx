import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "primary"
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "neutral";

const badgeStyles: Record<BadgeVariant, string> = {
  primary: "bg-[#FBE8EF] text-[#8E3556] border-[#F0E4E8]",
  success: "bg-[#39866A]/12 text-[#27634D] border-[#39866A]/25",
  danger: "bg-[#C65C64]/12 text-[#983B43] border-[#C65C64]/25",
  warning: "bg-[#C18A43]/15 text-[#855B24] border-[#C18A43]/30",
  info: "bg-[#6687A8]/15 text-[#3F5D7A] border-[#6687A8]/30",
  neutral: "bg-[#FFF9FA] text-[#82747A] border-[#F0E4E8]",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
        badgeStyles[variant],
        className
      )}
      {...props}
    />
  );
}
