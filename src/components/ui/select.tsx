import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ className, hasError = false, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        aria-invalid={hasError || undefined}
        className={cn(
          "flex min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-[#382D32]",
          "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D96C91]/35 focus-visible:border-[#D96C91]",
          "disabled:cursor-not-allowed disabled:bg-[#FFF9FA] disabled:opacity-70",
          hasError ? "border-[#C65C64]" : "border-[#F0E4E8]",
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);
