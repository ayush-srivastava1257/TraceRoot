"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ArrowUpRight, Copy, Check, GitBranch, Clock, FileCode2 } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type {
  AgentActivityRecord,
  EvidenceStep,
  Investigation,
  Repository,
} from "@/types/traceroot";
import { AgentEmblem } from "@/components/brand/motifs";
import { useApp } from "@/components/providers/app-provider";
import { Badge, Panel, RootProgressBar, SeverityIndicator, StatusIndicator } from "@/components/ui/primitives";

/* -------------------------------------------------------------------------- */
/*                                 MetricCard                                 */
/* -------------------------------------------------------------------------- */

export function MetricCard({
  label,
  value,
  sublabel,
  trend,
  surface = "blush-paper",
  href,
  icon,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: string;
  surface?: "blush-paper" | "forest";
  href?: string;
  icon?: React.ReactNode;
}) {
  const isForest = surface === "forest";
  const body = (
    <Panel
      surface={surface}
      interactive={Boolean(href)}
      padding="md"
      className="h-full flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "font-mono text-[10.5px] uppercase tracking-[0.08em]",
            isForest ? "text-rose" : "text-forest/65"
          )}
        >
          {label}
        </span>
        {icon && <span className={isForest ? "text-gold" : "text-forest/60"}>{icon}</span>}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "font-serif text-[32px] leading-none tracking-[-0.02em]",
            isForest ? "text-gold" : "text-forest"
          )}
        >
          {value}
        </span>
        {trend && (
          <span
            className={cn(
              "font-mono text-[11px] px-1.5 py-0.5 border rounded-[2px]",
              isForest
                ? "border-gold/40 text-gold"
                : "border-forest/25 text-forest/80 bg-blush-soft"
            )}
          >
            {trend}
          </span>
        )}
      </div>
      {sublabel && (
        <div
          className={cn(
            "text-[12px] leading-snug pt-2 border-t",
            isForest ? "text-rose/85 border-forest-line" : "text-forest/70 border-blush-line"
          )}
        >
          {sublabel}
        </div>
      )}
    </Panel>
  );

  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

/* -------------------------------------------------------------------------- */
/*                                 LogWindow                                  */
/* -------------------------------------------------------------------------- */

export interface LogEntry {
  status: "OK" | "RUNNING" | "WAITING" | "WARN" | "ERR" | "NOTE";
  text: string;
  timestamp?: string;
}

