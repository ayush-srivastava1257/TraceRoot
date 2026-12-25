"use client";

import React, { useEffect, useState } from "react";
import type { HistoryRecord } from "@/types/traceroot";
import { DEMO_HISTORY } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { formatRelativeDate } from "@/lib/utils";
import { Badge, Panel } from "@/components/ui/primitives";
import { DemoBanner, EmptyState } from "@/components/ui/data-components";

export default function HistoryPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [items, setItems] = useState<HistoryRecord[]>(isLive ? [] : DEMO_HISTORY);
  const [category, setCategory] = useState("all");

  useEffect(() => {
    if (!isLive) {
      setItems(DEMO_HISTORY);
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryHistory(selectedRepo.id).then((rows: HistoryRecord[]) => {
      if (!cancelled) setItems(Array.isArray(rows) ? rows : []);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const rows = items.filter((h) => category === "all" || h.category === category);

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          System
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          History
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real scan, investigation, and patch history recorded for ${selectedRepo.fullName}.`
            : "Chronological record of repository scans, investigations, verified patches, and policy updates."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "scan", "investigation", "fix", "pr", "config"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setCategory(tab)}
            className={`px-3.5 h-8 rounded-full border font-mono text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors ${
              category === tab
                ? "bg-forest text-blush border-forest"
                : "bg-blush-light text-forest border-forest/20 hover:border-forest"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No history entries yet" description="Scan events and findings will appear here automatically." />
      ) : (
        <Panel surface="blush-paper" padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blush-line bg-blush-soft font-mono text-[10.5px] uppercase tracking-[0.07em] text-forest/65">
                  <th className="px-5 py-3">Event</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush-line text-[13px]">
                {rows.map((h) => (
                  <tr key={h.id} className="hover:bg-blush-soft/40">
                    <td className="px-5 py-4">
                      <p className="font-medium text-forest">{h.title}</p>
                      <p className="text-[12px] text-forest/70 mt-0.5">{h.result}</p>
                    </td>
                    <td className="px-4 py-4">
                      <Badge tone="outline-dark">{h.category}</Badge>
                    </td>
                    <td className="px-4 py-4 font-mono text-[12px] text-forest/80">{h.actor}</td>
                    <td className="px-4 py-4 font-mono text-[12px] text-forest/75">{h.commitSha ?? "—"}</td>
                    <td className="px-5 py-4 font-mono text-[11.5px] text-forest/65 whitespace-nowrap">
                      {formatRelativeDate(h.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
