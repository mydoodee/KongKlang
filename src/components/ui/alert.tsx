import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "danger";

const alertStyles: Record<
  AlertVariant,
  { container: string; icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    container: "bg-[#6687A8]/10 border-[#6687A8]/30 text-[#35516B]",
    icon: Info,
  },
  success: {
    container: "bg-[#39866A]/10 border-[#39866A]/30 text-[#255C48]",
    icon: CheckCircle2,
  },
  warning: {
    container: "bg-[#C18A43]/12 border-[#C18A43]/35 text-[#7A5320]",
    icon: AlertTriangle,
  },
  danger: {
    container: "bg-[#C65C64]/10 border-[#C65C64]/30 text-[#92373E]",
    icon: AlertCircle,
  },
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
  ...props
}: AlertProps) {
  const config = alertStyles[variant];
  const Icon = config.icon;

  return (
    <div
      role={variant === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
        config.container,
        className
      )}
      {...props}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold mb-0.5">{title}</p> : null}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
