"use client";

import React, { useState } from "react";
import { CheckCircle2, Play, ShieldCheck, XCircle, GitPullRequest } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import {
  Badge,
  Button,
  Panel,
  RootProgressBar,
  StatusIndicator,
} from "@/components/ui/primitives";
import { CodeBlock, DemoBanner, EmptyState } from "@/components/ui/data-components";

export default function FixStudioPage() {
  const { fixes, updateFixStatus, pushToast, selectedRepo, backendHealth } = useApp();
  const [selectedId, setSelectedId] = useState(fixes[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<"diff" | "tests" | "explanation">("diff");
  const [verifying, setVerifying] = useState(false);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);

  const patch = fixes.find((f) => f.id === selectedId) ?? fixes[0];

  if (!patch) {
    return (
      <div className="space-y-6">
        <DemoBanner compact />
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Engineering
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Fix Studio
          </h1>
        </div>
        <EmptyState
          title="No fix proposals yet"
          description={`Zero automated patch proposals have been generated for ${selectedRepo.fullName} yet.`}
        />
      </div>
    );
  }

  const handleRunVerification = () => {
    if (selectedRepo.mode === "connected" && !backendHealth?.docker_sandbox_available) {
      pushToast(
        "Docker sandbox unavailable",
        "TraceRoot refuses to run untrusted repository code on the host. Start Docker to execute isolated verification."
      );
      return;
    }
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      updateFixStatus(patch.id, "verified");
      pushToast(
        "Demo verification completed",
        `Preview suite passed (${patch.testResults.passed}/${patch.testResults.passed}). Real Docker test execution runs when Docker is available.`
      );
    }, 1050);
  };

  const handleApprovePr = async () => {
    const res = await traceRootApi.authorizePullRequest(patch.id);
    if (res.ok && res.data) {
      updateFixStatus(patch.id, "pr-opened", res.data.prNumber);
      setApprovalModalOpen(false);
      pushToast(
        res.mode === "connected" ? `Pull Request #${res.data.prNumber} opened` : `Demo PR #${res.data.prNumber} recorded`,
        res.mode === "connected"
          ? `Draft PR opened on GitHub: ${res.data.prUrl}`
          : "In connected mode, this opens a GitHub pull request only after your confirmation."
      );
    } else {
      setApprovalModalOpen(false);
      pushToast("PR authorization failed", res.error ?? "Ensure you are signed in with GitHub.");
    }
  };

  const handleReject = () => {
    updateFixStatus(patch.id, "rejected");
    pushToast("Patch rejected", `${patch.id} marked rejected and logged to Engineering Memory preview.`);
  };

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Engineering
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Fix Studio
          </h1>
          <p className="text-[13.5px] text-forest/75 mt-1">
            Inspect side-by-side diffs, run sandboxed verification, and explicitly authorize pull requests.
          </p>
        </div>

        {/* Patch switcher */}
        <div className="flex flex-wrap gap-2">
          {fixes.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedId(f.id)}
              className={cn(
                "px-3 h-9 rounded-[3px] border font-mono text-[11.5px] cursor-pointer transition-colors",
                f.id === patch.id
                  ? "bg-forest text-gold border-forest"
                  : "bg-blush-light text-forest border-forest/20 hover:border-forest"
              )}
            >
              {f.id}
            </button>
          ))}
        </div>
      </div>

      {/* Header & Human-Gated Action Bar */}
      <Panel surface="forest" padding="lg" className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="outline-light">{patch.id.toUpperCase()}</Badge>
              <StatusIndicator status={patch.status} surface="forest" />
              <span className="font-mono text-[11px] text-rose">
                +{patch.linesAdded} / −{patch.linesRemoved} lines · {patch.file}
              </span>
            </div>
            <h2 className="font-serif text-[25px] text-blush leading-snug">{patch.title}</h2>
            <p className="text-[13.5px] text-rose/90 leading-relaxed">{patch.summary}</p>
          </div>
          <div className="min-w-[160px]">
            <RootProgressBar value={patch.confidence} surface="forest" label="Confidence" />
          </div>
        </div>

        <div className="pt-4 border-t border-forest-line flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline-light"
            size="sm"
            onClick={() => setActiveTab("diff")}
          >
            Review Patch
          </Button>
          <Button
            variant="outline-light"
            size="sm"
            disabled={verifying}
            onClick={handleRunVerification}
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.6} />
            {verifying ? "Verifying (demo)..." : "Run Verification"}
          </Button>
          <Button
            variant="gold"
            size="sm"
            disabled={patch.status === "pr-opened" || patch.status === "rejected"}
            onClick={() => setApprovalModalOpen(true)}
          >
            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            {patch.status === "pr-opened" ? `PR #${patch.prNumber} Authorized` : "Approve Fix"}
          </Button>
          <Button
            variant="ghost-light"
            size="sm"
            disabled={patch.status === "rejected"}
            onClick={handleReject}
          >
            <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
            Reject Fix
          </Button>

          <span className="ml-auto font-mono text-[10.5px] text-rose/70 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-gold" strokeWidth={1.5} />
            Human authorization required before PR creation
          </span>
        </div>
      </Panel>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-blush-line">
        {(
          [
            { id: "diff", label: "Side-by-side Diff" },
            { id: "tests", label: "Generated Tests & Results" },
            { id: "explanation", label: "Explanation & Regression Checks" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-4 py-2.5 text-[13px] border-b-2 transition-colors cursor-pointer -mb-px",
              activeTab === tab.id
                ? "border-forest text-forest font-medium"
                : "border-transparent text-forest/65 hover:text-forest"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "diff" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between font-mono text-[11px] text-forest/70">
              <span>ORIGINAL</span>
              <span>{patch.file}</span>
            </div>
            <CodeBlock code={patch.originalCode} filename={`before · ${patch.file}`} />
          </div>
          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between font-mono text-[11px] text-forest">
              <span className="font-medium">PROPOSED PATCH</span>
              <span>+{patch.linesAdded} / −{patch.linesRemoved}</span>
            </div>
            <CodeBlock code={patch.proposedCode} filename={`after · ${patch.file}`} />
          </div>
        </div>
      )}

      {activeTab === "tests" && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-2 min-w-0">
            <CodeBlock
              code={patch.generatedTests}
              filename="Generated regression test suite"
            />
          </div>
          <Panel surface="blush-paper" padding="lg" className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-[19px] text-forest">Execution status</h3>
              <StatusIndicator
                status={
                  patch.testResults.items.length === 0
                    ? "waiting"
                    : patch.testResults.failed === 0
                    ? "passed"
                    : "failed"
                }
              />
            </div>
            <p className="font-mono text-[11px] text-forest/65">
              {patch.testResults.suite}
              {patch.testResults.items.length > 0 ? ` · ${patch.testResults.durationMs}ms` : ""}
            </p>
            {patch.testResults.items.length === 0 ? (
              <div className="p-3.5 rounded-[3px] border border-forest/25 bg-blush-soft text-[12.5px] text-forest/80 leading-relaxed">
                Generated test code is ready for review on the left. Tests have <strong>not</strong> been executed — TraceRoot refuses to run untrusted repository code on the host machine and requires a Docker sandbox (or GitHub Actions CI) for real pass/fail results.
              </div>
            ) : (
              <div className="divide-y divide-blush-line">
                {patch.testResults.items.map((item) => (
                  <div key={item.name} className="py-2.5 flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-mono text-forest truncate">{item.name}</span>
                    <span className="font-mono text-[10.5px] text-forest/65 shrink-0">
                      {item.status.toUpperCase()} · {item.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {activeTab === "explanation" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel surface="blush-paper" padding="lg" className="space-y-4">
            <h3 className="font-serif text-[20px] text-forest">Why this change fixes the root cause</h3>
            <ol className="space-y-3">
              {patch.explanation.map((line, i) => (
                <li key={i} className="flex items-start gap-3 text-[13.5px] text-forest/85 leading-relaxed">
                  <span className="font-mono text-[11px] px-1.5 py-0.5 bg-forest text-blush rounded-[2px] shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel surface="blush-paper" padding="lg" className="space-y-4">
            <h3 className="font-serif text-[20px] text-forest">Regression checks</h3>
            <div className="space-y-3">
              {patch.regressionChecks.length === 0 ? (
                <p className="text-[12.5px] text-forest/70 leading-relaxed">
                  Regression checks run inside the isolated Docker sandbox or via GitHub Actions once you open a draft PR.
                </p>
              ) : (
                patch.regressionChecks.map((chk) => (
                  <div
                    key={chk.name}
                    className="p-3.5 rounded-[3px] border border-blush-line bg-blush-soft space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-forest">{chk.name}</span>
                      <StatusIndicator status={chk.status === "passed" ? "passed" : "waiting"} />
                    </div>
                    <p className="text-[12px] text-forest/75">{chk.detail}</p>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {/* Explicit Human Authorization Modal */}
      {approvalModalOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-forest-deep/70"
          onClick={() => setApprovalModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[4px] bg-blush-paper border border-forest/40 p-6 space-y-5 text-forest"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <GitPullRequest className="w-5 h-5 text-forest" strokeWidth={1.5} />
              <h3 className="font-serif text-[22px]">Authorize Pull Request?</h3>
            </div>
            <p className="text-[13.5px] text-forest/80 leading-relaxed">
              You are approving <span className="font-mono">{patch.id}</span> touching{" "}
              <span className="font-mono">{patch.file}</span> (+{patch.linesAdded} / −{patch.linesRemoved}).
            </p>
            <div className="p-3 rounded-[3px] bg-blush-soft border border-forest/20 text-[12px] text-forest/80">
              In Demo Mode, this records your approval locally without modifying any external GitHub repository.
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <Button variant="outline-dark" size="sm" onClick={() => setApprovalModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="gold" size="sm" onClick={handleApprovePr}>
                Confirm & authorize PR
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
