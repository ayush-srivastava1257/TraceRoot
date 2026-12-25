"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  MarkerType,
  Position,
  BaseEdge,
  EdgeLabelRenderer,
  useReactFlow,
  type EdgeProps,
  type NodeProps,
  type Node,
  type Edge,
} from "@xyflow/react";
import { Maximize2, Minimize2, Network, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureNodeData, SeverityLevel } from "@/types/traceroot";
import { ARCHITECTURE_EDGES, ARCHITECTURE_NODES } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Button, Panel, RootProgressBar, SeverityIndicator } from "@/components/ui/primitives";
import { DemoBanner, EmptyState } from "@/components/ui/data-components";

const NODE_W = 216;
const NODE_H = 78;

function BotanicalNode({ data, selected }: NodeProps<Node<ArchitectureNodeData>>) {
  return (
    <div
      style={{ width: NODE_W, minHeight: NODE_H }}
      className={cn(
        "rounded-[4px] border px-3.5 py-2.5 transition-all cursor-pointer flex flex-col justify-center",
        selected
          ? "bg-forest text-blush border-gold ring-2 ring-gold"
          : data.risk === "critical"
          ? "bg-blush-soft text-forest border-forest"
          : "bg-blush-paper text-forest border-forest/35 hover:border-forest"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-gold !border-forest !w-2 !h-2" />
      <div className="flex items-center justify-between gap-2 mb-1">
        <span
          className={cn(
            "font-mono text-[9.5px] uppercase tracking-[0.08em]",
            selected ? "text-gold" : "text-forest/60"
          )}
        >
          {data.kind}
        </span>
        <span
          className={cn(
            "w-2 h-2 rounded-full border shrink-0",
            data.risk === "critical"
              ? "bg-gold border-forest"
              : data.risk === "high"
              ? "bg-forest border-forest"
              : "bg-transparent border-forest/60"
          )}
        />
      </div>
      <div className="font-serif text-[14px] leading-snug truncate">{data.label}</div>
      <div
        className={cn(
          "font-mono text-[10px] truncate mt-0.5",
          selected ? "text-rose" : "text-forest/65"
        )}
      >
        {data.path}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-forest !border-gold !w-2 !h-2" />
    </div>
  );
}

interface TierBandData extends Record<string, unknown> {
  label: string;
  width: number;
  dashed?: boolean;
}

function TierBandNode({ data }: NodeProps<Node<TierBandData>>) {
  return (
    <div
      style={{ width: data.width }}
      className={cn(
        "pointer-events-none select-none pt-1 flex items-center gap-3",
        data.dashed ? "border-t border-dashed border-forest/35" : "border-t border-forest/20"
      )}
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-forest/65 bg-blush-paper px-2 py-0.5 -mt-3 border border-forest/15 rounded-[2px]">
        {data.label}
      </span>
    </div>
  );
}

interface DistinctEdgeData extends Record<string, unknown> {
  laneY?: number;
  bypassX?: number | null;
  entryY?: number;
  exitXOffset?: number;
  targetXOffset?: number;
  relation?: "incoming" | "outgoing" | "neutral" | "hovered";
  sourceLabel?: string;
  targetLabel?: string;
  isCurved?: boolean;
  showLabel?: boolean;
  onHover?: (id: string | null) => void;
}

function buildRoundedOrthogonalPath(pts: Array<[number, number]>, r = 10): string {
  if (pts.length < 2) return "";
  // Remove consecutive duplicate points
  const clean: Array<[number, number]> = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.abs(pts[i][0] - prev[0]) > 0.5 || Math.abs(pts[i][1] - prev[1]) > 0.5) {
      clean.push(pts[i]);
    }
  }
  if (clean.length === 2) {
    return `M ${clean[0][0]},${clean[0][1]} L ${clean[1][0]},${clean[1][1]}`;
  }
  let d = `M ${clean[0][0]},${clean[0][1]}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const [x0, y0] = clean[i - 1];
    const [x1, y1] = clean[i];
    const [x2, y2] = clean[i + 1];
    const d1 = Math.hypot(x1 - x0, y1 - y0);
    const d2 = Math.hypot(x2 - x1, y2 - y1);
    const radius = Math.min(r, d1 / 2, d2 / 2);
    const vx1 = (x1 - x0) / (d1 || 1);
    const vy1 = (y1 - y0) / (d1 || 1);
    const vx2 = (x2 - x1) / (d2 || 1);
    const vy2 = (y2 - y1) / (d2 || 1);
    const sx = x1 - vx1 * radius;
    const sy = y1 - vy1 * radius;
    const ex = x1 + vx2 * radius;
    const ey = y1 + vy2 * radius;
    d += ` L ${sx},${sy} Q ${x1},${y1} ${ex},${ey}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last[0]},${last[1]}`;
  return d;
}

/**
 * Custom edge guaranteeing:
 * 1. Every edge gets its own horizontal lane Y (never collapsed onto a single bus line).
 * 2. Multi-layer skip edges route cleanly around intermediate nodes via a side bypass corridor.
 * 3. Active/hovered edges display a crisp `source -> target` pill label right on the line.
 */
function DistinctRouteEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerEnd,
  style,
  data,
}: EdgeProps<Edge<DistinctEdgeData>>) {
  const sx = sourceX + (data?.exitXOffset ?? 0);
  const tx = targetX + (data?.targetXOffset ?? 0);
  const laneY = data?.laneY ?? sourceY + (targetY - sourceY) / 2;
  const bypassX = data?.bypassX ?? null;
  const entryY = data?.entryY ?? targetY - 22;

  let edgePath = "";
  let labelX = (sx + tx) / 2;
  let labelY = laneY;

  if (data?.isCurved) {
    // Smooth fan-out cubic bezier with distinct midpoint height per edge
    const c1y = laneY;
    const c2y = bypassX !== null ? entryY : targetY - Math.max(40, (targetY - laneY) * 0.6);
    if (bypassX !== null) {
      edgePath = `M ${sx},${sourceY} C ${sx},${sourceY + 50} ${bypassX},${(sourceY + targetY) * 0.35} ${bypassX},${(sourceY + targetY) * 0.5} C ${bypassX},${(sourceY + targetY) * 0.68} ${tx},${targetY - 50} ${tx},${targetY}`;
      labelX = bypassX;
      labelY = (sourceY + targetY) * 0.5;
    } else {
      edgePath = `M ${sx},${sourceY} C ${sx},${c1y} ${tx},${c2y} ${tx},${targetY}`;
      labelX = (sx + tx) / 2;
      labelY = (c1y + c2y) / 2;
    }
  } else if (bypassX !== null) {
    // Skip-layer route: down to unique lane -> across to bypass corridor -> down clear of ALL nodes -> across to entry lane -> down to target handle
    const pts: Array<[number, number]> = [
      [sx, sourceY],
      [sx, laneY],
      [bypassX, laneY],
      [bypassX, entryY],
      [tx, entryY],
      [tx, targetY],
    ];
    edgePath = buildRoundedOrthogonalPath(pts, 10);
    labelX = bypassX;
    labelY = (laneY + entryY) / 2;
  } else {
    // Adjacent-layer route with unique horizontal lane per edge
    const pts: Array<[number, number]> = [
      [sx, sourceY],
      [sx, laneY],
      [tx, laneY],
      [tx, targetY],
    ];
    edgePath = buildRoundedOrthogonalPath(pts, 10);
    labelX = (sx + tx) / 2;
    labelY = laneY;
  }

  const relation = data?.relation ?? "neutral";
  const showLabel = Boolean(data?.showLabel && data?.sourceLabel && data?.targetLabel);

  return (
    <g
      onMouseEnter={() => data?.onHover?.(id)}
      onMouseLeave={() => data?.onHover?.(null)}
      className="cursor-pointer"
    >
      {/* Wide invisible hit target for easy hover */}
      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={14} />
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      {showLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "none",
              zIndex: 30,
            }}
            className={cn(
              "px-2 py-0.5 rounded-[3px] font-mono text-[9.5px] whitespace-nowrap border",
              relation === "incoming"
                ? "bg-forest text-gold border-gold"
                : relation === "outgoing"
                ? "bg-forest text-blush border-forest"
                : "bg-blush-paper text-forest border-forest/40"
            )}
          >
            {data?.sourceLabel} → {data?.targetLabel}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

const nodeTypes = { botanical: BotanicalNode, tierBand: TierBandNode };
const edgeTypes = { distinct: DistinctRouteEdge };

const KIND_RANK: Record<string, number> = {
  gateway: 0,
  service: 1,
  module: 2,
  data: 3,
};

interface ComputedLayout {
  positions: Record<string, { x: number; y: number }>;
  bands: Node<TierBandData>[];
  edgeRouting: Record<
    string,
    { laneY: number; bypassX: number | null; entryY: number; exitXOffset: number; targetXOffset: number }
  >;
  layerCount: number;
  isolatedCount: number;
}

/**
 * Deterministic top-to-bottom hierarchical layout with:
 * - Guaranteed non-overlapping card positions
 * - Distinct horizontal Y lanes for every edge (ZERO bus-bar merging)
 * - Outer left/right bypass corridors for skip-layer edges (ZERO lines behind cards)
 * - Staggered port handle offsets when a node has multiple edges
 */
function computeHierarchicalLayout(
  rawNodes: Node<ArchitectureNodeData>[],
  rawEdges: Edge[],
  mode: "hierarchical" | "root"
): ComputedLayout {
  if (rawNodes.length === 0) {
    return { positions: {}, bands: [], edgeRouting: {}, layerCount: 0, isolatedCount: 0 };
  }

  const nodeIds = rawNodes.map((n) => n.id);
  const kindById = Object.fromEntries(rawNodes.map((n) => [n.id, n.data.kind]));
  const parents: Record<string, string[]> = {};
  const children: Record<string, string[]> = {};
  for (const id of nodeIds) {
    parents[id] = [];
    children[id] = [];
  }
  for (const e of rawEdges) {
    if (e.source === e.target || !children[e.source] || !parents[e.target]) continue;
    if (!children[e.source].includes(e.target)) children[e.source].push(e.target);
    if (!parents[e.target].includes(e.source)) parents[e.target].push(e.source);
  }

  const connected = nodeIds.filter((id) => parents[id].length > 0 || children[id].length > 0);
  const isolated = nodeIds.filter((id) => parents[id].length === 0 && children[id].length === 0);

  const layerOf: Record<string, number> = {};
  if (connected.length > 0) {
    let roots = connected
      .filter((id) => parents[id].length === 0)
      .sort(
        (a, b) =>
          (KIND_RANK[kindById[a]] ?? 2) - (KIND_RANK[kindById[b]] ?? 2) ||
          children[b].length - children[a].length ||
          a.localeCompare(b)
      );
    if (roots.length === 0) {
      roots = [
        [...connected].sort(
          (a, b) =>
            (KIND_RANK[kindById[a]] ?? 2) - (KIND_RANK[kindById[b]] ?? 2) ||
            children[b].length - children[a].length ||
            a.localeCompare(b)
        )[0],
      ];
    }

    const rootSet = new Set(roots);
    const visited = new Set<string>();
    const queue: Array<[string, number]> = roots.map((r) => [r, 0]);
    while (queue.length > 0) {
      const [cur, depth] = queue.shift()!;
      if (depth > 10) continue;
      if (layerOf[cur] === undefined || depth > layerOf[cur]) {
        layerOf[cur] = depth;
      }
      visited.add(cur);
      for (const nxt of children[cur]) {
        if (nxt === cur || (rootSet.has(nxt) && depth > 0)) continue;
        if (!visited.has(nxt) || (depth + 1 > (layerOf[nxt] ?? -1) && depth + 1 <= connected.length)) {
          queue.push([nxt, depth + 1]);
        }
      }
    }

    const maxDepth = Math.max(0, ...Object.values(layerOf));
    for (const id of connected) {
      if (layerOf[id] === undefined) {
        layerOf[id] = Math.min(maxDepth, KIND_RANK[kindById[id]] ?? 1);
      }
    }
  }

  const layersMap = new Map<number, string[]>();
  for (const [id, lyr] of Object.entries(layerOf)) {
    const bucket = layersMap.get(lyr) ?? [];
    bucket.push(id);
    layersMap.set(lyr, bucket);
  }
  const connectedLayers: string[][] = [...layersMap.keys()]
    .sort((a, b) => a - b)
    .map((k) =>
      (layersMap.get(k) ?? []).sort((a, b) => children[b].length - children[a].length || a.localeCompare(b))
    );

  // Two-pass barycenter crossing reduction
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < connectedLayers.length; i++) {
      const prevIdx = new Map(connectedLayers[i - 1].map((id, idx) => [id, idx]));
      connectedLayers[i].sort((a, b) => {
        const avg = (id: string) => {
          const hits = parents[id].filter((p) => prevIdx.has(p)).map((p) => prevIdx.get(p)!);
          return hits.length ? hits.reduce((s, v) => s + v, 0) / hits.length : 999;
        };
        return avg(a) - avg(b) || a.localeCompare(b);
      });
    }
    for (let i = connectedLayers.length - 2; i >= 0; i--) {
      const nextIdx = new Map(connectedLayers[i + 1].map((id, idx) => [id, idx]));
      connectedLayers[i].sort((a, b) => {
        const avg = (id: string) => {
          const hits = children[id].filter((c) => nextIdx.has(c)).map((c) => nextIdx.get(c)!);
          return hits.length ? hits.reduce((s, v) => s + v, 0) / hits.length : 999;
        };
        return avg(a) - avg(b) || a.localeCompare(b);
      });
    }
  }

  // Balance standalone modules in a landscape grid
  const isolatedSorted = [...isolated].sort(
    (a, b) => (KIND_RANK[kindById[a]] ?? 2) - (KIND_RANK[kindById[b]] ?? 2) || a.localeCompare(b)
  );
  const connectedMax = Math.max(0, ...connectedLayers.map((r) => r.length));
  const isoCols = Math.max(4, connectedMax, Math.ceil(Math.sqrt(isolatedSorted.length * 1.4)));
  const isolatedLayers: string[][] = [];
  for (let i = 0; i < isolatedSorted.length; i += isoCols) {
    isolatedLayers.push(isolatedSorted.slice(i, i + isoCols));
  }

  const allLayers = [...connectedLayers, ...isolatedLayers];
  const xStep = mode === "root" ? 292 : 280;
  // Count max outgoing edges leaving each layer so we size the horizontal gutter generously
  const outgoingPerRow = connectedLayers.map((_, rIdx) =>
    rawEdges.filter((e) => layerOf[e.source] === rIdx).length
  );
  const maxCols = Math.max(1, ...allLayers.map((r) => r.length));
  const totalWidth = Math.max(NODE_W, (maxCols - 1) * xStep + NODE_W);
  const centerX = totalWidth / 2;

  const positions: Record<string, { x: number; y: number }> = {};
  const rowTopY: number[] = [];
  const bands: Node<TierBandData>[] = [];
  const bandPad = 96;

  let currentY = 36;
  connectedLayers.forEach((row, rowIdx) => {
    rowTopY.push(currentY);
    const label =
      rowIdx === 0
        ? "Entry Points"
        : rowIdx === connectedLayers.length - 1
        ? "Core / Leaf Dependencies"
        : `Layer ${rowIdx + 1}`;
    bands.push({
      id: `__band-conn-${rowIdx}`,
      type: "tierBand",
      position: { x: -bandPad, y: currentY - 18 },
      draggable: false,
      selectable: false,
      focusable: false,
      zIndex: 0,
      data: { label, width: totalWidth + bandPad * 2, dashed: false },
    });
    const rowSpan = (row.length - 1) * xStep + NODE_W;
    const startX = centerX - rowSpan / 2;
    row.forEach((id, colIdx) => {
      const normFromCenter =
        row.length > 1 ? Math.abs(colIdx - (row.length - 1) / 2) / ((row.length - 1) / 2) : 0;
      const archY = mode === "root" ? Math.round(normFromCenter * 18) : 0;
      positions[id] = {
        x: Math.round(startX + colIdx * xStep),
        y: currentY + archY,
      };
    });
    // Generous gutter sized specifically for how many distinct horizontal lanes leave this layer
    const laneCount = Math.max(1, outgoingPerRow[rowIdx] ?? 1);
    const gutter = Math.min(200, Math.max(112, laneCount * 15 + 52));
    currentY += NODE_H + gutter;
  });

  // Compute unique horizontal lane Y, side bypass X for skip-layer edges, and handle port offsets
  const edgeRouting: ComputedLayout["edgeRouting"] = {};
  const bySourceLayer = new Map<number, Edge[]>();
  const skipEdges: Edge[] = [];
  const edgesBySource = new Map<string, Edge[]>();
  const edgesByTarget = new Map<string, Edge[]>();

  for (const e of rawEdges) {
    if (!positions[e.source] || !positions[e.target]) continue;
    const sl = layerOf[e.source] ?? 0;
    const list = bySourceLayer.get(sl) ?? [];
    list.push(e);
    bySourceLayer.set(sl, list);
    if ((layerOf[e.target] ?? 0) - sl > 1) skipEdges.push(e);

    const out = edgesBySource.get(e.source) ?? [];
    out.push(e);
    edgesBySource.set(e.source, out);

    const inc = edgesByTarget.get(e.target) ?? [];
    inc.push(e);
    edgesByTarget.set(e.target, inc);
  }

  // Spread port offsets cleanly along bottom/top edges of multi-edge nodes
  const exitOffsetMap = new Map<string, number>();
  const targetOffsetMap = new Map<string, number>();
  for (const [, list] of edgesBySource.entries()) {
    list.sort((a, b) => (positions[a.target]?.x ?? 0) - (positions[b.target]?.x ?? 0));
    const n = list.length;
    const spread = Math.min(18, 92 / Math.max(1, n));
    list.forEach((e, i) => {
      exitOffsetMap.set(e.id, n === 1 ? 0 : (i - (n - 1) / 2) * spread);
    });
  }
  for (const [, list] of edgesByTarget.entries()) {
    list.sort((a, b) => (positions[a.source]?.x ?? 0) - (positions[b.source]?.x ?? 0));
    const n = list.length;
    const spread = Math.min(18, 92 / Math.max(1, n));
    list.forEach((e, i) => {
      targetOffsetMap.set(e.id, n === 1 ? 0 : (i - (n - 1) / 2) * spread);
    });
  }

  // Assign each skip edge a dedicated outer left/right corridor so it NEVER crosses any card
  const skipSideIndex = { left: 0, right: 0 };
  const bypassById = new Map<string, number>();
  skipEdges
    .sort((a, b) => (positions[a.source]?.x ?? 0) - (positions[b.source]?.x ?? 0))
    .forEach((e) => {
      const srcCenter = (positions[e.source]?.x ?? 0) + NODE_W / 2;
      const side: "left" | "right" = srcCenter <= centerX ? "left" : "right";
      const idx = skipSideIndex[side]++;
      const x = side === "left" ? -36 - idx * 20 : totalWidth + 36 + idx * 20;
      bypassById.set(e.id, x);
    });

  // Assign each edge leaving a layer its OWN unique horizontal Y lane
  for (const [sl, list] of bySourceLayer.entries()) {
    const sorted = [...list].sort(
      (a, b) => (positions[a.source]?.x ?? 0) - (positions[b.source]?.x ?? 0) || (positions[a.target]?.x ?? 0) - (positions[b.target]?.x ?? 0)
    );
    const topBase = (rowTopY[sl] ?? 0) + NODE_H + 22;
    const nextRowTop = sl + 1 < rowTopY.length ? rowTopY[sl + 1] : topBase + 100;
    const avail = Math.max(40, nextRowTop - topBase - 24);
    const step = sorted.length > 1 ? avail / (sorted.length - 1) : 0;

    sorted.forEach((e, idx) => {
      const tl = layerOf[e.target] ?? sl + 1;
      const laneY = Math.round(topBase + (sorted.length === 1 ? avail / 2 : idx * step));
      const entryY = Math.round((rowTopY[tl] ?? nextRowTop) - 24 - ((idx % 3) * 10));
      edgeRouting[e.id] = {
        laneY,
        bypassX: bypassById.get(e.id) ?? null,
        entryY,
        exitXOffset: exitOffsetMap.get(e.id) ?? 0,
        targetXOffset: targetOffsetMap.get(e.id) ?? 0,
      };
    });
  }

  // Standalone tier at the bottom
  if (isolatedLayers.length > 0) {
    if (connectedLayers.length > 0) currentY += 20;
    bands.push({
      id: "__band-isolated",
      type: "tierBand",
      position: { x: -bandPad, y: currentY - 24 },
      draggable: false,
      selectable: false,
      focusable: false,
      zIndex: 0,
      data: {
        label: "Standalone Modules (no internal links)",
        width: totalWidth + bandPad * 2,
        dashed: true,
      },
    });
    isolatedLayers.forEach((row) => {
      const rowSpan = (row.length - 1) * xStep + NODE_W;
      const startX = centerX - rowSpan / 2;
      row.forEach((id, colIdx) => {
        positions[id] = {
          x: Math.round(startX + colIdx * xStep),
          y: currentY,
        };
      });
      currentY += NODE_H + 54;
    });
  }

  return {
    positions,
    bands,
    edgeRouting,
    layerCount: connectedLayers.length + (isolatedLayers.length > 0 ? 1 : 0),
    isolatedCount: isolated.length,
  };
}

function AutoFitOnChange({ trigger }: { trigger: string }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const t = setTimeout(() => {
      fitView({ padding: 0.14, duration: 220 });
    }, 60);
    return () => clearTimeout(t);
  }, [fitView, trigger]);
  return null;
}

export default function ArchitecturePage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [baseNodes, setBaseNodes] = useState<Node<ArchitectureNodeData>[]>(isLive ? [] : ARCHITECTURE_NODES);
  const [baseEdges, setBaseEdges] = useState<Edge[]>(isLive ? [] : ARCHITECTURE_EDGES);
  const [riskFilter, setRiskFilter] = useState<"all" | SeverityLevel>("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("api-billing");
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!isLive) {
      setBaseNodes(ARCHITECTURE_NODES);
      setBaseEdges(ARCHITECTURE_EDGES);
      setSelectedNodeId("api-billing");
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryArchitecture(selectedRepo.id).then((data) => {
      if (cancelled || !data) return;
      setBaseNodes(data.nodes ?? []);
      setBaseEdges(data.edges ?? []);
      if (data.nodes && data.nodes.length > 0) setSelectedNodeId(data.nodes[0].id);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const layout = useMemo(
    () => computeHierarchicalLayout(baseNodes, baseEdges, "root"),
    [baseNodes, baseEdges]
  );

  const labelById = useMemo(
    () => Object.fromEntries(baseNodes.map((n) => [n.id, n.data.label])),
    [baseNodes]
  );

  const neighborIds = useMemo(() => {
    const s = new Set<string>([selectedNodeId]);
    for (const e of baseEdges) {
      if (e.source === selectedNodeId) s.add(e.target);
      if (e.target === selectedNodeId) s.add(e.source);
      if (e.id === hoveredEdgeId) {
        s.add(e.source);
        s.add(e.target);
      }
    }
    return s;
  }, [baseEdges, selectedNodeId, hoveredEdgeId]);

  const incomingIds = useMemo(() => {
    return [...new Set(baseEdges.filter((e) => e.target === selectedNodeId).map((e) => e.source))];
  }, [baseEdges, selectedNodeId]);

  const nodes = useMemo(() => {
    const moduleNodes: Node[] = baseNodes.map((node) => {
      const pos = layout.positions[node.id] ?? node.position;
      const riskDimmed = riskFilter !== "all" && node.data.risk !== riskFilter;
      const focusDimmed = selectedNodeId && !neighborIds.has(node.id);
      return {
        ...node,
        position: pos,
        selected: node.id === selectedNodeId,
        zIndex: node.id === selectedNodeId ? 15 : neighborIds.has(node.id) ? 10 : 5,
        style: { opacity: riskDimmed ? 0.25 : focusDimmed ? 0.5 : 1 },
      };
    });
    return [...layout.bands, ...moduleNodes];
  }, [baseNodes, layout.positions, layout.bands, riskFilter, selectedNodeId, neighborIds]);

  const edges = useMemo(() => {
    return baseEdges.map((e) => {
      const isIncoming = e.target === selectedNodeId;
      const isOutgoing = e.source === selectedNodeId;
      const isHovered = e.id === hoveredEdgeId;
      const isFocus = isIncoming || isOutgoing || isHovered;
      const stroke = isIncoming ? "#CDA45E" : isOutgoing || isHovered ? "#192E1B" : "#192E1B";
      const route = layout.edgeRouting[e.id];
      const relation: DistinctEdgeData["relation"] = isIncoming
        ? "incoming"
        : isOutgoing
        ? "outgoing"
        : isHovered
        ? "hovered"
        : "neutral";

      return {
        ...e,
        type: "distinct",
        animated: isIncoming,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: isFocus ? 18 : 13,
          height: isFocus ? 18 : 13,
        },
        style: {
          stroke,
          strokeOpacity: isFocus ? 1 : 0.14,
          strokeWidth: isFocus ? 2.5 : 1.15,
        },
        zIndex: isHovered ? 28 : isFocus ? 22 : 1,
        data: {
          laneY: route?.laneY,
          bypassX: route?.bypassX ?? null,
          entryY: route?.entryY,
          exitXOffset: route?.exitXOffset ?? 0,
          targetXOffset: route?.targetXOffset ?? 0,
          relation,
          sourceLabel: labelById[e.source] ?? e.source,
          targetLabel: labelById[e.target] ?? e.target,
          isCurved: true,
          showLabel: isHovered || (isFocus && (incomingIds.length + (baseEdges.filter((x) => x.source === selectedNodeId).length) <= 6)),
          onHover: setHoveredEdgeId,
        },
      };
    });
  }, [baseEdges, selectedNodeId, hoveredEdgeId, layout.edgeRouting, labelById, incomingIds.length]);

  const selectedNode = baseNodes.find((n) => n.id === selectedNodeId) ?? baseNodes[0];

  if (isLive && baseNodes.length === 0) {
    return (
      <div className="space-y-6">
        <DemoBanner compact />
        <EmptyState
          title="Building architecture graph..."
          description={`Loading real module nodes and imports from ${selectedRepo.fullName}.`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <DemoBanner compact />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Repository
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Architecture Map
          </h1>
          <p className="text-[13.5px] text-forest/75 mt-1">
            Click any module or hover any arrow to isolate its exact imports and callers.
          </p>
          <p className="font-mono text-[11px] text-forest/60 mt-1">
            {baseNodes.length} modules · {baseEdges.length} imports · {layout.layerCount} layers
            {layout.isolatedCount > 0 ? ` · ${layout.isolatedCount} standalone` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as "all" | SeverityLevel)}
            aria-label="Filter nodes by risk"
            className="h-9 px-3 rounded-[3px] bg-blush-light border border-forest/25 text-[12px] font-mono text-forest focus:outline-none"
          >
            <option value="all">All risk levels</option>
            <option value="critical">Critical only</option>
            <option value="high">High only</option>
            <option value="medium">Medium only</option>
            <option value="low">Low only</option>
          </select>
          <Button variant="outline-dark" size="sm" onClick={() => setExpanded((v) => !v)}>
            {expanded ? <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
            {expanded ? "Show inspector" : "Full width"}
          </Button>
          <Button
            variant="outline-dark"
            size="sm"
            onClick={() => {
              setRiskFilter("all");
              setExpanded(false);
              setHoveredEdgeId(null);
              setSelectedNodeId(baseNodes[0]?.id ?? "");
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            Reset
          </Button>
        </div>
      </div>

      {/* Compact legend strip */}
      <div className="flex flex-wrap items-center gap-4 px-3.5 py-2 rounded-[3px] bg-forest text-blush font-mono text-[10.5px]">
        <span className="inline-flex items-center gap-2">
          <span className="w-5 h-[2.5px] bg-gold inline-block" />
          <span className="text-gold">Imported by (incoming)</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-5 h-[2.5px] bg-blush inline-block" />
          <span>Imports (outgoing)</span>
        </span>
        <span className="text-rose/80 ml-auto hidden sm:inline">
          Hover any arrow for its exact source → target label
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* React Flow Canvas */}
        <div
          className={cn(
            "h-[660px] rounded-[4px] border border-forest/25 botanical-paper-blush overflow-hidden traceroot-flow transition-all",
            expanded ? "lg:col-span-12" : "lg:col-span-9"
          )}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={(_, node) => {
              if (node.type === "botanical") setSelectedNodeId(node.id);
            }}
            fitView
            fitViewOptions={{ padding: 0.14 }}
            minZoom={0.25}
            maxZoom={1.75}
            proOptions={{ hideAttribution: true }}
          >
            <AutoFitOnChange trigger={`${selectedRepo.id}-${expanded}-${baseNodes.length}`} />
            <Background color="#192E1B" gap={24} size={0.8} style={{ opacity: 0.12 }} />
            <Controls showInteractive={false} />
            <MiniMap
              className="!w-[124px] !h-[78px]"
              nodeColor={(n) =>
                n.type === "tierBand"
                  ? "transparent"
                  : n.id === selectedNodeId
                  ? "#CDA45E"
                  : "#192E1B"
              }
              maskColor="rgba(235, 201, 208, 0.55)"
            />
          </ReactFlow>
        </div>

        {/* Selected Node Inspector */}
        {!expanded && selectedNode && (
          <Panel surface="forest" padding="lg" className="lg:col-span-3 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-gold">
                  <Network className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {selectedNode.data.kind}
                </div>
                <h2 className="font-serif text-[22px] text-blush mt-1 break-all">
                  {selectedNode.data.label}
                </h2>
                <p className="font-mono text-[11px] text-rose mt-0.5 break-all">
                  {selectedNode.data.path}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <SeverityIndicator severity={selectedNode.data.risk} surface="forest" />
              <Badge tone="outline-light">{selectedNode.data.issuesCount} issues</Badge>
            </div>

            <p className="text-[13px] text-rose/90 leading-relaxed">
              {selectedNode.data.summary}
            </p>

            <RootProgressBar
              surface="forest"
              value={selectedNode.data.health}
              label="Component health"
            />

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-forest-line font-mono text-[11.5px]">
              <div>
                <div className="text-rose/60 text-[10px] uppercase">Lines</div>
                <div className="text-blush mt-0.5">{selectedNode.data.lines}</div>
              </div>
              <div>
                <div className="text-rose/60 text-[10px] uppercase">Functions</div>
                <div className="text-blush mt-0.5">{selectedNode.data.functionsCount}</div>
              </div>
            </div>

            <div className="pt-3 border-t border-forest-line space-y-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-gold mb-2">
                  Imported by ({incomingIds.length})
                </p>
                {incomingIds.length === 0 ? (
                  <p className="text-[12px] text-rose/65">Top-level entry or standalone module.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {incomingIds.map((srcId) => {
                      const src = baseNodes.find((n) => n.id === srcId);
                      return (
                        <button
                          key={srcId}
                          type="button"
                          onClick={() => setSelectedNodeId(srcId)}
                          className="px-2 py-1 rounded-[2px] border border-gold/55 text-[11px] font-mono text-gold hover:bg-gold/15 cursor-pointer"
                        >
                          {src?.data.label ?? srcId}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-rose/75 mb-2">
                  Imports ({selectedNode.data.dependencies.length})
                </p>
                {selectedNode.data.dependencies.length === 0 ? (
                  <p className="text-[12px] text-rose/65">Leaf node — no internal downstream imports.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.data.dependencies.map((depId) => {
                      const target = baseNodes.find((n) => n.id === depId);
                      return (
                        <button
                          key={depId}
                          type="button"
                          onClick={() => setSelectedNodeId(depId)}
                          className="px-2 py-1 rounded-[2px] border border-rose/40 text-[11px] font-mono text-blush hover:border-gold hover:text-gold cursor-pointer"
                        >
                          {target?.data.label ?? depId}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-auto pt-3 flex flex-col gap-2">
              <Link href="/app/explorer">
                <Button variant="gold" size="sm" className="w-full">
                  Open in Codebase Explorer
                </Button>
              </Link>
              <Link href="/app/investigations">
                <Button variant="outline-light" size="sm" className="w-full">
                  View linked investigations
                </Button>
              </Link>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
