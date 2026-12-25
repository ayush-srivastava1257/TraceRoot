import React from "react";
import { cn } from "@/lib/utils";

export type MotifType =
  | "tangled-root"
  | "branching-map"
  | "hidden-knot"
  | "ring-scar"
  | "broken-branch"
  | "severed-root"
  | "canopy"
  | "sprout"
  | "seed";

/**
 * Botanical stippled dot illustrations used in the Problem and Solution sections.
 * Pure SVG with crisp circles so they render sharp at every scale.
 */
export function BotanicalMotif({
  motif,
  tone = "forest",
  className,
}: {
  motif: MotifType;
  tone?: "forest" | "blush";
  className?: string;
}) {
  const main = tone === "forest" ? "#192E1B" : "#D6B4BA";
  const accent = "#CDA45E";

  const dots: { x: number; y: number; r: number; c: string }[] = (() => {
    switch (motif) {
      case "tangled-root":
        return [
          { x: 24, y: 6, r: 1.5, c: main },
          { x: 24, y: 11, r: 1.4, c: main },
          { x: 20, y: 15, r: 1.3, c: main },
          { x: 28, y: 15, r: 1.3, c: accent },
          { x: 16, y: 20, r: 1.25, c: main },
          { x: 23, y: 21, r: 1.4, c: accent },
          { x: 31, y: 20, r: 1.2, c: main },
          { x: 13, y: 26, r: 1.15, c: main },
          { x: 20, y: 27, r: 1.25, c: main },
          { x: 28, y: 26, r: 1.2, c: main },
          { x: 35, y: 27, r: 1.1, c: accent },
          { x: 18, y: 33, r: 1.1, c: main },
          { x: 25, y: 34, r: 1.15, c: accent },
          { x: 32, y: 35, r: 1.0, c: main },
          { x: 23, y: 40, r: 1.1, c: main },
        ];
      case "branching-map":
        return [
          { x: 24, y: 8, r: 2.0, c: accent },
          { x: 14, y: 18, r: 1.5, c: main },
          { x: 24, y: 19, r: 1.5, c: main },
          { x: 34, y: 18, r: 1.5, c: main },
          { x: 9, y: 30, r: 1.3, c: main },
          { x: 18, y: 30, r: 1.4, c: accent },
          { x: 30, y: 30, r: 1.3, c: main },
          { x: 39, y: 30, r: 1.3, c: main },
          { x: 24, y: 39, r: 1.5, c: main },
        ];
      case "hidden-knot":
        return [
          { x: 24, y: 24, r: 2.2, c: accent },
          { x: 19, y: 20, r: 1.3, c: main },
          { x: 29, y: 20, r: 1.3, c: main },
          { x: 19, y: 28, r: 1.3, c: main },
          { x: 29, y: 28, r: 1.3, c: main },
          { x: 14, y: 24, r: 1.2, c: main },
          { x: 34, y: 24, r: 1.2, c: main },
          { x: 24, y: 13, r: 1.3, c: main },
          { x: 24, y: 35, r: 1.3, c: main },
          { x: 16, y: 15, r: 1.0, c: accent },
          { x: 32, y: 33, r: 1.0, c: accent },
          { x: 10, y: 24, r: 1.0, c: main },
          { x: 38, y: 24, r: 1.0, c: main },
        ];
      case "ring-scar":
        return [
          { x: 24, y: 24, r: 1.4, c: accent },
          { x: 24, y: 16, r: 1.2, c: main },
          { x: 31, y: 20, r: 1.2, c: main },
          { x: 31, y: 28, r: 1.2, c: main },
          { x: 24, y: 32, r: 1.2, c: main },
          { x: 17, y: 28, r: 1.2, c: main },
          { x: 17, y: 20, r: 1.2, c: main },
          { x: 24, y: 9, r: 1.2, c: main },
          { x: 36, y: 15, r: 1.2, c: accent },
          { x: 39, y: 24, r: 1.1, c: main },
          { x: 36, y: 33, r: 1.2, c: main },
          { x: 24, y: 39, r: 1.1, c: main },
          { x: 12, y: 33, r: 1.1, c: main },
          { x: 9, y: 24, r: 1.1, c: main },
          { x: 12, y: 15, r: 1.1, c: main },
        ];
      case "broken-branch":
        return [
          { x: 10, y: 34, r: 1.4, c: main },
          { x: 14, y: 29, r: 1.4, c: main },
          { x: 18, y: 24, r: 1.5, c: main },
          { x: 22, y: 20, r: 1.4, c: accent },
          { x: 28, y: 15, r: 1.35, c: main },
          { x: 32, y: 11, r: 1.3, c: main },
          { x: 36, y: 8, r: 1.2, c: accent },
          { x: 27, y: 23, r: 1.1, c: accent },
          { x: 32, y: 27, r: 1.15, c: main },
          { x: 37, y: 31, r: 1.05, c: main },
        ];
      case "severed-root":
        return [
          { x: 24, y: 7, r: 1.4, c: main },
          { x: 24, y: 13, r: 1.4, c: main },
          { x: 21, y: 18, r: 1.3, c: main },
          { x: 27, y: 18, r: 1.3, c: main },
          { x: 13, y: 24, r: 1.2, c: accent },
          { x: 35, y: 24, r: 1.2, c: accent },
          { x: 18, y: 29, r: 1.3, c: main },
          { x: 30, y: 29, r: 1.3, c: main },
          { x: 15, y: 36, r: 1.15, c: main },
          { x: 24, y: 38, r: 1.3, c: accent },
          { x: 33, y: 36, r: 1.15, c: main },
        ];
      case "canopy":
        return [
          { x: 24, y: 38, r: 1.5, c: main },
          { x: 24, y: 32, r: 1.5, c: main },
          { x: 24, y: 26, r: 1.4, c: main },
          { x: 18, y: 21, r: 1.4, c: main },
          { x: 30, y: 21, r: 1.4, c: main },
          { x: 12, y: 17, r: 1.25, c: accent },
          { x: 21, y: 15, r: 1.35, c: main },
          { x: 28, y: 14, r: 1.35, c: accent },
          { x: 36, y: 17, r: 1.25, c: main },
          { x: 17, y: 10, r: 1.2, c: main },
          { x: 24, y: 8, r: 1.45, c: accent },
          { x: 31, y: 10, r: 1.2, c: main },
        ];
      case "sprout":
        return [
          { x: 24, y: 38, r: 1.4, c: main },
          { x: 24, y: 32, r: 1.4, c: main },
          { x: 24, y: 26, r: 1.4, c: main },
          { x: 24, y: 20, r: 1.3, c: accent },
          { x: 18, y: 16, r: 1.4, c: main },
          { x: 14, y: 13, r: 1.5, c: accent },
          { x: 17, y: 10, r: 1.15, c: main },
          { x: 30, y: 16, r: 1.4, c: main },
          { x: 34, y: 13, r: 1.5, c: main },
          { x: 31, y: 10, r: 1.15, c: accent },
        ];
      case "seed":
      default:
        return [
          { x: 24, y: 10, r: 1.35, c: accent },
          { x: 18, y: 17, r: 1.4, c: main },
          { x: 30, y: 17, r: 1.4, c: main },
          { x: 16, y: 25, r: 1.4, c: main },
          { x: 24, y: 23, r: 1.8, c: accent },
          { x: 32, y: 25, r: 1.4, c: main },
          { x: 19, y: 32, r: 1.35, c: main },
          { x: 29, y: 32, r: 1.35, c: main },
          { x: 24, y: 38, r: 1.4, c: main },
        ];
    }
  })();

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn("w-11 h-11 shrink-0", className)}
      aria-hidden="true"
    >
      {motif === "branching-map" && (
        <path
          d="M24 8L14 18M24 8V19M24 8L34 18M14 18L9 30M14 18L18 30M34 18L30 30M34 18L39 30M18 30L24 39M30 30L24 39"
          stroke={main}
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
      )}
      {motif === "severed-root" && (
        <line x1="8" y1="24" x2="40" y2="24" stroke={accent} strokeDasharray="2 3" strokeWidth="1" />
      )}
      {motif === "ring-scar" && (
        <circle cx="24" cy="24" r="14.5" stroke={main} strokeOpacity="0.18" strokeWidth="0.8" />
      )}
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c} />
      ))}
    </svg>
  );
}

