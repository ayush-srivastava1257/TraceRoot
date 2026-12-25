"use client";

import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { DEMO_INVESTIGATIONS } from "@/data/demo-data";
import type { Investigation, SeverityLevel } from "@/types/traceroot";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Button } from "@/components/ui/primitives";
import {
  DemoBanner,
  EmptyState,
  InvestigationCard,
} from "@/components/ui/data-components";

export default function InvestigationsPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [items, setItems] = useState<Investigation[]>(isLive ? [] : DEMO_INVESTIGATIONS);
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<"all" | SeverityLevel>("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    if (!isLive) {
      setItems(DEMO_INVESTIGATIONS);
      return;
    }
    let cancelled = false;
    traceRootApi.listInvestigations(selectedRepo.id).then((res) => {
      if (!cancelled && res.ok && res.data) setItems(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const filtered = items.filter((inv) => {
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      inv.title.toLowerCase().includes(q) ||
      inv.file.toLowerCase().includes(q) ||
      inv.rootCause.toLowerCase().includes(q);
    const matchSev = severity === "all" || inv.severity === severity;
    const matchStatus = status === "all" || inv.status === status;
    return matchQ && matchSev && matchStatus;
  });

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Intelligence
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Investigations
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `${items.length} real investigation(s) traced in ${selectedRepo.fullName}.`
            : "Every finding traces from visible symptom down to its verified root cause with supporting evidence."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-forest/55 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search investigations or files..."
            className="w-full h-9 pl-9 pr-3 rounded-[3px] bg-blush-light border border-forest/20 text-[13px] text-forest focus:border-forest focus:outline-none"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as "all" | SeverityLevel)}
          aria-label="Filter by severity"
          className="h-9 px-3 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] font-mono text-forest focus:outline-none"
        >
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="h-9 px-3 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] font-mono text-forest focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="fix-proposed">Fix proposed</option>
          <option value="root-found">Root found</option>
          <option value="investigating">Investigating</option>
          <option value="verified">Verified</option>
          <option value="open">Open</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No investigations match your filters"
          description="Adjust severity, status, or search keywords to view active traces."
          action={
            <Button
              variant="outline-dark"
              size="sm"
              onClick={() => {
                setQuery("");
                setSeverity("all");
                setStatus("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((inv) => (
            <InvestigationCard
              key={inv.id}
              investigation={inv}
              href={`/app/investigations/${inv.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
