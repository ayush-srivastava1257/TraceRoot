"use client";

import React, { useEffect, useState } from "react";
import { Package } from "lucide-react";
import type { DependencyRecord } from "@/types/traceroot";
import { DEMO_DEPENDENCIES } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Panel, SeverityIndicator } from "@/components/ui/primitives";
import { DemoBanner, EmptyState, MetricCard } from "@/components/ui/data-components";

export default function DependenciesPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [packages, setPackages] = useState<DependencyRecord[]>(isLive ? [] : DEMO_DEPENDENCIES);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    if (!isLive) {
      setPackages(DEMO_DEPENDENCIES);
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryDependencies(selectedRepo.id).then((data) => {
      if (!cancelled && data) setPackages(data.packages ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const filtered = packages.filter((d) => {
    if (filter === "outdated") return d.isOutdated;
    if (filter === "vulnerable") return d.vulnerabilities.length > 0;
    if (filter === "abandoned") return d.isAbandoned;
    return true;
  });

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Intelligence
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Dependency Intelligence
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real manifests parsed from ${selectedRepo.fullName} and checked against OSV advisories.`
            : "Package versions, advisories, abandonment signals, and upgrade breaking-change risk."}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          surface="forest"
          label="Tracked Packages"
          value={packages.length}
          sublabel={isLive ? "Parsed from repo manifests" : "Direct dependencies (demo)"}
          icon={<Package className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Vulnerable"
          value={packages.filter((d) => d.vulnerabilities.length > 0).length}
          sublabel="Matched by OSV API"
        />
        <MetricCard
          label="Outdated"
          value={packages.filter((d) => d.isOutdated).length}
          sublabel="Newer versions detected"
        />
        <MetricCard
          label="Abandoned"
          value={packages.filter((d) => d.isAbandoned).length}
          sublabel="No release in >24 months"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "vulnerable", "outdated", "abandoned"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 h-8 rounded-full border font-mono text-[11px] uppercase tracking-[0.06em] cursor-pointer transition-colors ${
              filter === tab
                ? "bg-forest text-blush border-forest"
                : "bg-blush-light text-forest border-forest/20 hover:border-forest"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No dependencies found"
          description={isLive ? `No matching packages parsed from ${selectedRepo.fullName}.` : "Try switching filters."}
        />
      ) : (
        <Panel surface="blush-paper" padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blush-line bg-blush-soft font-mono text-[10.5px] uppercase tracking-[0.07em] text-forest/65">
                  <th className="px-5 py-3">Package</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush-line text-[13px]">
                {filtered.map((dep) => (
                  <tr key={dep.id} className="align-top hover:bg-blush-soft/40">
                    <td className="px-5 py-4">
                      <p className="font-mono font-medium text-forest">{dep.name}</p>
                      <p className="font-mono text-[10.5px] text-forest/60 mt-0.5">
                        {dep.ecosystem}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-mono text-[12px]">
                      <span>{dep.currentVersion}</span>
                      {dep.isOutdated && <span className="text-forest/60"> → {dep.latestVersion}</span>}
                    </td>
                    <td className="px-4 py-4 space-y-1.5">
                      {dep.vulnerabilities.length > 0 ? (
                        dep.vulnerabilities.slice(0, 2).map((v) => (
                          <div key={v.id} className="space-y-1">
                            <SeverityIndicator severity={v.severity} />
                            <p className="font-mono text-[10px] text-forest/70">{v.id}</p>
                          </div>
                        ))
                      ) : dep.isAbandoned ? (
                        <Badge tone="hatched-dark">ABANDONED</Badge>
                      ) : dep.isOutdated ? (
                        <Badge tone="outline-dark">OUTDATED</Badge>
                      ) : (
                        <Badge tone="blush">NO ADVISORIES</Badge>
                      )}
                    </td>
                    <td className="px-4 py-4 font-mono text-[11px] uppercase text-forest/80">
                      {dep.breakingRisk}
                    </td>
                    <td className="px-5 py-4 max-w-sm">
                      <p className="text-[12.5px] text-forest/85 leading-relaxed">
                        {dep.vulnerabilities[0]?.summary ?? dep.upgradeNote}
                      </p>
                      <p className="font-mono text-[10.5px] text-forest/55 mt-1">
                        Source: {dep.usedBy.join(", ")}
                      </p>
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