/**
 * Small botanical agent emblem (leaf, seed, cone, root, branch, spore).
 */
export function AgentEmblem({
  emblem,
  tone = "forest",
  className,
}: {
  emblem: "leaf" | "seed" | "cone" | "root" | "branch" | "spore";
  tone?: "forest" | "blush" | "gold";
  className?: string;
}) {
  const c =
    tone === "gold" ? "#CDA45E" : tone === "blush" ? "#EBC9D0" : "#192E1B";

  return (
    <svg viewBox="0 0 28 28" fill="none" className={cn("w-7 h-7 shrink-0", className)} aria-hidden="true">
      {emblem === "leaf" && (
        <>
          <circle cx="14" cy="7" r="1.4" fill="#CDA45E" />
          <circle cx="10" cy="12" r="1.25" fill={c} />
          <circle cx="18" cy="12" r="1.25" fill={c} />
          <circle cx="9.5" cy="17" r="1.2" fill={c} />
          <circle cx="14" cy="14.5" r="1.15" fill="#CDA45E" />
          <circle cx="18.5" cy="17" r="1.2" fill={c} />
          <circle cx="14" cy="21.5" r="1.25" fill={c} />
        </>
      )}
      {emblem === "seed" && (
        <>
          <circle cx="14" cy="6.5" r="1.2" fill={c} />
          <circle cx="10.5" cy="12" r="1.35" fill={c} />
          <circle cx="17.5" cy="12" r="1.35" fill={c} />
          <circle cx="14" cy="14.5" r="1.6" fill="#CDA45E" />
          <circle cx="11" cy="18.5" r="1.25" fill={c} />
          <circle cx="17" cy="18.5" r="1.25" fill={c} />
          <circle cx="14" cy="22.5" r="1.15" fill={c} />
        </>
      )}
      {emblem === "cone" && (
        <>
          <circle cx="14" cy="6" r="1.2" fill="#CDA45E" />
          <circle cx="11.5" cy="10" r="1.2" fill={c} />
          <circle cx="16.5" cy="10" r="1.2" fill={c} />
          <circle cx="9" cy="14.5" r="1.2" fill={c} />
          <circle cx="14" cy="14.5" r="1.3" fill="#CDA45E" />
          <circle cx="19" cy="14.5" r="1.2" fill={c} />
          <circle cx="11.5" cy="19" r="1.25" fill={c} />
          <circle cx="16.5" cy="19" r="1.25" fill={c} />
          <circle cx="14" cy="22.8" r="1.15" fill={c} />
        </>
      )}
      {emblem === "root" && (
        <>
          <circle cx="14" cy="6" r="1.35" fill={c} />
          <circle cx="14" cy="11" r="1.3" fill="#CDA45E" />
          <circle cx="9.5" cy="16" r="1.2" fill={c} />
          <circle cx="14" cy="17.5" r="1.2" fill={c} />
          <circle cx="18.5" cy="16" r="1.2" fill={c} />
          <circle cx="7" cy="22" r="1.1" fill={c} />
          <circle cx="14" cy="23" r="1.15" fill="#CDA45E" />
          <circle cx="21" cy="22" r="1.1" fill={c} />
        </>
      )}
      {emblem === "branch" && (
        <>
          <path d="M14 23V6M14 15L8 9M14 12L20 7.5" stroke={c} strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="14" cy="6" r="1.3" fill="#CDA45E" />
          <circle cx="8" cy="9" r="1.3" fill={c} />
          <circle cx="20" cy="7.5" r="1.3" fill="#CDA45E" />
          <circle cx="14" cy="14" r="1.2" fill={c} />
          <circle cx="14" cy="22" r="1.3" fill={c} />
        </>
      )}
      {emblem === "spore" && (
        <>
          <circle cx="14" cy="14" r="1.75" fill="#CDA45E" />
          <circle cx="8" cy="9" r="1.1" fill={c} />
          <circle cx="20" cy="9" r="1.1" fill={c} />
          <circle cx="7.5" cy="18.5" r="1.1" fill={c} />
          <circle cx="20.5" cy="18.5" r="1.1" fill={c} />
          <circle cx="14" cy="6.5" r="1.05" fill={c} />
          <circle cx="14" cy="22" r="1.05" fill={c} />
        </>
      )}
    </svg>
  );
}
