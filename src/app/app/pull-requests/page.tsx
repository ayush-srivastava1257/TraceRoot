"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GitBranch, GitPullRequest, ArrowRight, Loader2, Sparkles } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { PullRequestItem } from "@/types/traceroot";
import { DEMO_PULL_REQUESTS } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import {
  Badge,
  Button,
  Panel,
  SeverityIndicator,
  StatusIndicator,
} from "@/components/ui/primitives";
import { DemoBanner, EmptyState } from "@/components/ui/data-components";

export default function PullRequestsPage() {
  const { selectedRepo, backendHealth, pushToast } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const llmReady = Boolean(backendHealth?.llm_configured);
  const [prs, setPrs] = useState<PullRequestItem[]>(isLive ? [] : DEMO_PULL_REQUESTS);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(isLive);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const handleRunAiReview = async () => {
    if (!pr) return;
    setReviewingId(pr.id);
    const res = await traceRootApi.reviewPullRequest(selectedRepo.id, pr.number);
    setReviewingId(null);
    if (res.ok && res.data) {
      const review = res.data;
      setPrs((prev) =>
        prev.map((item) =>
          item.id === pr.id
            ? {
                ...item,
                riskLevel: review.riskLevel,
                aiSummary: review.aiSummary,
                potentialBugs: review.potentialBugs,
                missingTests: review.missingTests,
                suggestedImprovements: review.suggestedImprovements,
                filesChanged: review.filesChanged,
                additions: review.additions,
                deletions: review.deletions,
              }
            : item
        )
      );
      pushToast("PR review complete", `Reviewed PR #${pr.number} with ${review.model}.`);
    } else {
      pushToast("PR review failed", res.error ?? "Check backend Gemini configuration.");
    }
  };

  useEffect(() => {
    if (!isLive) {
      setPrs(DEMO_PULL_REQUESTS);
      setSelectedId(DEMO_PULL_REQUESTS[0].id);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    traceRootApi
      .getRepositoryPullRequests(selectedRepo.id)
      .then((rows: PullRequestItem[]) => {
        if (cancelled) return;
        const list = Array.isArray(rows) ? rows : [];
        setPrs(list);
        if (list[0]) setSelectedId(list[0].id);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const pr = prs.find((p) => p.id === selectedId) ?? prs[0];

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Engineering
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Pull Requests
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real pull requests fetched directly from GitHub for ${selectedRepo.fullName}.`
            : "Open pull requests enriched with AI review notes, potential bugs, and missing tests."}
        </p>
      </div>

      {loading ? (
        <EmptyState title="Fetching pull requests..." description="Querying GitHub REST API." />
      ) : prs.length === 0 ? (
        <EmptyState
          title="No pull requests found"
          description={`${selectedRepo.fullName} currently has zero open or recent pull requests on GitHub.`}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3">
            {prs.map((item) => {
              const active = item.id === pr?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "w-full text-left p-4 rounded-[4px] border transition-all cursor-pointer space-y-2.5",
                    active
                      ? "bg-forest text-blush border-forest ring-1 ring-gold"
                      : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("font-mono text-[11px]", active ? "text-gold" : "text-forest/65")}>
                      #{item.number} · {item.author}
                    </span>
                    <StatusIndicator status={item.status} surface={active ? "forest" : "blush"} />
                  </div>
                  <p className="font-serif text-[16.5px] leading-snug">{item.title}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityIndicator severity={item.riskLevel} surface={active ? "forest" : "blush"} />
                    <span className={cn("font-mono text-[10.5px]", active ? "text-rose" : "text-forest/65")}>
                      {item.branch} → {item.baseBranch}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {pr && (
            <Panel surface="blush-paper" padding="lg" className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-blush-line">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <Badge tone="forest">PR #{pr.number}</Badge>
                    <StatusIndicator status={pr.status} />
                    <SeverityIndicator severity={pr.riskLevel} />
                  </div>
                  <h2 className="font-serif text-[23px] text-forest leading-snug">{pr.title}</h2>
                  <p className="font-mono text-[11px] text-forest/65 mt-1 inline-flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5" />
                    {pr.branch} → {pr.baseBranch} · {formatShortDate(pr.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isLive && (
                    <Button
                      variant="forest"
                      size="sm"
                      onClick={handleRunAiReview}
                      disabled={reviewingId === pr.id || !llmReady}
                      title={llmReady ? "Review PR diff with Gemini" : "Configure Gemini key in backend/.env"}
                    >
                      {reviewingId === pr.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {reviewingId === pr.id ? "Reviewing..." : "Run AI Review"}
                    </Button>
                  )}
                  {pr.linkedFixId && (
                    <Link href="/app/fix-studio">
                      <Button variant="gold" size="sm">
                        Open Fix Studio
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-[4px] bg-forest text-blush space-y-1.5">
                <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-gold">
                  <GitPullRequest className="w-3.5 h-3.5" />
                  PR Review Summary
                </div>
                <p className="text-[13.5px] text-blush/90 leading-relaxed whitespace-pre-wrap">{pr.aiSummary}</p>
              </div>

              {(pr.potentialBugs.length > 0 || pr.missingTests.length > 0 || pr.suggestedImprovements.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-4">
                  {pr.potentialBugs.length > 0 && (
                    <div className="p-4 rounded-[3px] border border-forest/25 bg-blush-soft/60 space-y-2">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest font-medium">
                        Potential Bugs ({pr.potentialBugs.length})
                      </p>
                      <ul className="space-y-1.5 text-[12.5px] text-forest/85">
                        {pr.potentialBugs.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {pr.missingTests.length > 0 && (
                    <div className="p-4 rounded-[3px] border border-forest/25 bg-blush-soft/60 space-y-2">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest font-medium">
                        Missing Tests ({pr.missingTests.length})
                      </p>
                      <ul className="space-y-1.5 text-[12.5px] text-forest/85">
                        {pr.missingTests.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {pr.suggestedImprovements.length > 0 && (
                    <div className="sm:col-span-2 p-4 rounded-[3px] border border-forest/20 bg-blush-light space-y-2">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest font-medium">
                        Suggested Improvements
                      </p>
                      <ul className="space-y-1.5 text-[12.5px] text-forest/85">
                        {pr.suggestedImprovements.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
