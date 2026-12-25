"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";
import type { QualityIssue } from "@/types/traceroot";
import { DEMO_QUALITY_ISSUES, QUALITY_TREND_DATA } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Panel, SeverityIndicator } from "@/components/ui/primitives";
import { DemoBanner, EmptyState, MetricCard } from "@/components/ui/data-components";

export default function CodeQualityPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [kindFilter, setKindFilter] = useState("all");
  const [issues, setIssues] = useState<QualityIssue[]>(isLive ? [] : DEMO_QUALITY_ISSUES);
  const [trends, setTrends] = useState(isLive ? [] : QUALITY_TREND_DATA);
  const [avgCC, setAvgCC] = useState<number>(isLive ? 0 : 13.7);
  const [debtHrs, setDebtHrs] = useState<number>(isLive ? selectedRepo.techDebtHours : 14.5);

  useEffect(() => {
    if (!isLive) {
      setIssues(DEMO_QUALITY_ISSUES);
      setTrends(QUALITY_TREND_DATA);
      setAvgCC(13.7);
      setDebtHrs(14.5);
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryQuality(selectedRepo.id).then((data) => {
      if (cancelled || !data) return;
      setIssues(data.issues ?? []);
      setTrends(data.trends ?? []);
      setAvgCC(Number(data.avgComplexity ?? 0));
      setDebtHrs(Number(data.techDebtHours ?? selectedRepo.techDebtHours));
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id, selectedRepo.techDebtHours]);

  const visible = issues.filter((q) => kindFilter === "all" || q.kind === kindFilter);

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Intelligence
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Code Quality
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real AST complexity, large files, and exception-handling smells from ${selectedRepo.fullName}.`
            : "Track maintainability, complexity hotspots, duplication, dead code, and technical debt over time."}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard surface="forest" label="Maintainability" value={selectedRepo.healthScore} sublabel={isLive ? "Live repository score" : "8-week rolling index"} />
        <MetricCard label="Avg Complexity" value={avgCC} sublabel="Cyclomatic complexity / fn" />
        <MetricCard label="Technical Debt" value={`${debtHrs}h`} sublabel="Estimated remediation" />
        <MetricCard label="Quality Hotspots" value={issues.length} sublabel="AST-detected observations" />
      </div>

      {trends.length > 0 && (
        <div className="grid lg:grid-cols-12 gap-5">
          <Panel surface="blush-paper" padding="lg" className="lg:col-span-7 space-y-4">
            <div>
              <h2 className="font-serif text-[20px] text-forest">Maintainability trend</h2>
              <p className="text-[12px] text-forest/65">{isLive ? "Based on real scan runs" : "Illustrative 7-week repository evolution"}</p>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(25,46,27,0.1)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: "#192E1B", fontSize: 11, fontFamily: "var(--font-jetbrains-mono)" }} axisLine={{ stroke: "rgba(25,46,27,0.2)" }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#192E1B", fontSize: 11, fontFamily: "var(--font-jetbrains-mono)" }} axisLine={{ stroke: "rgba(25,46,27,0.2)" }} />
                  <RechartsTooltip contentStyle={{ backgroundColor: "#192E1B", border: "1px solid #CDA45E", borderRadius: "4px", color: "#EBC9D0", fontSize: "12px" }} />
                  <Area type="monotone" dataKey="maintainability" name="Health" stroke="#192E1B" strokeWidth={2} fill="#192E1B" fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel surface="forest" padding="lg" className="lg:col-span-5 space-y-4">
            <div>
              <h2 className="font-serif text-[20px] text-blush">Technical debt hours</h2>
              <p className="text-[12px] text-rose/80">Estimated across flagged hotspots</p>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(214,180,186,0.12)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: "#D6B4BA", fontSize: 10.5, fontFamily: "var(--font-jetbrains-mono)" }} axisLine={{ stroke: "rgba(214,180,186,0.2)" }} />
                  <YAxis tick={{ fill: "#D6B4BA", fontSize: 10.5, fontFamily: "var(--font-jetbrains-mono)" }} axisLine={{ stroke: "rgba(214,180,186,0.2)" }} />
                  <RechartsTooltip contentStyle={{ backgroundColor: "#132415", border: "1px solid #CDA45E", borderRadius: "4px", color: "#EBC9D0", fontSize: "12px" }} />
                  <Bar dataKey="debt" name="Debt (hrs)" fill="#CDA45E" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      )}

      <Panel surface="blush-paper" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-[21px] text-forest">Quality observations ({visible.length})</h2>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            aria-label="Filter quality issues"
            className="h-8 px-3 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] font-mono text-forest focus:outline-none"
          >
            <option value="all">All categories</option>
            <option value="complexity">Complexity</option>
            <option value="code-smell">Code smells</option>
            <option value="duplication">Duplication</option>
            <option value="dead-code">Dead code</option>
          </select>
        </div>

        {visible.length === 0 ? (
          <EmptyState title="No quality observations" description="Zero hotspots matched this category." />
        ) : (
          <div className="divide-y divide-blush-line">
            {visible.map((q) => (
              <div key={q.id} className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityIndicator severity={q.severity} />
                    <Badge tone="outline-dark">{q.kind}</Badge>
                    <span className="font-mono text-[11px] text-forest/65">{q.metricLabel}</span>
                  </div>
                  <h3 className="font-serif text-[17px] text-forest">{q.title}</h3>
                  <p className="font-mono text-[11px] text-forest/65">
                    {q.file}:{q.line}
                  </p>
                  <p className="text-[13px] text-forest/80">{q.summary}</p>
                  <p className="text-[12.5px] text-forest/70">
                    <span className="font-medium text-forest">Suggestion:</span> {q.suggestion}
                  </p>
                </div>
                <div className="font-mono text-[12px] text-forest shrink-0 md:text-right">
                  {Math.round((q.debtMinutes / 60) * 10) / 10}h est.
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
