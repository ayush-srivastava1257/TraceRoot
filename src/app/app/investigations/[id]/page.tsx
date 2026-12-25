"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Sparkles, Terminal, Wrench } from "lucide-react";
import { DEMO_INVESTIGATIONS } from "@/data/demo-data";
import type { Investigation } from "@/types/traceroot";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { formatRelativeDate } from "@/lib/utils";
import {
  Badge,
  Button,
  Panel,
  RootProgressBar,
  SeverityIndicator,
  StatusIndicator,
} from "@/components/ui/primitives";
import { DemoBanner, EmptyState, EvidencePanel } from "@/components/ui/data-components";

export default function InvestigationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { selectedRepo, backendHealth, refreshBackendStatus, pushToast } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const llmReady = Boolean(backendHealth?.llm_configured);
  const [inv, setInv] = useState<Investigation | null>(() =>
    DEMO_INVESTIGATIONS.find((item) => item.id === params.id) ?? null
  );
  const [loading, setLoading] = useState(isLive && !inv);
  const [enriching, setEnriching] = useState(false);
  const [generatingFix, setGeneratingFix] = useState(false);

  const handleEnrich = async () => {
    if (!inv) return;
    setEnriching(true);
    const res = await traceRootApi.enrichInvestigation(inv.id);
    setEnriching(false);
    if (res.ok && res.data) {
      setInv(res.data);
      pushToast("Gemini analysis saved", "Root cause, remediation, and evidence trail updated.");
    } else {
      pushToast("Gemini analysis failed", res.error ?? "Check backend Gemini configuration.");
    }
  };

  const handleGenerateFix = async () => {
    if (!inv) return;
    setGeneratingFix(true);
    const res = await traceRootApi.generateFixForInvestigation(inv.id);
    setGeneratingFix(false);
    if (res.ok && res.data) {
      setInv((prev) => (prev ? { ...prev, status: "fix-proposed" } : prev));
      await refreshBackendStatus(selectedRepo.id);
      pushToast(
        "Patch & unit tests generated",
        "Saved to Fix Studio awaiting your review. Tests are not executed without Docker."
      );
      router.push("/app/fix-studio");
    } else {
      pushToast("Fix generation failed", res.error ?? "Check backend Gemini configuration.");
    }
  };

  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    setLoading(true);
    traceRootApi
      .listInvestigations(selectedRepo.id)
      .then((res) => {
        if (cancelled) return;
        const match = (res.data ?? []).find((item) => item.id === params.id) ?? null;
        if (match) setInv(match);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id, params.id]);

  if (loading) {
    return (
      <div className="space-y-6">
        <DemoBanner compact />
        <EmptyState title="Loading investigation..." description="Fetching evidence trail from backend database." />
      </div>
    );
  }

  if (!inv) {
    return (
      <EmptyState
        title="Investigation not found"
        description="The requested trace ID does not exist in the active repository."
        action={
          <Link href="/app/investigations">
            <Button variant="gold" size="sm">Back to investigations</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <Link
        href="/app/investigations"
        className="inline-flex items-center gap-1.5 text-[13px] text-forest/75 hover:text-forest"
      >
        <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
        All investigations
      </Link>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="forest">{inv.id.toUpperCase()}</Badge>
            <SeverityIndicator severity={inv.severity} />
            <StatusIndicator status={inv.status} />
            <Badge tone="outline-dark">{inv.category}</Badge>
          </div>
          <h1 className="font-serif font-normal text-[30px] md:text-[34px] leading-tight text-forest">
            {inv.title}
          </h1>
          <p className="text-[14px] text-forest/80 leading-relaxed">{inv.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isLive && (
            <>
              <Button
                variant="outline-dark"
                size="md"
                onClick={handleEnrich}
                disabled={enriching || !llmReady}
                title={llmReady ? "Analyze code window with Gemini" : "Configure GEMINI key in backend/.env"}
              >
                {enriching ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Sparkles className="w-4 h-4" strokeWidth={1.6} />
                )}
                {enriching ? "Analyzing..." : "Enrich with Gemini"}
              </Button>
              <Button
                variant="forest"
                size="md"
                onClick={handleGenerateFix}
                disabled={generatingFix || !llmReady}
                title={llmReady ? "Generate patch diff & unit test code" : "Configure GEMINI key in backend/.env"}
              >
                {generatingFix ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.6} />
                ) : (
                  <Wrench className="w-4 h-4" strokeWidth={1.6} />
                )}
                {generatingFix ? "Generating..." : "Generate fix & tests"}
              </Button>
            </>
          )}
          <Link href="/app/fix-studio">
            <Button variant="gold" size="md">
              Open Fix Studio
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Panel surface="forest" padding="lg" className="lg:col-span-8 space-y-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-gold">
            Root cause identified
          </p>
          <p className="text-[14.5px] text-blush leading-[1.7]">{inv.rootCause}</p>
          <div className="pt-3 border-t border-forest-line">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-rose/70 mb-1.5">
              Suggested remediation
            </p>
            <p className="text-[13px] text-rose/90 leading-relaxed">{inv.suggestedRemediation}</p>
          </div>
          {inv.reproductionCommand && (
            <div className="pt-3 border-t border-forest-line flex flex-wrap items-center gap-2 font-mono text-[11px] text-blush/90">
              <Terminal className="w-3.5 h-3.5 text-gold shrink-0" strokeWidth={1.5} />
              <span>{inv.reproductionCommand}</span>
            </div>
          )}
        </Panel>

        <Panel surface="blush-paper" padding="lg" className="lg:col-span-4 space-y-4">
          <RootProgressBar value={inv.confidence} label="Attribution confidence" />
          <div className="space-y-2.5 pt-3 border-t border-blush-line text-[12.5px]">
            <div className="flex justify-between gap-2">
              <span className="text-forest/65">Affected file</span>
              <span className="font-mono text-[11px] text-forest text-right truncate max-w-[180px]">
                {inv.file}:{inv.line}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-forest/65">Assigned agent</span>
              <span className="text-forest font-medium">{inv.assignedAgent}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-forest/65">Reproduction</span>
              <span className="font-mono text-[11px] uppercase text-forest">{inv.reproductionStatus}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-forest/65">Updated</span>
              <span className="font-mono text-[11px] text-forest">{formatRelativeDate(inv.updatedAt)}</span>
            </div>
          </div>
        </Panel>
      </div>

      <section className="space-y-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Causal root trail
          </p>
          <h2 className="font-serif text-[24px] text-forest mt-1">
            From visible symptom down to the root
          </h2>
        </div>

        <div className="relative pl-8 sm:pl-10 space-y-4">
          <div
            className="absolute left-3 sm:left-4 top-4 bottom-4 w-[2px] bg-gradient-to-b from-forest/35 via-gold to-forest"
            aria-hidden="true"
          />
          {inv.evidenceTrail.map((step, i) => (
            <div key={step.id} className="relative">
              <span
                className="absolute -left-[25px] sm:-left-[29px] top-4 w-3 h-3 rounded-full bg-gold border-2 border-forest"
                aria-hidden="true"
              />
              <EvidencePanel
                step={step}
                index={i}
                defaultOpen={step.stage === "root-cause" || i === 0}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
