"use client";

import React, { useEffect, useState } from "react";
import { Brain, Plus, Search } from "lucide-react";
import type { MemoryEntry } from "@/types/traceroot";
import { DEMO_MEMORY_ENTRIES } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { formatShortDate } from "@/lib/utils";
import { Badge, Button, Panel } from "@/components/ui/primitives";
import { DemoBanner, EmptyState } from "@/components/ui/data-components";

export default function EngineeringMemoryPage() {
  const { selectedRepo, pushToast } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [entries, setEntries] = useState<MemoryEntry[]>(isLive ? [] : DEMO_MEMORY_ENTRIES);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");

  const loadEntries = () => {
    if (!isLive) {
      setEntries(DEMO_MEMORY_ENTRIES);
      return;
    }
    traceRootApi.getRepositoryMemory(selectedRepo.id).then((rows: MemoryEntry[]) => {
      setEntries(Array.isArray(rows) ? rows : []);
    });
  };

  useEffect(() => {
    loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, selectedRepo.id]);

  const handleAddDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) return;
    const ok = await traceRootApi.addRepositoryMemory(selectedRepo.id, {
      kind: "decision",
      title: title.trim(),
      summary: summary.trim(),
      outcome: "Recorded via TraceRoot Workspace",
      tags: ["decision"],
    });
    if (ok) {
      setTitle("");
      setSummary("");
      setShowAdd(false);
      pushToast("Decision recorded", `Saved to memory for ${selectedRepo.fullName}.`);
      loadEntries();
    }
  };

  const filtered = entries.filter((entry) => {
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      entry.title.toLowerCase().includes(q) ||
      entry.summary.toLowerCase().includes(q) ||
      entry.tags.some((t) => t.toLowerCase().includes(q));
    const matchKind = kind === "all" || entry.kind === kind;
    return matchQ && matchKind;
  });

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Engineering
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Engineering Memory
          </h1>
          <p className="text-[13.5px] text-forest/75 mt-1">
            {isLive
              ? `Real recorded decisions and traced findings for ${selectedRepo.fullName}.`
              : "Persistent ledger of past investigations, accepted fixes, and architectural decisions."}
          </p>
        </div>
        {isLive && (
          <Button variant="gold" size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
            Record decision
          </Button>
        )}
      </div>

      {showAdd && isLive && (
        <Panel surface="blush-paper" padding="lg">
          <form onSubmit={handleAddDecision} className="space-y-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Decision title..."
              className="w-full h-10 px-3 rounded-[3px] bg-blush-light border border-forest/25 text-[13.5px] text-forest focus:outline-none"
            />
            <textarea
              required
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Why was this decision made?"
              className="w-full p-3 rounded-[3px] bg-blush-light border border-forest/25 text-[13.5px] text-forest focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline-dark" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" variant="gold" size="sm">Save decision</Button>
            </div>
          </form>
        </Panel>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-forest/55 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search decisions, tags, findings..."
            className="w-full h-9 pl-9 pr-3 rounded-[3px] bg-blush-light border border-forest/20 text-[13px] text-forest focus:border-forest focus:outline-none"
          />
        </div>
        {(["all", "decision", "accepted-fix", "rejected-recommendation", "investigation"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setKind(tab)}
            className={`px-3 h-8 rounded-full border font-mono text-[10.5px] uppercase tracking-[0.05em] cursor-pointer transition-colors ${
              kind === tab
                ? "bg-forest text-blush border-forest"
                : "bg-blush-light text-forest border-forest/20 hover:border-forest"
            }`}
          >
            {tab.replace(/-/g, " ")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching memories"
          description="Record an architectural decision or adjust your search filters."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((entry) => (
            <Panel key={entry.id} surface="blush-paper" padding="lg" className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={entry.kind === "accepted-fix" ? "forest" : entry.kind === "rejected-recommendation" ? "hatched-dark" : "outline-dark"}>
                  {entry.kind.replace(/-/g, " ")}
                </Badge>
                <span className="font-mono text-[11px] text-forest/60">
                  {formatShortDate(entry.recordedAt)}
                </span>
              </div>
              <h2 className="font-serif text-[20px] text-forest leading-snug">{entry.title}</h2>
              <p className="text-[13px] text-forest/80 leading-relaxed">{entry.summary}</p>
              {entry.outcome && (
                <div className="p-3 rounded-[3px] bg-blush-soft border border-blush-line text-[12px] text-forest">
                  <span className="font-medium">Outcome:</span> {entry.outcome}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 mt-auto pt-2">
                {entry.tags.map((tag) => (
                  <span key={tag} className="font-mono text-[10.5px] px-2 py-0.5 border border-forest/20 rounded-[2px] text-forest/75">
                    #{tag}
                  </span>
                ))}
              </div>
              <p className="font-mono text-[10.5px] text-forest/60 inline-flex items-center gap-1.5 pt-2 border-t border-blush-line">
                <Brain className="w-3.5 h-3.5" strokeWidth={1.5} />
                {entry.relevanceNote}
              </p>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
