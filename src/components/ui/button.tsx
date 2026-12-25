import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "outline";
export type ButtonSize = "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#D96C91] text-white hover:bg-[#C85B80] active:bg-[#B94F74] shadow-[0_2px_10px_-2px_rgba(217,108,145,0.35)]",
  secondary:
    "bg-[#FBE8EF] text-[#382D32] hover:bg-[#F5D7E3] active:bg-[#EFC6D7]",
  outline:
    "bg-white text-[#382D32] border border-[#F0E4E8] hover:bg-[#FFF9FA] hover:border-[#D96C91]/40",
  ghost:
    "bg-transparent text-[#382D32] hover:bg-[#FBE8EF]/70 active:bg-[#FBE8EF]",
  danger:
    "bg-[#C65C64] text-white hover:bg-[#B24C54] active:bg-[#9E4148]",
};

const sizeClasses: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 py-2.5 text-sm font-semibold rounded-xl",
  lg: "min-h-12 px-5 py-3 text-base font-semibold rounded-2xl",
  icon: "min-h-11 min-w-11 p-2.5 rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-colors duration-150 select-none cursor-pointer",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D96C91]",
          "disabled:opacity-55 disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {loading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : null}
        {children}
      </button>
    );
  }
);
