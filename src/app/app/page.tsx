"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock,
  Gauge,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Play,
  Radar,
  SearchCheck,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import type { ActivityEvent, AgentActivityRecord, Investigation } from "@/types/traceroot";
import {
  DEMO_ACTIVITY_EVENTS,
  DEMO_AGENT_ACTIVITIES,
  DEMO_INVESTIGATIONS,
} from "@/data/demo-data";
import { formatShortDate } from "@/lib/utils";
import { Badge, Button, Panel, RootProgressBar } from "@/components/ui/primitives";
import {
  AgentCard,
  DemoBanner,
  EmptyState,
  InvestigationCard,
  MetricCard,
} from "@/components/ui/data-components";

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { selectedRepo, selectedBranch, fixes, pushToast } = useApp();
  const isLive = selectedRepo.mode === "connected";

  const [investigations, setInvestigations] = useState<Investigation[]>(isLive ? [] : DEMO_INVESTIGATIONS);
  const [agents, setAgents] = useState<AgentActivityRecord[]>(isLive ? [] : DEMO_AGENT_ACTIVITIES);
  const [events, setEvents] = useState<ActivityEvent[]>(isLive ? [] : DEMO_ACTIVITY_EVENTS);
  const [loadingLive, setLoadingLive] = useState(isLive);

  useEffect(() => {
    if (!isLive) {
      setInvestigations(DEMO_INVESTIGATIONS);
      setAgents(DEMO_AGENT_ACTIVITIES);
      setEvents(DEMO_ACTIVITY_EVENTS);
      setLoadingLive(false);
      return;
    }
    let cancelled = false;
    setLoadingLive(true);
    Promise.all([
      traceRootApi.listInvestigations(selectedRepo.id),
      traceRootApi.getRepositoryAgents(selectedRepo.id),
      traceRootApi.getRepositoryCommits(selectedRepo.id),
    ]).then(([invRes, agRes, commitRes]) => {
      if (cancelled) return;
      setInvestigations(invRes.ok && invRes.data ? invRes.data : []);
      setAgents(Array.isArray(agRes) ? agRes : []);
      setEvents(Array.isArray(commitRes) ? commitRes : []);
      setLoadingLive(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const activeAgents = agents.filter((a) => a.status === "active");
  const verifiedFixes = fixes.filter(
    (f) => f.status === "verified" || f.status === "approved" || f.status === "pr-opened"
  ).length;

  const quickActions = [
    {
      label: "Run Full Repository Scan",
      icon: <Play className="w-3.5 h-3.5" strokeWidth={1.6} />,
      onClick: () => {
        if (isLive) {
          router.push("/onboarding");
        } else {
          pushToast(
            "Demo scan queued",
            `Illustrative scan simulated for ${selectedRepo.fullName}@${selectedBranch}.`
          );
        }
      },
    },
    {
      label: "Investigate a Bug",
      icon: <SearchCheck className="w-3.5 h-3.5" strokeWidth={1.6} />,
      onClick: () => router.push("/app/investigations"),
    },
    {
      label: "Run Security Audit",
      icon: <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.6} />,
      onClick: () => router.push("/app/security"),
    },
    {
      label: "Analyze Code Quality",
      icon: <Gauge className="w-3.5 h-3.5" strokeWidth={1.6} />,
      onClick: () => router.push("/app/quality"),
    },
    {
      label: "Generate Documentation",
      icon: <BookOpen className="w-3.5 h-3.5" strokeWidth={1.6} />,
      onClick: () => router.push("/app/documentation"),
    },
  ];

  const eventIcon = (type: string) => {
    switch (type) {
      case "pr":
        return <GitPullRequest className="w-3.5 h-3.5" strokeWidth={1.5} />;
      case "commit":
        return <GitCommitHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />;
      case "scan":
        return <Activity className="w-3.5 h-3.5" strokeWidth={1.5} />;
      case "issue":
        return <SearchCheck className="w-3.5 h-3.5" strokeWidth={1.5} />;
      default:
        return <Wrench className="w-3.5 h-3.5" strokeWidth={1.5} />;
    }
  };

  return (
    <div className="space-y-7">
      <DemoBanner />

      {/* Welcome area */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Overview
          </p>
          <h1 className="font-serif font-normal text-[32px] md:text-[36px] leading-tight text-forest mt-1">
            Good morning, developer.
          </h1>
          <p className="text-[14px] text-forest/75 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Your engineering intelligence workspace is ready.</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[12px] px-2 py-0.5 rounded-[2px] bg-blush-soft border border-forest/20 text-forest">
              <GitBranch className="w-3 h-3" strokeWidth={1.5} />
              {selectedRepo.fullName} @ {selectedBranch}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/app/fix-studio">
            <Button variant="gold" size="md">
              Review pending patches ({fixes.filter((f) => f.status === "awaiting-review").length})
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick actions row */}
      <div className="flex flex-wrap items-center gap-2">
        {quickActions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full border border-forest/25 bg-blush-light hover:bg-forest hover:text-blush hover:border-forest text-[12.5px] text-forest transition-colors cursor-pointer"
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        ))}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <MetricCard
          surface="forest"
          label="Repository Health Score"
          value={`${selectedRepo.healthScore}`}
          trend={isLive ? `${selectedRepo.filesCount} files` : "+2 vs last scan"}
          sublabel={
            isLive
              ? `${selectedRepo.linesOfCode.toLocaleString()} LOC scanned on ${selectedRepo.defaultBranch}`
              : "Combined signal across quality, security, and tests (demo)"
          }
          href="/app/repositories"
          icon={<Activity className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Open Issues"
          value={selectedRepo.openIssues}
          trend={
            isLive
              ? `${investigations.filter((i) => i.severity === "critical" || i.severity === "high").length} high/crit`
              : "1 critical"
          }
          sublabel="Linked directly to root cause evidence trails"
          href="/app/investigations"
          icon={<SearchCheck className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Security Findings"
          value={selectedRepo.securityFindings}
          trend={isLive ? (selectedRepo.securityFindings === 0 ? "clean" : "review") : "2 high/crit"}
          sublabel={
            isLive
              ? "Static checks, secrets & advisory findings from latest scan"
              : "Semgrep, Gitleaks & OSV-Scanner preview findings"
          }
          href="/app/security"
          icon={<ShieldAlert className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Technical Debt"
          value={`${selectedRepo.techDebtHours}h`}
          trend={isLive ? "AST scan" : "-1.4h / mo"}
          sublabel="Estimated effort across complexity & quality hotspots"
          href="/app/quality"
          icon={<Clock className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Active Investigations"
          value={loadingLive ? selectedRepo.openIssues : investigations.filter((i) => i.status !== "resolved").length}
          trend={isLive ? "real scan" : "demo mode"}
          sublabel={isLive ? "Stored in TraceRoot backend database" : "Autonomous traces running in illustrative demo mode"}
          href="/app/investigations"
          icon={<Radar className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Verified Fixes"
          value={verifiedFixes}
          trend="PR-gated"
          sublabel="Patches passed verification and await human approval"
          href="/app/fix-studio"
          icon={<Wrench className="w-4 h-4" strokeWidth={1.5} />}
        />
      </div>

      {/* Repository Health + Recent Activity */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Panel surface="forest" padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-rose">
                Repository health breakdown
              </p>
              <h2 className="font-serif text-[24px] text-blush mt-1">
                {selectedRepo.fullName}
              </h2>
            </div>
            <div className="text-right">
              <span className="font-serif text-[40px] leading-none text-gold">
                {selectedRepo.healthScore}
              </span>
              <span className="font-mono text-[12px] text-rose">/100</span>
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-forest-line">
            <RootProgressBar
              surface="forest"
              label="Code Quality"
              value={selectedRepo.healthBreakdown.codeQuality}
            />
            <RootProgressBar
              surface="forest"
              label="Security"
              value={selectedRepo.healthBreakdown.security}
            />
            <RootProgressBar
              surface="forest"
              label="Dependencies"
              value={selectedRepo.healthBreakdown.dependencies}
            />
            <RootProgressBar
              surface="forest"
              label="Maintainability"
              value={selectedRepo.healthBreakdown.maintainability}
            />
            <RootProgressBar
              surface="forest"
              label="Test Coverage"
              value={selectedRepo.healthBreakdown.testCoverage}
            />
          </div>

          <div className="pt-3 border-t border-forest-line flex items-center justify-between text-[12px] text-rose">
            <span>Last scan: {formatShortDate(selectedRepo.lastScanAt)}</span>
            <Link href="/app/architecture" className="text-gold hover:underline underline-offset-4">
              Open architecture map →
            </Link>
          </div>
        </Panel>

        <Panel surface="blush-paper" padding="lg" className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-serif text-[21px] text-forest">Recent repository activity</h2>
            <Link href="/app/history" className="font-mono text-[11px] text-forest/70 hover:text-forest underline underline-offset-4">
              View all
            </Link>
          </div>
          <div className="divide-y divide-blush-line flex-1">
            {events.length === 0 ? (
              <p className="text-[13px] text-forest/65 py-6">No recent commits returned from GitHub for this branch.</p>
            ) : (
              events.slice(0, 6).map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="flex items-start gap-3 py-3 group"
                >
                  <span className="mt-0.5 w-7 h-7 rounded-[3px] border border-forest/20 bg-blush-soft flex items-center justify-center text-forest shrink-0 group-hover:bg-forest group-hover:text-blush transition-colors">
                    {eventIcon(ev.type)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-forest group-hover:underline underline-offset-2 leading-snug">
                      {ev.title}
                    </p>
                    <p className="font-mono text-[11px] text-forest/60 mt-0.5 truncate">
                      {ev.meta}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-forest/55 shrink-0">
                    {formatShortDate(ev.timestamp)}
                  </span>
                </Link>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Recent Investigations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-[22px] text-forest">Recent investigations</h2>
            <p className="text-[12.5px] text-forest/70">
              Click any investigation to inspect the root trail and evidence chain.
            </p>
          </div>
          <Link href="/app/investigations" className="font-mono text-[11.5px] text-forest underline underline-offset-4">
            All investigations →
          </Link>
        </div>
        {investigations.length === 0 ? (
          <EmptyState
            title="No investigations found"
            description="Run a repository scan to surface real findings."
          />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
            {investigations.slice(0, 4).map((inv) => (
              <InvestigationCard
                key={inv.id}
                investigation={inv}
                href={`/app/investigations/${inv.id}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Active Agents */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2 className="font-serif text-[22px] text-forest">Agent activity</h2>
            <Badge tone="outline-dark">{activeAgents.length} ACTIVE</Badge>
          </div>
          <Link href="/app/agents" className="font-mono text-[11.5px] text-forest underline underline-offset-4">
            Open execution view →
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {agents.slice(0, 3).map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onClick={() => router.push("/app/agents")}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
