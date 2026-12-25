import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StateKind = "loading" | "empty" | "error" | "success";

export interface StateViewProps {
  kind: StateKind;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

const iconConfig: Record<
  StateKind,
  { bg: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  loading: {
    bg: "bg-[#FBE8EF]",
    iconColor: "text-[#D96C91] animate-spin",
    Icon: Loader2,
  },
  empty: {
    bg: "bg-[#FBE8EF]",
    iconColor: "text-[#D96C91]",
    Icon: Inbox,
  },
  error: {
    bg: "bg-[#C65C64]/12",
    iconColor: "text-[#C65C64]",
    Icon: AlertCircle,
  },
  success: {
    bg: "bg-[#39866A]/12",
    iconColor: "text-[#39866A]",
    Icon: CheckCircle2,
  },
};

export function StateView({
  kind,
  title,
  description,
  action,
  className,
}: StateViewProps) {
  const { bg, iconColor, Icon } = iconConfig[kind];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-[#F0E4E8] bg-white px-6 py-10 text-center",
        className
      )}
    >
      <div
        className={cn(
          "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl",
          bg
        )}
      >
        <Icon className={cn("h-7 w-7", iconColor)} />
      </div>
      <h3 className="text-base font-semibold text-[#382D32]">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#82747A]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
