import React from "react";
import { cn } from "@/lib/utils";

export function TraceRootMark({
  className,
  variant = "forest",
}: {
  className?: string;
  variant?: "forest" | "blush" | "gold";
}) {
  const stroke =
    variant === "gold"
      ? "#CDA45E"
      : variant === "blush"
      ? "#EBC9D0"
      : "#192E1B";

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={cn("w-6 h-6 shrink-0", className)}
      aria-hidden="true"
    >
      {/* Horizon line in antique gold */}
      <line x1="3" y1="13" x2="25" y2="13" stroke="#CDA45E" strokeWidth="1.25" strokeLinecap="round" />
      {/* Trunk & small canopy dots above */}
      <path d="M14 13V7.5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="14" cy="5.2" r="1.4" fill="#CDA45E" />
      <circle cx="10.2" cy="8.2" r="1.15" fill={stroke} opacity="0.9" />
      <circle cx="17.8" cy="8" r="1.15" fill={stroke} opacity="0.9" />
      <circle cx="12" cy="6.2" r="0.9" fill="#D6B4BA" />
      <circle cx="16.4" cy="6.2" r="0.9" fill="#CDA45E" />
      {/* Spreading roots below */}
      <path
        d="M14 13C14 16.5 11.2 19 7.8 22M14 13C14 17 14 19.5 14 23.2M14 13C14 16.5 16.8 19 20.2 22"
        stroke={stroke}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <circle cx="7.4" cy="22.4" r="1" fill={stroke} />
      <circle cx="14" cy="23.8" r="1.05" fill="#CDA45E" />
      <circle cx="20.6" cy="22.4" r="1" fill={stroke} />
    </svg>
  );
}

export function TraceRootLogo({
  tone = "light",
  compact = false,
  className,
}: {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <TraceRootMark variant={tone === "light" ? "blush" : "forest"} className="w-6 h-6" />
      {!compact && (
        <span
          className={cn(
            "font-serif text-[21px] font-normal tracking-[-0.01em] leading-none",
            tone === "light" ? "text-blush" : "text-forest"
          )}
        >
          TraceRoot
        </span>
      )}
    </span>
  );
}
