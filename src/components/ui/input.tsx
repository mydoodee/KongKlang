import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input({ className, hasError = false, ...props }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={hasError || undefined}
        className={cn(
          "flex min-h-12 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-[#382D32]",
          "placeholder:text-[#82747A]/75 transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D96C91]/35 focus-visible:border-[#D96C91]",
          "disabled:cursor-not-allowed disabled:bg-[#FFF9FA] disabled:opacity-70",
          hasError
            ? "border-[#C65C64] focus-visible:border-[#C65C64] focus-visible:ring-[#C65C64]/25"
            : "border-[#F0E4E8]",
          className
        )}
        {...props}
      />
    );
  }
);
