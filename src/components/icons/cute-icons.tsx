import * as React from "react";
import { cn } from "@/lib/utils";

interface CuteIconProps {
  className?: string;
}

/**
 * Cute pastel-pink cartoon icons styled to match the KongKlang bass-drum mascot:
 * Warm pink (#F47CA3 / #D96C91), soft cream (#FFF6EA), golden sparkles (#F6C75B),
 * mint accents (#69C29F), and clean dark-plum outlines (#382D32).
 */

export function CuteHomeIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <path
        d="M5.5 14.5L16 6L26.5 14.5V25.5C26.5 26.6 25.6 27.5 24.5 27.5H7.5C6.4 27.5 5.5 26.6 5.5 25.5V14.5Z"
        fill="#FFF6EA"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 15.2L16 5L28.5 15.2"
        stroke="#382D32"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.2 14.2L16 5.4L26.8 14.2L24.5 14.2L16 7.4L7.5 14.2H5.2Z"
        fill="#F47CA3"
      />
      <path
        d="M12.5 27.5V20.5C12.5 18.8 14.1 17.5 16 17.5C17.9 17.5 19.5 18.8 19.5 20.5V27.5"
        fill="#FBE8EF"
        stroke="#382D32"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="17.3" cy="22.8" r="1" fill="#D96C91" />
      <path
        d="M25.5 7.2L26.1 5.5L26.7 7.2L28.4 7.8L26.7 8.4L26.1 10.1L25.5 8.4L23.8 7.8L25.5 7.2Z"
        fill="#F6C75B"
      />
    </svg>
  );
}

export function CuteFundDrumIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      {/* Cute mini pink drum / piggy fund */}
      <ellipse
        cx="17.5"
        cy="17"
        rx="10"
        ry="9.5"
        fill="#F47CA3"
        stroke="#382D32"
        strokeWidth="1.8"
      />
      <ellipse
        cx="14"
        cy="17"
        rx="8.5"
        ry="9.2"
        fill="#FFF6EA"
        stroke="#382D32"
        strokeWidth="1.8"
      />
      <circle
        cx="14"
        cy="17"
        r="4.2"
        fill="#FBE8EF"
        stroke="#D96C91"
        strokeWidth="1.5"
      />
      <path
        d="M14 14.6V19.4M12.3 15.8H15.2C15.9 15.8 16.2 16.9 15.2 17H12.8C12 17.1 12.1 18.2 13 18.2H15.6"
        stroke="#D96C91"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Mini drum legs */}
      <path
        d="M8.5 25L6.5 28M22.5 25L24.5 28"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Sparkle & note */}
      <path
        d="M25.8 6.5L26.4 4.8L27 6.5L28.7 7.1L27 7.7L26.4 9.4L25.8 7.7L24.1 7.1L25.8 6.5Z"
        fill="#F6C75B"
      />
      <circle cx="7.2" cy="7.2" r="1.4" fill="#F47CA3" />
    </svg>
  );
}

export function CuteAddCoinIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <circle
        cx="16"
        cy="16.5"
        r="11"
        fill="#F47CA3"
        stroke="#382D32"
        strokeWidth="1.8"
      />
      <circle
        cx="16"
        cy="16.5"
        r="8"
        fill="#FFF6EA"
        stroke="#D96C91"
        strokeWidth="1.4"
      />
      <path
        d="M16 12.2V20.8M11.7 16.5H20.3"
        stroke="#D96C91"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M25.5 6.8L26.1 5L26.7 6.8L28.5 7.4L26.7 8L26.1 9.8L25.5 8L23.7 7.4L25.5 6.8Z"
        fill="#F6C75B"
      />
    </svg>
  );
}

export function CuteBellIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <path
        d="M16 5.5V7.5"
        stroke="#382D32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9 15C9 10.9 12.1 7.8 16 7.8C19.9 7.8 23 10.9 23 15V19.8L25.2 22.8C25.6 23.3 25.2 24 24.5 24H7.5C6.8 24 6.4 23.3 6.8 22.8L9 19.8V15Z"
        fill="#FCD88B"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 14C12.5 12 13.7 10.6 15.2 10.2"
        stroke="#FFFDF9"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M13.2 24C13.6 25.7 14.7 26.8 16 26.8C17.3 26.8 18.4 25.7 18.8 24"
        fill="#F47CA3"
        stroke="#382D32"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="8.5" r="1.7" fill="#F47CA3" />
    </svg>
  );
}

export function CuteGroupIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      {/* Back buddy */}
      <circle
        cx="21.5"
        cy="12.2"
        r="3.8"
        fill="#FBE8EF"
        stroke="#382D32"
        strokeWidth="1.7"
      />
      <path
        d="M17.2 24.5C17.6 20.8 19.8 18.8 22.5 18.8C25.3 18.8 27.3 20.8 27.7 24.5H17.2Z"
        fill="#F8BBD0"
        stroke="#382D32"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Front buddy */}
      <circle
        cx="12.5"
        cy="11.5"
        r="4.5"
        fill="#FFF6EA"
        stroke="#382D32"
        strokeWidth="1.8"
      />
      <circle cx="11" cy="11.2" r="0.7" fill="#382D32" />
      <circle cx="14" cy="11.2" r="0.7" fill="#382D32" />
      <path
        d="M11.3 13.2C11.9 13.8 13.1 13.8 13.7 13.2"
        stroke="#D96C91"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M4.8 25.5C5.3 20.9 8.4 18.5 12.5 18.5C16.6 18.5 19.7 20.9 20.2 25.5H4.8Z"
        fill="#F47CA3"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CuteProfileIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <circle
        cx="16"
        cy="16"
        r="11.2"
        fill="#FBE8EF"
        stroke="#382D32"
        strokeWidth="1.8"
      />
      <circle
        cx="16"
        cy="12.6"
        r="3.8"
        fill="#FFF6EA"
        stroke="#382D32"
        strokeWidth="1.7"
      />
      <path
        d="M9.5 23.6C10.8 20.2 13.2 18.8 16 18.8C18.8 18.8 21.2 20.2 22.5 23.6"
        fill="#F47CA3"
        stroke="#382D32"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="14.8" cy="12.3" r="0.65" fill="#382D32" />
      <circle cx="17.2" cy="12.3" r="0.65" fill="#382D32" />
    </svg>
  );
}

export function CuteReceiptIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <path
        d="M8 5.5H24V26.5L21 24.5L18.5 26.5L16 24.5L13.5 26.5L11 24.5L8 26.5V5.5Z"
        fill="#FFF6EA"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 11H20.5M11.5 15.5H20.5M11.5 20H16.5"
        stroke="#D96C91"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="7.5" r="2.2" fill="#69C29F" stroke="#382D32" strokeWidth="1.4" />
    </svg>
  );
}

export function CuteShieldIcon({ className }: CuteIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <path
        d="M16 4.8L25.5 8.5V15.5C25.5 21.4 21.5 25.4 16 27.5C10.5 25.4 6.5 21.4 6.5 15.5V8.5L16 4.8Z"
        fill="#C9E7DC"
        stroke="#382D32"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 16.2L15 19L20.2 13.2"
        stroke="#2E7D5E"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
