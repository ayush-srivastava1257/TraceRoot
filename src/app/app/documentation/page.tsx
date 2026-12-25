"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Copy, Check, Loader2, Sparkles } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { DocEntry } from "@/types/traceroot";
import { DEMO_DOCS } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Button, Panel, RootProgressBar } from "@/components/ui/primitives";
import { DemoBanner, EmptyState } from "@/components/ui/data-components";

export default function DocumentationPage() {
  const { selectedRepo, backendHealth, pushToast } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const llmReady = Boolean(backendHealth?.llm_configured);
  const [docs, setDocs] = useState<DocEntry[]>(isLive ? [] : DEMO_DOCS);
  const [filter, setFilter] = useState<"all" | "existing" | "missing" | "generated">("all");
  const [selectedId, setSelectedId] = useState("");
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const handleGenerateDoc = async () => {
    if (!activeDoc) return;
    setGenerating(true);
    const res = await traceRootApi.generateDocForFile(selectedRepo.id, activeDoc.path);
    setGenerating(false);
    if (res.ok && res.data) {
      const draft = res.data;
      setDocs((prev) => [draft, ...prev.filter((d) => d.id !== draft.id)]);
      setSelectedId(draft.id);
      pushToast("Gemini draft ready", `Generated technical documentation for ${draft.path}.`);
    } else {
      pushToast("Doc generation failed", res.error ?? "Check backend Gemini configuration.");
    }
  };

  useEffect(() => {
    if (!isLive) {
      setDocs(DEMO_DOCS);
      setSelectedId(DEMO_DOCS[0].id);
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryDocs(selectedRepo.id).then((res) => {
      if (cancelled || !res) return;
      const list: DocEntry[] = res.docs ?? [];
      setDocs(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const visible = docs.filter((d) => filter === "all" || d.kind === filter);
  const activeDoc = visible.find((d) => d.id === selectedId) ?? visible[0];

  const handleCopy = () => {
    if (!activeDoc) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(activeDoc.markdown).catch(() => {});
    }
    setCopied(true);
    pushToast("Markdown copied", activeDoc.path);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Repository
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Documentation Intelligence
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real markdown guides and undocumented modules parsed from ${selectedRepo.fullName}.`
            : "Explore existing guides, uncover undocumented contracts, and review technical drafts."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "existing", "missing", "generated"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={cn(
              "px-3.5 h-8 rounded-full font-mono text-[11px] uppercase tracking-[0.06em] border transition-colors cursor-pointer",
              filter === tab
                ? "bg-forest text-blush border-forest"
                : "bg-blush-light text-forest border-forest/20 hover:border-forest"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No documentation items in this view"
          description={isLive ? `No matching docs found in ${selectedRepo.fullName}.` : "Try switching filters."}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3">
            {visible.map((doc) => {
              const active = doc.id === activeDoc?.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={cn(
                    "w-full text-left p-4 rounded-[4px] border transition-all cursor-pointer space-y-2.5",
                    active
                      ? "bg-forest text-blush border-forest ring-1 ring-gold"
                      : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-serif text-[17px] leading-snug">{doc.title}</span>
                    <Badge
                      tone={
                        doc.kind === "missing"
                          ? active
                            ? "gold-solid"
                            : "hatched-dark"
                          : active
                          ? "outline-light"
                          : "outline-dark"
                      }
                    >
                      {doc.kind}
                    </Badge>
                  </div>
                  <p className={cn("font-mono text-[11px] truncate", active ? "text-rose" : "text-forest/65")}>
                    {doc.path}
                  </p>
                  <RootProgressBar
                    value={doc.coverage}
                    surface={active ? "forest" : "blush"}
                    label="Coverage"
                  />
                </button>
              );
            })}
          </div>

          {activeDoc && (
            <Panel surface="blush-paper" padding="lg" className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-blush-line">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-forest/65">
                    <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {activeDoc.path} · Updated {formatShortDate(activeDoc.lastUpdated)}
                  </div>
                  <h2 className="font-serif text-[24px] text-forest mt-1">{activeDoc.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isLive && (
                    <Button
                      variant="gold"
                      size="sm"
                      onClick={handleGenerateDoc}
                      disabled={generating || !llmReady}
                      title={llmReady ? "Draft Markdown docs from real source file" : "Configure Gemini key in backend/.env"}
                    >
                      {generating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {generating ? "Generating..." : "Generate with Gemini"}
                    </Button>
                  )}
                  <Button variant="outline-dark" size="sm" onClick={handleCopy}>
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy Markdown"}
                  </Button>
                </div>
              </div>

              <p className="text-[13.5px] text-forest/80 leading-relaxed">{activeDoc.summary}</p>

              {activeDoc.missingSections && (
                <div className="p-4 rounded-[3px] border border-forest/30 pattern-hatch-forest space-y-2">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest font-medium">
                    Undocumented symbols detected
                  </p>
                  <ul className="space-y-1.5 text-[13px] text-forest">
                    {activeDoc.missingSections.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-[4px] bg-forest-deep text-blush border border-forest-line p-5 font-mono text-[12px] leading-[1.75] whitespace-pre-wrap overflow-x-auto max-h-[520px] overflow-y-auto forest-scroll">
                {activeDoc.markdown}
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
