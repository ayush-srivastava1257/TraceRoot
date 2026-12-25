"use client";

import React, { useEffect, useState } from "react";
import type { AgentActivityRecord } from "@/types/traceroot";
import { DEMO_AGENT_ACTIVITIES } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Panel, StatusIndicator } from "@/components/ui/primitives";
import { AgentCard, DemoBanner, EmptyState, LogWindow } from "@/components/ui/data-components";

export default function AgentActivityPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";
  const [agents, setAgents] = useState<AgentActivityRecord[]>(isLive ? [] : DEMO_AGENT_ACTIVITIES);
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    if (!isLive) {
      setAgents(DEMO_AGENT_ACTIVITIES);
      setSelectedId(DEMO_AGENT_ACTIVITIES[0].id);
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryAgents(selectedRepo.id).then((rows: AgentActivityRecord[]) => {
      if (cancelled) return;
      const list = Array.isArray(rows) ? rows : [];
      setAgents(list);
      if (list[0]) setSelectedId(list[0].id);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  const selected = agents.find((a) => a.id === selectedId) ?? agents[0];

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Engineering
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Agent Activity
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Real LangGraph execution logs from the latest scan of ${selectedRepo.fullName}.`
            : "Orchestration timeline and execution traces showing how workflows collaborate."}
        </p>
      </div>

      {agents.length === 0 ? (
        <EmptyState title="Loading agent logs..." description="Fetching latest scan trace from backend." />
      ) : (
        <>
          <Panel surface="forest" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-gold">
                {isLive ? "Live LangGraph Pipeline" : "Collaboration Graph (Demo Trace)"}
              </p>
              <Badge tone="outline-light">Orchestrated via LangGraph</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
              {agents.map((agent, i) => (
                <React.Fragment key={agent.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(agent.id)}
                    className={`px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                      agent.id === selected?.id
                        ? "bg-gold text-forest border-gold font-medium"
                        : "border-rose/35 text-blush hover:border-gold"
                    }`}
                  >
                    {agent.name.replace(" Agent", "")}
                  </button>
                  {i < agents.length - 1 && <span className="text-gold/70">→</span>}
                </React.Fragment>
              ))}
            </div>
          </Panel>

          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-3.5">
              {agents.map((agent) => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  selected={agent.id === selected?.id}
                  onClick={() => setSelectedId(agent.id)}
                />
              ))}
            </div>

            {selected && (
              <div className="lg:col-span-6 space-y-4 sticky top-[80px]">
                <Panel surface="blush-paper" padding="lg" className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-serif text-[23px] text-forest">{selected.name}</h2>
                      <p className="text-[13px] text-forest/75 mt-0.5">{selected.role}</p>
                    </div>
                    <StatusIndicator status={selected.status} />
                  </div>
                  <div className="p-3.5 rounded-[3px] bg-blush-soft border border-blush-line">
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-forest/60">
                      Objective
                    </p>
                    <p className="text-[13px] text-forest mt-1">{selected.objective}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.tools.map((t) => (
                      <Badge key={t} tone="outline-dark">{t}</Badge>
                    ))}
                  </div>
                </Panel>

                <LogWindow
                  title={`execution-trace · ${selected.id}`}
                  entries={selected.trace.map((t) => ({
                    timestamp: t.timestamp,
                    status: t.level === "RUN" ? "RUNNING" : t.level,
                    text: t.message,
                  }))}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
