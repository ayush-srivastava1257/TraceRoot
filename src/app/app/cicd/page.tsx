"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, GitBranch } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { CiWorkflowRun } from "@/types/traceroot";
import { DEMO_CI_RUNS } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Button, Panel, StatusIndicator } from "@/components/ui/primitives";
import { DemoBanner, EmptyState, LogWindow } from "@/components/ui/data-components";

export default function CiCdIntelligencePage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [runs, setRuns] = useState<CiWorkflowRun[]>(isLive ? [] : DEMO_CI_RUNS);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(isLive);

  useEffect(() => {
    if (!isLive) {
      setRuns(DEMO_CI_RUNS);
      setSelectedId(DEMO_CI_RUNS[0].id);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    traceRootApi
      .getRepositoryCiCd(selectedRepo.id)
      .then((rows: CiWorkflowRun[]) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : [];
        setRuns(list);
        if (list[0]) setSelectedId(list[0].id);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const activeRun = runs.find((r) => r.id === selectedId) ?? runs[0];

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Intelligence
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          CI/CD Intelligence
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real GitHub Actions workflow runs fetched for ${selectedRepo.fullName}.`
            : "GitHub Actions workflow runs paired with root-cause diagnostics and logs."}
        </p>
      </div>

      {loading ? (
        <EmptyState title="Fetching workflow runs..." description="Querying GitHub Actions API." />
      ) : runs.length === 0 ? (
        <EmptyState
          title="No GitHub Actions runs found"
          description={`${selectedRepo.fullName} has no recorded workflow runs on GitHub yet.`}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3">
            {runs.map((run) => {
              const active = run.id === activeRun?.id;
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => setSelectedId(run.id)}
                  className={cn(
                    "w-full text-left p-4 rounded-[4px] border transition-all cursor-pointer space-y-2",
                    active
                      ? "bg-forest text-blush border-forest ring-1 ring-gold"
                      : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium truncate">{run.workflowName}</span>
                    <StatusIndicator status={run.status} surface={active ? "forest" : "blush"} />
                  </div>
                  <p className="text-[13px] leading-snug">{run.commitMessage}</p>
                  <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px]", active ? "text-rose" : "text-forest/65")}>
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="w-3 h-3" /> {run.branch}
                    </span>
                    <span>{run.commitSha}</span>
                    <span>{formatShortDate(run.triggeredAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeRun && (
            <Panel surface="blush-paper" padding="lg" className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-blush-line">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <StatusIndicator status={activeRun.status} />
                    <Badge tone="outline-dark">{activeRun.commitSha}</Badge>
                  </div>
                  <h2 className="font-serif text-[23px] text-forest">{activeRun.workflowName}</h2>
                  <p className="text-[13px] text-forest/75 mt-1">
                    {activeRun.commitMessage} — by <span className="font-mono">{activeRun.author}</span>
                  </p>
                </div>
                {activeRun.relatedInvestigationId && (
                  <Link href={`/app/investigations/${activeRun.relatedInvestigationId}`}>
                    <Button variant="gold" size="sm">
                      Open investigation
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                )}
              </div>

              {activeRun.failureSummary && (
                <p className="text-[13.5px] text-forest leading-relaxed">
                  {activeRun.failureSummary}
                </p>
              )}

              <LogWindow
                title={`actions-run · ${activeRun.workflowName} (${activeRun.commitSha})`}
                entries={(activeRun.logs ?? []).map((line) => ({
                  status: line.includes("FAILED") || line.includes("failure")
                    ? "ERR"
                    : line.includes("success") || line.includes("PASSED")
                    ? "OK"
                    : "NOTE",
                  text: line,
                }))}
              />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
