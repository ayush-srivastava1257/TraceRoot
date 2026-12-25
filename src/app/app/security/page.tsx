"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { SecurityFinding, SeverityLevel } from "@/types/traceroot";
import { DEMO_SECURITY_FINDINGS } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import {
  Badge,
  Button,
  Panel,
  SeverityIndicator,
  StatusIndicator,
} from "@/components/ui/primitives";
import { CodeBlock, DemoBanner, EmptyState, MetricCard } from "@/components/ui/data-components";

export default function SecurityCenterPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [findings, setFindings] = useState<SecurityFinding[]>(isLive ? [] : DEMO_SECURITY_FINDINGS);
  const [severity, setSeverity] = useState<"all" | SeverityLevel>("all");
  const [category, setCategory] = useState("all");
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    if (!isLive) {
      setFindings(DEMO_SECURITY_FINDINGS);
      setSelectedId(DEMO_SECURITY_FINDINGS[0].id);
      return;
    }
    let cancelled = false;
    traceRootApi.listSecurityFindings(selectedRepo.id).then((rows: SecurityFinding[]) => {
      if (cancelled) return;
      setFindings(Array.isArray(rows) ? rows : []);
      if (rows?.[0]) setSelectedId(rows[0].id);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const filtered = findings.filter((s) => {
    const matchSev = severity === "all" || s.severity === severity;
    const matchCat = category === "all" || s.category === category;
    return matchSev && matchCat;
  });

  const active = filtered.find((f) => f.id === selectedId) ?? filtered[0];

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Intelligence
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Security Center
          </h1>
          <p className="text-[13.5px] text-forest/75 mt-1">
            {isLive
              ? `Real security findings scanned from ${selectedRepo.fullName}.`
              : "Vulnerabilities, exposed secrets, dependency CVEs, auth boundaries, and configuration audits."}
          </p>
        </div>
        <Link href="/app/fix-studio">
          <Button variant="gold" size="sm">
            Review security patches
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          surface="forest"
          label="Critical / High"
          value={findings.filter((s) => s.severity === "critical" || s.severity === "high").length}
          sublabel="Reachable risk priority"
          icon={<ShieldAlert className="w-4 h-4" strokeWidth={1.5} />}
        />
        <MetricCard
          label="Exposed Secrets"
          value={findings.filter((s) => s.category === "secret").length}
          sublabel="Credential pattern checks"
        />
        <MetricCard
          label="Package CVEs"
          value={findings.filter((s) => s.category === "dependency").length}
          sublabel="Reported by OSV"
        />
        <MetricCard
          label="Auth & Config"
          value={findings.filter((s) => s.category === "auth" || s.category === "config").length}
          sublabel="Boundary audit items"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as "all" | SeverityLevel)}
          aria-label="Filter security findings by severity"
          className="h-9 px-3 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] font-mono text-forest focus:outline-none"
        >
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        {(["all", "auth", "secret", "vulnerability", "dependency", "config"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={cn(
              "h-8 px-3 rounded-full border font-mono text-[11px] uppercase tracking-[0.05em] cursor-pointer transition-colors",
              category === cat
                ? "bg-forest text-blush border-forest"
                : "bg-blush-light text-forest border-forest/20 hover:border-forest"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No security findings"
          description={
            isLive
              ? `Zero static security alerts matched inside ${selectedRepo.fullName} for this filter.`
              : "No findings match your current filters."
          }
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-2.5">
            {filtered.map((item) => {
              const isSel = item.id === active?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "w-full text-left p-4 rounded-[4px] border transition-all cursor-pointer space-y-2",
                    isSel
                      ? "bg-forest text-blush border-forest ring-1 ring-gold"
                      : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SeverityIndicator severity={item.severity} surface={isSel ? "forest" : "blush"} />
                      <span className={cn("font-mono text-[10.5px]", isSel ? "text-rose" : "text-forest/65")}>
                        {item.tool}
                      </span>
                    </div>
                    <StatusIndicator status={item.status} surface={isSel ? "forest" : "blush"} />
                  </div>
                  <p className="font-serif text-[16.5px] leading-snug">{item.title}</p>
                  <p className={cn("font-mono text-[11px]", isSel ? "text-rose/85" : "text-forest/65")}>
                    {item.file}:{item.line}
                    {item.cwe ? ` · ${item.cwe}` : ""}
                  </p>
                </button>
              );
            })}
          </div>

          {active && (
            <Panel surface="blush-paper" padding="lg" className="lg:col-span-6 space-y-5 sticky top-[80px]">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityIndicator severity={active.severity} />
                <Badge tone="outline-dark">{active.tool}</Badge>
                {active.cvss && <Badge tone="forest">CVSS {active.cvss}</Badge>}
                {active.cwe && <Badge tone="outline-dark">{active.cwe}</Badge>}
              </div>
              <div>
                <h2 className="font-serif text-[23px] text-forest leading-snug">{active.title}</h2>
                <p className="font-mono text-[11px] text-forest/65 mt-1">
                  {active.file}:{active.line} · Detected {formatShortDate(active.detectedAt)}
                </p>
              </div>
              <p className="text-[13.5px] text-forest/80 leading-relaxed">{active.description}</p>
              <CodeBlock code={active.evidence} filename={`Evidence · ${active.file}:${active.line}`} />
              <div className="pt-4 border-t border-blush-line">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/60 mb-1.5">
                  Remediation guidance
                </p>
                <p className="text-[13px] text-forest leading-relaxed">{active.remediation}</p>
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