export function LogWindow({
  title,
  entries,
  className,
  footer,
}: {
  title: string;
  entries: LogEntry[];
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[4px] bg-forest-deep border border-forest-line overflow-hidden text-blush",
        className
      )}
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-forest-line bg-forest">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-rose">
          {title}
        </span>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2 h-2 rounded-full bg-rose/40" />
          <span className="w-2 h-2 rounded-full bg-gold/65" />
          <span className="w-2 h-2 rounded-full bg-blush/50" />
        </div>
      </div>
      <div className="p-4 font-mono text-[12px] leading-[1.85] space-y-1 max-h-[360px] overflow-y-auto forest-scroll">
        {entries.map((entry, idx) => {
          const tagColor =
            entry.status === "RUNNING"
              ? "text-gold"
              : entry.status === "OK"
              ? "text-blush"
              : entry.status === "WARN" || entry.status === "ERR"
              ? "text-gold"
              : "text-rose/70";
          return (
            <div key={idx} className="flex items-start gap-2.5">
              {entry.timestamp && (
                <span className="text-rose/50 shrink-0">{entry.timestamp}</span>
              )}
              <span className={cn("shrink-0 w-[78px]", tagColor)}>
                [{entry.status}]
              </span>
              <span className={entry.status === "WAITING" ? "text-rose/65" : "text-blush"}>
                {entry.text}
              </span>
            </div>
          );
        })}
      </div>
      {footer && (
        <div className="px-4 py-2.5 border-t border-forest-line bg-forest/60">
          {footer}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 CodeBlock                                  */
/* -------------------------------------------------------------------------- */

export function CodeBlock({
  code,
  filename,
  language = "python",
  highlightLines = [],
  className,
}: {
  code: string;
  filename?: string;
  language?: string;
  highlightLines?: number[];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div
      className={cn(
        "rounded-[4px] bg-forest-deep border border-forest-line overflow-hidden",
        className
      )}
    >
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-forest-line bg-forest">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-3.5 h-3.5 text-gold shrink-0" strokeWidth={1.5} />
          <span className="font-mono text-[11px] text-blush truncate">
            {filename || language}
          </span>
        </div>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1 font-mono text-[10.5px] text-rose hover:text-gold transition-colors cursor-pointer"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3 h-3 text-gold" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="overflow-x-auto forest-scroll py-3">
        <pre className="font-mono text-[12px] leading-[1.65] text-blush">
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const isHi = highlightLines.includes(lineNum);
            return (
              <div
                key={i}
                className={cn(
                  "flex px-3.5",
                  isHi && "bg-gold/14 border-l-2 border-gold"
                )}
              >
                <span className="w-9 shrink-0 select-none text-rose/40 text-right pr-3">
                  {lineNum}
                </span>
                <code className="whitespace-pre">{line || " "}</code>
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 AgentCard                                  */
/* -------------------------------------------------------------------------- */

export function AgentCard({
  agent,
  surface = "blush-paper",
  selected = false,
  onClick,
}: {
  agent: AgentActivityRecord;
  surface?: "blush-paper" | "forest";
  selected?: boolean;
  onClick?: () => void;
}) {
  const isForest = surface === "forest";
  return (
    <Panel
      surface={surface}
      interactive={Boolean(onClick)}
      onClick={onClick}
      padding="md"
      className={cn(
        "space-y-3",
        selected && (isForest ? "border-gold" : "border-forest ring-1 ring-gold")
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AgentEmblem emblem={agent.emblem} tone={isForest ? "blush" : "forest"} />
          <div className="min-w-0">
            <p className={cn("font-medium text-[13.5px] truncate", isForest ? "text-blush" : "text-forest")}>
              {agent.name}
            </p>
            <p className={cn("font-mono text-[10.5px]", isForest ? "text-rose/80" : "text-forest/65")}>
              {agent.durationSec}s · {agent.findingsCount} findings
            </p>
          </div>
        </div>
        <StatusIndicator status={agent.status} surface={isForest ? "forest" : "blush"} />
      </div>
      <p className={cn("text-[12.5px] leading-relaxed", isForest ? "text-rose" : "text-forest/80")}>
        {agent.currentTask}
      </p>
      <RootProgressBar value={agent.progress} surface={isForest ? "forest" : "blush"} />
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/*                               RepositoryCard                               */
/* -------------------------------------------------------------------------- */

export function RepositoryCard({
  repo,
  selected = false,
  onSelect,
}: {
  repo: Repository;
  selected?: boolean;
  onSelect?: () => void;
}) {
  return (
    <Panel
      surface="blush-paper"
      interactive={Boolean(onSelect)}
      onClick={onSelect}
      padding="md"
      className={cn(
        "flex flex-col gap-4 h-full",
        selected && "border-forest ring-1 ring-gold"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-serif text-[18px] text-forest truncate">{repo.fullName}</span>
          </div>
          <p className="text-[12.5px] text-forest/75 mt-1 line-clamp-2">{repo.description}</p>
        </div>
        <Badge tone={selected ? "gold-solid" : "outline-dark"}>
          {repo.mode === "demo" ? "DEMO" : "LIVE"}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-forest/70">
        <span className="inline-flex items-center gap-1">
          <GitBranch className="w-3.5 h-3.5" strokeWidth={1.5} />
          {repo.defaultBranch}
        </span>
        <span>{repo.language}</span>
        <span className="capitalize">{repo.visibility}</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
          {formatShortDate(repo.lastUpdated)}
        </span>
      </div>

      <div className="pt-3 border-t border-blush-line mt-auto space-y-2.5">
        <RootProgressBar value={repo.healthScore} label="Repository health" />
        <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
          <div>
            <div className="text-forest/55 uppercase text-[10px]">Issues</div>
            <div className="text-forest font-medium">{repo.openIssues}</div>
          </div>
          <div>
            <div className="text-forest/55 uppercase text-[10px]">Security</div>
            <div className="text-forest font-medium">{repo.securityFindings}</div>
          </div>
          <div>
            <div className="text-forest/55 uppercase text-[10px]">Coverage</div>
            <div className="text-forest font-medium">{repo.testCoverage}%</div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/*                             InvestigationCard                              */
/* -------------------------------------------------------------------------- */

export function InvestigationCard({
  investigation,
  href,
}: {
  investigation: Investigation;
  href?: string;
}) {
  const card = (
    <Panel surface="blush-paper" interactive padding="md" className="space-y-3 h-full flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityIndicator severity={investigation.severity} />
          <StatusIndicator status={investigation.status} />
        </div>
        <ArrowUpRight className="w-4 h-4 text-forest/50 shrink-0" strokeWidth={1.5} />
      </div>
      <div>
        <h3 className="font-serif text-[16.5px] leading-snug text-forest">
          {investigation.title}
        </h3>
        <p className="font-mono text-[11px] text-forest/65 mt-1 truncate">
          {investigation.file}:{investigation.line}
        </p>
      </div>
      <div className="mt-auto pt-3 border-t border-blush-line flex items-center justify-between font-mono text-[11px] text-forest/70">
        <span>Confidence {investigation.confidence}%</span>
        <span>{formatShortDate(investigation.updatedAt)}</span>
      </div>
    </Panel>
  );
  return href ? <Link href={href} className="block h-full">{card}</Link> : card;
}

/* -------------------------------------------------------------------------- */
/*                               EvidencePanel                                */
/* -------------------------------------------------------------------------- */

export function EvidencePanel({
  step,
  defaultOpen = false,
  index,
}: {
  step: EvidenceStep;
  defaultOpen?: boolean;
  index: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-blush-line rounded-[4px] bg-blush-paper overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-blush-soft/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-[11px] px-1.5 py-0.5 bg-forest text-blush rounded-[2px] shrink-0">
            0{index + 1}
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-medium text-forest truncate">{step.label}</p>
            <p className="font-mono text-[11px] text-forest/65 truncate">
              {step.file}:{step.line} · {step.tool}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline font-mono text-[11px] text-forest/70">
            {step.confidence}% conf.
          </span>
          {open ? (
            <ChevronDown className="w-4 h-4 text-forest/70" strokeWidth={1.5} />
          ) : (
            <ChevronRight className="w-4 h-4 text-forest/70" strokeWidth={1.5} />
          )}
        </div>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-2 border-t border-blush-line space-y-3">
          <p className="text-[13px] text-forest/85 leading-relaxed">{step.summary}</p>
          <CodeBlock code={step.snippet} filename={`${step.file}:${step.line}`} />
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 DemoBanner                                 */
/* -------------------------------------------------------------------------- */

export function DemoBanner({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  // Read live status safely inside client component
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";

  if (isLive) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-[3px] border border-forest/25 bg-blush-soft text-forest text-[12px]",
        className
      )}
    >
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-gold border border-forest shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-medium">Demo Workspace</strong>
          {!compact &&
            " — Showing illustrative data for traceroot-demo/backend-service until you scan a live GitHub repository."}
        </span>
      </div>
      <Link
        href="/onboarding"
        className="font-mono text-[11px] underline underline-offset-4 text-forest hover:opacity-75"
      >
        Connect repository
      </Link>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 EmptyState                                 */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-forest/25 rounded-[4px] bg-blush-paper">
      <svg viewBox="0 0 48 48" fill="none" className="w-10 h-10 mb-3" aria-hidden="true">
        <line x1="8" y1="16" x2="40" y2="16" stroke="#CDA45E" strokeWidth="1.2" />
        <path d="M24 16V26M24 22L16 32M24 24L32 34M24 26V38" stroke="#192E1B" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="24" cy="11" r="2" fill="#CDA45E" />
      </svg>
      <p className="font-serif text-[18px] text-forest">{title}</p>
      <p className="text-[13px] text-forest/70 max-w-md mt-1.5">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
