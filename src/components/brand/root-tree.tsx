"use client";

import React, { useEffect, useRef } from "react";
import { cn, mulberry32 } from "@/lib/utils";

interface Dot {
  x: number;
  y: number;
  r: number;
  color: string;
  alpha: number;
  order: number; // 0..1 entrance timing
  layer: "trunk" | "branch" | "leaf" | "root";
  drift?: boolean;
  phase?: number;
}

interface BranchSeg {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  w0: number;
  w1: number;
  depth: number;
  isRoot: boolean;
}

function quadPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  ];
}

function generateTreeDots(
  width: number,
  height: number,
  groundRatio: number,
  seed: number,
  density: "full" | "medium" | "compact"
): Dot[] {
  const rand = mulberry32(seed);
  const groundY = height * groundRatio;
  const cx = width * 0.50;
  const scale = Math.min(width / 760, height / 760);

  const dots: Dot[] = [];
  const branches: BranchSeg[] = [];
  const foliagePads: { x: number; y: number; rx: number; ry: number; density: number }[] = [];

  const densityFactor = density === "full" ? 1.0 : density === "medium" ? 0.72 : 0.48;

  // Recursive graceful arching branch builder matching traceroot-landing-gold.png
  function growBranch(
    x0: number,
    y0: number,
    angle: number,
    length: number,
    w0: number,
    depth: number,
    maxDepth: number,
    archSign: number
  ) {
    // Organic sinuous curve (gentle arch outward then lift subtly toward tips)
    const curve = archSign * (0.16 + rand() * 0.14) + (rand() - 0.5) * 0.14;
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;
    const cxPt = x0 + Math.cos(angle + curve) * length * 0.52;
    const cyPt = y0 + Math.sin(angle + curve) * length * 0.52;
    const w1 = Math.max(0.75 * scale, w0 * (depth === 0 ? 0.58 : 0.54));

    const pad = 26 * scale;
    const clampedX1 = Math.max(pad, Math.min(width - pad, x1));
    const clampedY1 = Math.max(pad, Math.min(groundY - 34 * scale, y1));

    branches.push({
      x0,
      y0,
      x1: clampedX1,
      y1: clampedY1,
      cx: Math.max(pad, Math.min(width - pad, cxPt)),
      cy: Math.max(pad, Math.min(groundY - 24 * scale, cyPt)),
      w0,
      w1,
      depth,
      isRoot: false,
    });

    // Attach lacy elliptical foliage pads along outer arching branches
    if (depth >= 2) {
      foliagePads.push({
        x: clampedX1,
        y: clampedY1,
        rx: (depth >= maxDepth ? 34 : 26) * scale * (0.9 + rand() * 0.4),
        ry: (depth >= maxDepth ? 18 : 15) * scale * (0.85 + rand() * 0.35),
        density: depth >= maxDepth ? 1.0 : 0.72,
      });
      if (depth === 2 && rand() > 0.25) {
        const [mx, my] = quadPoint(x0, y0, cxPt, cyPt, clampedX1, clampedY1, 0.58);
        foliagePads.push({
          x: mx,
          y: my,
          rx: 25 * scale,
          ry: 14 * scale,
          density: 0.65,
        });
      }
    }

    if (depth >= maxDepth) return;

    const kids = depth === 1 ? 3 : rand() > 0.38 ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const startT = depth === 1 ? 0.48 + i * 0.24 : 0.68 + rand() * 0.3;
      const [sx, sy] = quadPoint(x0, y0, cxPt, cyPt, clampedX1, clampedY1, Math.min(1, startT));
      const spread = depth === 1 ? 0.85 : 0.78;
      const offset =
        ((i / Math.max(1, kids - 1)) - 0.5) * spread + (rand() - 0.5) * 0.22;
      let nextAngle = angle + offset;
      // Encourage wider graceful lateral reach instead of stiff upward broom
      if (nextAngle > -0.18) nextAngle = -0.18 - rand() * 0.16;
      if (nextAngle < -Math.PI + 0.18) nextAngle = -Math.PI + 0.18 + rand() * 0.16;
      growBranch(
        sx,
        sy,
        nextAngle,
        length * (0.62 + rand() * 0.18),
        w1 * (0.9 - i * 0.04),
        depth + 1,
        maxDepth,
        archSign * (rand() > 0.35 ? 1 : -1)
      );
    }
  }

  // Tall gracefully curving trunk leaning slightly right (just like traceroot-landing-gold.png)
  const trunkBaseX = cx - 10 * scale;
  const trunkMidX = cx + 10 * scale;
  const trunkMidY = groundY - 120 * scale;
  const trunkTopX = cx + 28 * scale;
  const trunkTopY = groundY - 295 * scale;

  // Lower trunk segment
  branches.push({
    x0: trunkBaseX,
    y0: groundY,
    x1: trunkMidX,
    y1: trunkMidY,
    cx: cx - 2 * scale,
    cy: groundY - 58 * scale,
    w0: 25 * scale,
    w1: 14 * scale,
    depth: 0,
    isRoot: false,
  });
  // Upper trunk leader continuing high into the crown
  branches.push({
    x0: trunkMidX,
    y0: trunkMidY,
    x1: trunkTopX,
    y1: trunkTopY,
    cx: cx + 22 * scale,
    cy: groundY - 205 * scale,
    w0: 14 * scale,
    w1: 5.5 * scale,
    depth: 0,
    isRoot: false,
  });

  // Curving arching boughs spaced naturally along the tall central trunk
  const lowerBoughs: {
    seg: "low" | "high";
    t: number;
    angle: number;
    len: number;
    w: number;
    maxD: number;
    arch: number;
  }[] = [
    // Lower sweeping left & right boughs framing the open airy silhouette
    { seg: "high", t: 0.18, angle: -2.68, len: 108 * scale, w: 6.4 * scale, maxD: 3, arch: -1 },
    { seg: "high", t: 0.24, angle: -0.46, len: 112 * scale, w: 6.6 * scale, maxD: 3, arch: 1 },
    // Mid wide sweeping boughs
    { seg: "high", t: 0.44, angle: -2.38, len: 122 * scale, w: 6.0 * scale, maxD: 3, arch: 1 },
    { seg: "high", t: 0.52, angle: -0.74, len: 118 * scale, w: 6.2 * scale, maxD: 3, arch: -1 },
    // Upper curving crown boughs
    { seg: "high", t: 0.72, angle: -2.06, len: 96 * scale, w: 5.2 * scale, maxD: 3, arch: 1 },
    { seg: "high", t: 0.78, angle: -1.04, len: 98 * scale, w: 5.2 * scale, maxD: 3, arch: -1 },
    // Crown apex tufts (tall rounded dome like reference)
    { seg: "high", t: 0.94, angle: -1.78, len: 78 * scale, w: 4.0 * scale, maxD: 3, arch: 1 },
    { seg: "high", t: 0.98, angle: -1.28, len: 82 * scale, w: 4.0 * scale, maxD: 3, arch: -1 },
    { seg: "high", t: 1.0, angle: -1.52, len: 72 * scale, w: 3.4 * scale, maxD: 3, arch: 1 },
  ];

  for (const b of lowerBoughs) {
    const [sx, sy] =
      b.seg === "low"
        ? quadPoint(trunkBaseX, groundY, cx - 2 * scale, groundY - 58 * scale, trunkMidX, trunkMidY, b.t)
        : quadPoint(trunkMidX, trunkMidY, cx + 22 * scale, groundY - 205 * scale, trunkTopX, trunkTopY, b.t);
    growBranch(sx, sy, b.angle + (rand() - 0.5) * 0.1, b.len, b.w, 1, b.maxD, b.arch);
  }

  // Organic wide-spreading twisting root system strictly below groundY
  function growRoot(
    x0: number,
    y0: number,
    angle: number,
    length: number,
    w0: number,
    depth: number,
    maxDepth: number
  ) {
    const wiggle = (rand() - 0.5) * 0.62;
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;
    const cxPt = x0 + Math.cos(angle + wiggle) * length * 0.52;
    const cyPt = y0 + Math.sin(angle + wiggle) * length * 0.52;
    const w1 = Math.max(0.8 * scale, w0 * 0.56);

    const padX = 24 * scale;
    const padBottom = 18 * scale;
    const clampedX1 = Math.max(padX, Math.min(width - padX, x1));
    const clampedY1 = Math.max(groundY + 4, Math.min(height - padBottom, y1));

    branches.push({
      x0,
      y0,
      x1: clampedX1,
      y1: clampedY1,
      cx: Math.max(padX, Math.min(width - padX, cxPt)),
      cy: Math.max(groundY + 3, Math.min(height - padBottom, cyPt)),
      w0,
      w1,
      depth,
      isRoot: true,
    });

    if (depth >= maxDepth) return;

    const kids = depth === 0 ? 2 : rand() > 0.45 ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const spread = depth === 0 ? 0.68 : 0.78;
      const offset = ((i / Math.max(1, kids - 1)) - 0.5) * spread + (rand() - 0.5) * 0.32;
      let nextAngle = angle + offset;
      if (nextAngle < 0.14) nextAngle = 0.14 + rand() * 0.2;
      if (nextAngle > Math.PI - 0.14) nextAngle = Math.PI - 0.14 - rand() * 0.2;
      const startT = 0.5 + rand() * 0.46;
      const [sx, sy] = quadPoint(x0, y0, cxPt, cyPt, clampedX1, clampedY1, startT);
      growRoot(sx, sy, nextAngle, length * (0.56 + rand() * 0.18), w1 * 0.88, depth + 1, maxDepth);
    }
  }

  // Root collar flare strictly below horizon — begins growing at t=0.00 alongside trunk base
  for (let i = 0; i < Math.round(150 * densityFactor); i++) {
    const t = rand();
    const y = groundY + 0.6 + t * 24 * scale;
    const halfW = (28 * scale) * Math.pow(1 - t * 0.72, 1.32);
    const x = trunkBaseX + (rand() - 0.5) * 2 * halfW;
    dots.push({
      x,
      y,
      r: (0.8 + rand() * 1.1) * scale,
      color: "#192E1B",
      alpha: 0.72 + rand() * 0.26,
      order: t * 0.14,
      layer: "root",
    });
  }

  const rootSeeds = [
    { angle: Math.PI - 0.2, len: 92 * scale, w: 9.8 * scale, maxD: 3 },
    { angle: Math.PI - 0.52, len: 108 * scale, w: 11.4 * scale, maxD: 3 },
    { angle: Math.PI - 0.96, len: 94 * scale, w: 10.6 * scale, maxD: 3 },
    { angle: Math.PI / 2 + 0.06, len: 98 * scale, w: 11.8 * scale, maxD: 3 },
    { angle: 1.02, len: 96 * scale, w: 10.4 * scale, maxD: 3 },
    { angle: 0.58, len: 110 * scale, w: 11.4 * scale, maxD: 3 },
    { angle: 0.22, len: 92 * scale, w: 9.6 * scale, maxD: 3 },
  ];
  for (const r of rootSeeds) {
    growRoot(trunkBaseX + (rand() - 0.5) * 14 * scale, groundY + 2, r.angle, r.len, r.w, 0, r.maxD);
  }

  // Stipple branches & roots — both sprout simultaneously outward from the ground-line intersection
  for (const seg of branches) {
    const approxLen = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0);
    const perUnit = seg.isRoot ? 1.8 : seg.depth === 0 ? 4.4 : seg.depth === 1 ? 1.9 : 1.1;
    const count = Math.max(8, Math.round(approxLen * perUnit * (seg.w0 / (10 * scale) + 0.72) * densityFactor * 0.72));

    for (let i = 0; i < count; i++) {
      const t = rand();
      const [px, py] = quadPoint(seg.x0, seg.y0, seg.cx, seg.cy, seg.x1, seg.y1, t);
      const halfW = (seg.w0 + (seg.w1 - seg.w0) * t) * 0.52;
      const tx = 2 * (1 - t) * (seg.cx - seg.x0) + 2 * t * (seg.x1 - seg.cx);
      const ty = 2 * (1 - t) * (seg.cy - seg.y0) + 2 * t * (seg.y1 - seg.cy);
      const norm = Math.hypot(tx, ty) || 1;
      const nx = -ty / norm;
      const ny = tx / norm;
      const edgeBias = rand();
      const spread = (edgeBias < 0.34 ? (rand() > 0.5 ? 1 : -1) * (0.62 + rand() * 0.38) : (rand() - 0.5) * 2) * halfW;
      const dx = px + nx * spread;
      const dy = py + ny * spread;

      if (seg.isRoot) {
        if (dy < groundY + 0.5) continue;
        // Roots grow downward from the exact ground line simultaneously with the trunk
        dots.push({
          x: dx,
          y: dy,
          r: (0.68 + rand() * 1.15) * scale,
          color: "#192E1B",
          alpha: 0.68 + rand() * 0.3,
          order: 0.04 + (seg.depth / 4) * 0.68 + t * 0.14,
          layer: "root",
        });
      } else {
        if (dy > groundY - 0.5) continue;
        // Lower trunk starts at t=0.00; upper trunk continues seamlessly from ~0.18
        const trunkOrder = seg.y0 >= groundY - 2 ? t * 0.2 : 0.18 + t * 0.2;
        const isGoldBark = seg.depth >= 2 && rand() < 0.14;
        dots.push({
          x: dx,
          y: dy,
          r: (0.62 + rand() * (seg.depth >= 2 ? 0.85 : 1.1)) * scale,
          color: isGoldBark ? "#CDA45E" : "#D6B4BA",
          alpha: isGoldBark ? 0.82 : (seg.depth >= 2 ? 0.44 : 0.62) + rand() * 0.32,
          order: seg.depth === 0 ? trunkOrder : 0.24 + (seg.depth / 4) * 0.42 + t * 0.08,
          layer: seg.depth === 0 ? "trunk" : "branch",
        });
      }
    }
  }

  // Lacy botanical foliage pads tightly anchored to branch tips (no stray far-out specks)
  for (const pad of foliagePads) {
    const count = Math.round(58 * pad.density * densityFactor);
    const goldBias = rand() < 0.36;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.78);
      const x = pad.x + Math.cos(a) * pad.rx * dist;
      const y = pad.y + Math.sin(a) * pad.ry * dist;
      if (y > groundY - 18 * scale || y < 14 * scale || x < 14 * scale || x > width - 14 * scale) continue;

      const isGold = rand() < (goldBias ? 0.34 : 0.18);
      const drift = isGold && rand() < 0.018;
      dots.push({
        x,
        y,
        r: (isGold ? 0.72 + rand() * 0.92 : 0.58 + rand() * 0.86) * scale,
        color: isGold ? "#CDA45E" : "#D6B4BA",
        alpha: isGold ? 0.75 + rand() * 0.24 : 0.46 + rand() * 0.44,
        order: 0.52 + rand() * 0.38,
        layer: "leaf",
        drift,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  return dots;
}

export interface RootTreeProps {
  className?: string;
  /** Normalized Y position (0..1) where Forest meets Blush & dot colors flip */
  groundRatio?: number;
  seed?: number;
  density?: "full" | "medium" | "compact";
  animate?: boolean;
  showGroundLine?: boolean;
  groundLineWidth?: number;
}

/**
 * High-DPI seeded stippled ink tree crossing the Forest/Blush horizon.
 * Background and dot colors switch strictly at groundRatio.
 */
export function RootTree({
  className,
  groundRatio = 0.64,
  seed = 4219,
  density = "full",
  animate = true,
  showGroundLine = false,
  groundLineWidth = 1.5,
}: RootTreeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const logicalW = 760;
    const logicalH = 760;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;

    const dots = generateTreeDots(logicalW, logicalH, groundRatio, seed, density);
    const staticDots = dots.filter((d) => !d.drift);
    const driftingDots = dots.filter((d) => d.drift);

    // Pre-render all static dots ONCE to an offscreen canvas for silky 60 FPS blitting
    const staticCanvas = document.createElement("canvas");
    staticCanvas.width = logicalW * dpr;
    staticCanvas.height = logicalH * dpr;
    const sCtx = staticCanvas.getContext("2d");
    let staticBuilt = false;

    const buildStaticBitmap = () => {
      if (!sCtx || staticBuilt) return;
      sCtx.save();
      sCtx.scale(dpr, dpr);
      sCtx.clearRect(0, 0, logicalW, logicalH);
      if (showGroundLine) {
        const gy = logicalH * groundRatio;
        sCtx.fillStyle = "#CDA45E";
        sCtx.fillRect(0, gy - groundLineWidth / 2, logicalW, groundLineWidth);
      }
      for (let i = 0; i < staticDots.length; i++) {
        const d = staticDots[i];
        sCtx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
        sCtx.fillStyle = d.color;
        sCtx.beginPath();
        sCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        sCtx.fill();
      }
      sCtx.restore();
      staticBuilt = true;
    };

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const shouldAnimate = animate && !reducedMotion;
    const startTime = performance.now();
    const growDuration = 1650;
    let rafId = 0;
    let isVisible = true;
    let growthDone = !shouldAnimate;

    // Build bitmap & paint immediately when skipping entrance animation (zero flash)
    if (growthDone) {
      buildStaticBitmap();
      drawStaticFrame();
      if (reducedMotion) return;
    }

    function drawStaticFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx.drawImage(staticCanvas, 0, 0);
    }

    function draw(now: number) {
      if (!ctx || !canvas) return;
      const elapsed = now - startTime;
      const progress = shouldAnimate ? Math.min(1, elapsed / growDuration) : 1;
      const tSec = now * 0.001;

      if (progress < 1) {
        // Entrance growth phase: draw revealed dots once until done
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, logicalW, logicalH);
        if (showGroundLine) {
          const gy = logicalH * groundRatio;
          ctx.fillStyle = "#CDA45E";
          ctx.fillRect(0, gy - groundLineWidth / 2, logicalW, groundLineWidth);
        }
        for (let i = 0; i < staticDots.length; i++) {
          const d = staticDots[i];
          if (progress < d.order) continue;
          let alpha = d.alpha;
          if (progress < d.order + 0.14) alpha *= (progress - d.order) / 0.14;
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < driftingDots.length; i++) {
          const d = driftingDots[i];
          if (progress < d.order) continue;
          ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        // Settled phase: ONE single bitmap blit + only ~25 drifting leaf specks!
        if (!growthDone) {
          buildStaticBitmap();
          growthDone = true;
        }
        drawStaticFrame();
        ctx.save();
        ctx.scale(dpr, dpr);
        for (let i = 0; i < driftingDots.length; i++) {
          const d = driftingDots[i];
          const ox = reducedMotion ? 0 : Math.sin(tSec * 0.55 + (d.phase ?? 0)) * 2.1;
          const oy = reducedMotion ? 0 : Math.cos(tSec * 0.42 + (d.phase ?? 0)) * 1.8;
          ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x + ox, d.y + oy, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!reducedMotion && isVisible) {
        rafId = requestAnimationFrame(draw);
      }
    }

    // Pause animation completely whenever the tree scrolls off-screen
    const observer = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries[0]?.isIntersecting ?? true;
        if (nextVisible && !isVisible) {
          isVisible = true;
          if (!reducedMotion) rafId = requestAnimationFrame(draw);
        } else if (!nextVisible && isVisible) {
          isVisible = false;
          cancelAnimationFrame(rafId);
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    rafId = requestAnimationFrame(draw);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [groundRatio, seed, density, animate, showGroundLine, groundLineWidth]);

  return (
    <canvas
      ref={canvasRef}
      className={cn("block w-full h-auto select-none pointer-events-none", className)}
      aria-label="Stippled botanical tree with Dusty Rose and gold canopy above the ground line and Forest roots below"
      role="img"
    />
  );
}

/**
 * Faint wide spread of roots used behind the Final CTA band on Blush.
 */
export function RootSpreadBackdrop({
  className,
  color = "#192E1B",
  opacity = 0.08,
  seed = 7731,
}: {
  className?: string;
  color?: string;
  opacity?: number;
  seed?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 1200;
    const h = 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const rand = mulberry32(seed);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;

    const context = ctx;
    function drawRoot(x0: number, y0: number, angle: number, len: number, width: number, depth: number) {
      const curve = (rand() - 0.5) * 0.45;
      const x1 = x0 + Math.cos(angle) * len;
      const y1 = y0 + Math.sin(angle) * len;
      const cx = x0 + Math.cos(angle + curve) * len * 0.52;
      const cy = y0 + Math.sin(angle + curve) * len * 0.52;
      const steps = Math.max(18, Math.round(len * 0.55));
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const [px, py] = quadPoint(x0, y0, cx, cy, x1, y1, t);
        const spread = (width * (1 - t * 0.55)) * 0.5;
        context.globalAlpha = opacity * (0.45 + rand() * 0.55);
        context.beginPath();
        context.arc(
          px + (rand() - 0.5) * spread * 2,
          py + (rand() - 0.5) * spread * 2,
          0.9 + rand() * 1.4,
          0,
          Math.PI * 2
        );
        context.fill();
      }
      if (depth >= 3) return;
      const kids = 2;
      for (let i = 0; i < kids; i++) {
        const offset = (i === 0 ? -1 : 1) * (0.28 + rand() * 0.3);
        const [sx, sy] = quadPoint(x0, y0, cx, cy, x1, y1, 0.58 + rand() * 0.38);
        drawRoot(sx, sy, angle + offset, len * 0.68, width * 0.66, depth + 1);
      }
    }

    const startAngles = [0.35, 0.72, 1.12, 1.57, 2.02, 2.42, 2.79];
    for (const a of startAngles) {
      drawRoot(w * 0.5 + (rand() - 0.5) * 60, 0, a, 155 + rand() * 55, 11, 0);
    }

    ctx.restore();
  }, [color, opacity, seed]);

  return (
    <canvas
      ref={canvasRef}
      className={cn("block w-full h-full object-cover pointer-events-none select-none", className)}
      aria-hidden="true"
    />
  );
}
