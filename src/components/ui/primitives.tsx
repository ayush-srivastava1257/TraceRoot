"use client";

import React, { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AgentStatus, InvestigationStatus, SeverityLevel } from "@/types/traceroot";

/* -------------------------------------------------------------------------- */
/*                                   Panel                                    */
/* -------------------------------------------------------------------------- */

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: "forest" | "forest-deep" | "blush" | "blush-paper" | "blush-soft";
  bordered?: boolean;
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

export function Panel({
  surface = "blush-paper",
  bordered = true,
  interactive = false,
  padding = "md",
  className,
  children,
  ...props
}: PanelProps) {
  const surfaceStyles: Record<NonNullable<PanelProps["surface"]>, string> = {
    forest: "bg-forest text-blush",
    "forest-deep": "bg-forest-deep text-blush",
    blush: "bg-blush text-forest",
    "blush-soft": "bg-blush-soft text-forest",
    "blush-paper": "bg-blush-paper text-forest",
  };
  const borderStyles =
    surface === "forest" || surface === "forest-deep"
      ? "border border-forest-line"
      : "border border-blush-line";
  const padStyles = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-7",
  };

  return (
    <div
      className={cn(
        "rounded-[4px] transition-all duration-200",
        surfaceStyles[surface],
        bordered && borderStyles,
        interactive &&
          (surface === "forest" || surface === "forest-deep"
            ? "hover:border-gold/60 hover:-translate-y-0.5 cursor-pointer"
            : "hover:border-forest/40 hover:-translate-y-0.5 cursor-pointer"),
        padStyles[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Button                                   */
/* -------------------------------------------------------------------------- */

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "gold" | "forest" | "outline-light" | "outline-dark" | "ghost-light" | "ghost-dark";
  size?: "sm" | "md" | "lg";
  asChild?: boolean;
}

export function Button({
  variant = "gold",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
    gold: "bg-gold text-forest hover:bg-gold-soft active:scale-[0.985] font-medium border border-gold",
    forest: "bg-forest text-blush hover:bg-forest-soft active:scale-[0.985] font-medium border border-forest",
    "outline-light":
      "bg-transparent text-blush border border-rose/45 hover:border-gold hover:text-gold active:scale-[0.985]",
    "outline-dark":
      "bg-transparent text-forest border border-forest/35 hover:border-forest hover:bg-forest/5 active:scale-[0.985]",
    "ghost-light":
      "bg-transparent text-blush hover:bg-blush/10 border border-transparent active:scale-[0.985]",
    "ghost-dark":
      "bg-transparent text-forest hover:bg-forest/8 border border-transparent active:scale-[0.985]",
  };
  const sizeStyles = {
    sm: "h-8 px-4 text-[12px] tracking-[0.01em]",
    md: "h-10 px-5 text-[13.5px]",
    lg: "h-12 px-7 text-[14.5px]",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full transition-all duration-150 whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Badge                                    */
/* -------------------------------------------------------------------------- */

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "forest" | "blush" | "gold-solid" | "outline-dark" | "outline-light" | "hatched-dark";
}

export function Badge({
  tone = "outline-dark",
  className,
  children,
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps["tone"]>, string> = {
    forest: "bg-forest text-blush border border-forest",
    blush: "bg-blush text-forest border border-blush-line-strong",
    "gold-solid": "bg-gold text-forest border border-gold",
    "outline-dark": "bg-transparent text-forest border border-forest/30",
    "outline-light": "bg-transparent text-rose border border-rose/35",
    "hatched-dark": "pattern-hatch-forest text-forest border border-forest/40",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[2px] px-2 py-0.5 text-[11px] font-mono uppercase tracking-[0.06em] whitespace-nowrap",
        styles[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                             SeverityIndicator                              */
/*       Strictly pairs text label + geometric shape / fill pattern           */
/* -------------------------------------------------------------------------- */

export function SeverityIndicator({
  severity,
  surface = "blush",
  className,
}: {
  severity: SeverityLevel;
  surface?: "blush" | "forest";
  className?: string;
}) {
  const isForest = surface === "forest";
  const label = severity.toUpperCase();

  const shapeMap: Record<SeverityLevel, React.ReactNode> = {
    critical: (
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <polygon
          points="6,0.6 11.4,6 6,11.4 0.6,6"
          fill={isForest ? "#CDA45E" : "#192E1B"}
        />
      </svg>
    ),
    high: (
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <polygon
          points="6,1 11.2,10.6 0.8,10.6"
          fill={isForest ? "#D6B4BA" : "#192E1B"}
        />
      </svg>
    ),
    medium: (
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <circle cx="6" cy="6" r="4.8" stroke={isForest ? "#CDA45E" : "#192E1B"} strokeWidth="1.4" fill="none" />
        <path d="M6 1.2 A4.8 4.8 0 0 1 6 10.8 Z" fill={isForest ? "#CDA45E" : "#192E1B"} />
      </svg>
    ),
    low: (
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <circle cx="6" cy="6" r="4.5" stroke={isForest ? "#D6B4BA" : "#192E1B"} strokeWidth="1.4" fill="none" />
      </svg>
    ),
    info: (
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="8" height="8" stroke={isForest ? "#D6B4BA" : "#192E1B"} strokeWidth="1.3" fill="none" />
      </svg>
    ),
  };

  const wrapperStyle = isForest
    ? severity === "critical"
      ? "border-gold/70 text-gold bg-gold/10"
      : severity === "high"
      ? "border-rose/60 text-blush pattern-hatch-rose"
      : "border-rose/35 text-rose bg-transparent"
    : severity === "critical"
    ? "border-forest bg-forest text-blush"
    : severity === "high"
    ? "border-forest/70 pattern-hatch-forest text-forest"
    : severity === "medium"
    ? "border-forest/45 bg-blush-soft text-forest"
    : "border-forest/25 bg-transparent text-forest/85";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 border rounded-[2px] font-mono text-[10.5px] tracking-[0.06em] whitespace-nowrap",
        wrapperStyle,
        className
      )}
    >
      {shapeMap[severity]}
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                              StatusIndicator                               */
/* -------------------------------------------------------------------------- */

export function StatusIndicator({
  status,
  surface = "blush",
  className,
}: {
  status: AgentStatus | InvestigationStatus | "passed" | "failed" | "running" | "open" | "awaiting-review" | "approved" | "rejected" | "pr-opened" | "triaged" | "fix-ready" | "changes-requested" | "draft";
  surface?: "blush" | "forest";
  className?: string;
}) {
  const isForest = surface === "forest";
  const label = status.replace(/-/g, " ").toUpperCase();

  const isPositive = status === "completed" || status === "passed" || status === "verified" || status === "resolved" || status === "approved" || status === "pr-opened";
  const isActive = status === "active" || status === "running" || status === "investigating" || status === "fix-proposed" || status === "fix-ready";
  const isAlert = status === "failed" || status === "rejected" || status === "changes-requested";

  const ink = isForest
    ? isActive
      ? "#CDA45E"
      : isPositive
      ? "#EBC9D0"
      : "#D6B4BA"
    : "#192E1B";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.06em] px-2 py-0.5 rounded-[2px] border whitespace-nowrap",
        isForest
          ? isActive
            ? "border-gold/60 text-gold bg-gold/10"
            : isAlert
            ? "border-rose/70 text-blush pattern-hatch-rose"
            : "border-rose/30 text-blush"
          : isAlert
          ? "border-forest bg-forest text-blush"
          : isActive
          ? "border-forest/65 pattern-hatch-forest text-forest"
          : isPositive
          ? "border-forest/40 bg-blush-soft text-forest"
          : "border-forest/25 bg-transparent text-forest/80",
        className
      )}
    >
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
        {isPositive && (
          <path d="M2 6.2L4.8 9L10 3.2" stroke={isAlert ? "#EBC9D0" : ink} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {isActive && (
          <circle cx="6" cy="6" r="3.4" fill={ink} />
        )}
        {isAlert && (
          <path d="M3 3L9 9M9 3L3 9" stroke={isForest ? "#EBC9D0" : "#EBC9D0"} strokeWidth="1.6" strokeLinecap="round" />
        )}
        {!isPositive && !isActive && !isAlert && (
          <rect x="2.5" y="2.5" width="7" height="7" rx="1" stroke={ink} strokeWidth="1.3" fill="none" />
        )}
      </svg>
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 GroundLine                                 */
/* -------------------------------------------------------------------------- */

export function GroundLine({
  className,
  withNode = false,
  tone = "gold",
}: {
  className?: string;
  withNode?: boolean;
  tone?: "gold" | "forest" | "rose";
}) {
  const color =
    tone === "gold" ? "bg-gold" : tone === "forest" ? "bg-forest/25" : "bg-rose/30";
  return (
    <div className={cn("relative w-full flex items-center", className)} aria-hidden="true">
      <div className={cn("h-px w-full", color)} />
      {withNode && (
        <span className="absolute left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-gold ring-4 ring-forest" />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              RootProgressBar                               */
/* -------------------------------------------------------------------------- */

export function RootProgressBar({
  value,
  max = 100,
  surface = "blush",
  label,
  showPercent = true,
  className,
}: {
  value: number;
  max?: number;
  surface?: "blush" | "forest";
  label?: string;
  showPercent?: boolean;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const isForest = surface === "forest";
  return (
    <div className={cn("w-full", className)}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between mb-1.5 text-[11.5px]">
          {label && (
            <span className={isForest ? "text-rose" : "text-forest/80"}>{label}</span>
          )}
          {showPercent && (
            <span className={cn("font-mono", isForest ? "text-gold" : "text-forest font-medium")}>
              {pct}%
            </span>
          )}
        </div>
      )}
      <div className="relative h-2 w-full flex items-center">
        <div
          className={cn(
            "h-[2px] w-full rounded-full",
            isForest ? "bg-rose/22" : "bg-forest/18"
          )}
        />
        <div
          className={cn(
            "absolute left-0 h-[3px] rounded-full transition-all duration-500",
            isForest ? "bg-gold" : "bg-forest"
          )}
          style={{ width: `${pct}%` }}
        />
        <span
          className={cn(
            "absolute w-2.5 h-2.5 rounded-full border transition-all duration-500 -translate-x-1/2",
            isForest ? "bg-gold border-forest" : "bg-gold border-forest"
          )}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Tooltip                                   */
/* -------------------------------------------------------------------------- */

export function Tooltip({
  content,
  children,
  side = "right",
  className,
}: {
  content: string;
  children: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const pos = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2.5",
    left: "right-full top-1/2 -translate-y-1/2 mr-2.5",
  };
  return (
    <span
      className={cn("relative inline-flex", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className={cn(
            "pointer-events-none absolute z-50 px-2.5 py-1 rounded-[2px] bg-forest-deep border border-gold/45 text-blush text-[11px] font-mono whitespace-nowrap",
            pos[side]
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                              NavigationItem                                */
/* -------------------------------------------------------------------------- */

export function NavigationItem({
  href,
  label,
  icon,
  active = false,
  collapsed = false,
  badge,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  collapsed?: boolean;
  badge?: string | number;
  onClick?: () => void;
}) {
  const inner = (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "group relative flex items-center transition-colors duration-150",
        collapsed
          ? cn(
              "w-10 h-10 mx-auto justify-center rounded-[5px] border",
              active
                ? "bg-forest-soft border-gold/60 text-gold"
                : "border-transparent text-rose/80 hover:text-blush hover:bg-forest-soft/70"
            )
          : cn(
              "gap-2.5 h-9 px-2.5 rounded-[3px] text-[13px]",
              active
                ? "bg-forest-soft text-gold font-medium"
                : "text-blush/80 hover:text-blush hover:bg-forest-soft/60"
            )
      )}
    >
      {active && !collapsed && (
        <span
          className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-gold rounded-full"
          aria-hidden="true"
        />
      )}
      <span className={cn("shrink-0 flex items-center justify-center", active ? "text-gold" : "text-rose/80 group-hover:text-blush")}>
        {icon}
      </span>
      {!collapsed && <span className="truncate flex-1">{label}</span>}
      {!collapsed && badge !== undefined && (
        <span
          className={cn(
            "font-mono text-[10px] px-1.5 py-0.5 rounded-[2px]",
            active ? "bg-gold/20 text-gold" : "bg-rose/12 text-rose"
          )}
        >
          {badge}
        </span>
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip content={label} side="right" className="flex w-full justify-center">
        {inner}
      </Tooltip>
    );
  }
  return inner;
}
