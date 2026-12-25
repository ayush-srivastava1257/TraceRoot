"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, GitBranch, Search } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { formatShortDate } from "@/lib/utils";
import { Badge, Button, Panel, RootProgressBar } from "@/components/ui/primitives";
import { DemoBanner, EmptyState, RepositoryCard } from "@/components/ui/data-components";

export default function RepositoriesPage() {
  const { repositories, selectedRepoId, selectedRepo, setSelectedRepoId, pushToast } = useApp();
  const [query, setQuery] = useState("");
  const [langFilter, setLangFilter] = useState("all");

  const filtered = repositories.filter((repo) => {
    const matchQuery =
      !query.trim() ||
      repo.fullName.toLowerCase().includes(query.toLowerCase()) ||
      repo.description.toLowerCase().includes(query.toLowerCase());
    const matchLang = langFilter === "all" || repo.language === langFilter;
    return matchQuery && matchLang;
  });

  const activeRepo = repositories.find((r) => r.id === selectedRepoId) ?? selectedRepo;

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
            Repository
          </p>
          <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
            Repositories
          </h1>
          <p className="text-[13.5px] text-forest/75 mt-1">
            Connected repositories, branch health, metadata, and historical scan runs.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline-dark"
            size="sm"
            onClick={() =>
              pushToast(
                "Simulated rescan complete",
                `Refreshed metadata preview for ${activeRepo.fullName}.`
              )
            }
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sync metadata
          </Button>
          <Link href="/onboarding">
            <Button variant="gold" size="sm">
              <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
              Connect repository
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-forest/55 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter repositories..."
            className="w-full h-9 pl-9 pr-3 rounded-[3px] bg-blush-light border border-forest/20 text-[13px] text-forest focus:border-forest focus:outline-none"
          />
        </div>
        <select
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="h-9 px-3 rounded-[3px] bg-blush-light border border-forest/20 text-[12.5px] font-mono text-forest focus:border-forest focus:outline-none"
        >
          <option value="all">All languages</option>
          <option value="Python">Python</option>
          <option value="TypeScript">TypeScript</option>
        </select>
      </div>

      {/* Cards grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No repositories match your filter"
          description="Try clearing the search query or switching language filters."
          action={
            <Button variant="outline-dark" size="sm" onClick={() => { setQuery(""); setLangFilter("all"); }}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((repo) => (
            <RepositoryCard
              key={repo.id}
              repo={repo}
              selected={repo.id === selectedRepoId}
              onSelect={() => {
                setSelectedRepoId(repo.id);
                pushToast("Active repository changed", `Switched to ${repo.fullName}`);
              }}
            />
          ))}
        </div>
      )}

      {/* Selected repo detail & scan history */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Panel surface="forest" padding="lg" className="lg:col-span-5 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-rose">
                Selected repository
              </p>
              <h2 className="font-serif text-[22px] text-blush mt-1">
                {activeRepo.fullName}
              </h2>
            </div>
            <Badge tone="gold-solid">{activeRepo.visibility.toUpperCase()}</Badge>
          </div>
          <p className="text-[13px] text-rose/85 leading-relaxed">{activeRepo.description}</p>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-forest-line font-mono text-[11.5px]">
            <div>
              <div className="text-rose/60 text-[10px] uppercase">Files</div>
              <div className="text-blush mt-0.5">{activeRepo.filesCount}</div>
            </div>
            <div>
              <div className="text-rose/60 text-[10px] uppercase">Lines of code</div>
              <div className="text-blush mt-0.5">{activeRepo.linesOfCode.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-rose/60 text-[10px] uppercase">Default branch</div>
              <div className="text-gold mt-0.5 inline-flex items-center gap-1">
                <GitBranch className="w-3 h-3" /> {activeRepo.defaultBranch}
              </div>
            </div>
            <div>
              <div className="text-rose/60 text-[10px] uppercase">Tech debt</div>
              <div className="text-blush mt-0.5">{activeRepo.techDebtHours}h</div>
            </div>
          </div>
          <div className="pt-2">
            <RootProgressBar surface="forest" value={activeRepo.healthScore} label="Overall health" />
          </div>
        </Panel>

        <Panel surface="blush-paper" padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-[21px] text-forest">Scan history</h2>
            <Badge tone="outline-dark">{activeRepo.scanHistory.length} RUNS</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-blush-line font-mono text-[10.5px] uppercase tracking-[0.06em] text-forest/60">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Commit</th>
                  <th className="py-2.5 pr-4">Health</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush-line text-[13px]">
                {activeRepo.scanHistory.map((scan) => (
                  <tr key={scan.id}>
                    <td className="py-3 pr-4 font-mono text-[12px]">{formatShortDate(scan.date)}</td>
                    <td className="py-3 pr-4 font-mono text-[12px]">{scan.commitSha}</td>
                    <td className="py-3 pr-4 font-medium">{scan.healthScore}/100</td>
                    <td className="py-3 pr-4 font-mono text-[12px]">{scan.durationSec}s</td>
                    <td className="py-3 font-mono text-[12px]">
                      {scan.findingsDelta <= 0 ? `${scan.findingsDelta} issues` : `+${scan.findingsDelta} issues`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pt-3 border-t border-blush-line flex flex-wrap gap-2">
            {activeRepo.branches.map((branch) => (
              <Badge key={branch} tone={branch === activeRepo.defaultBranch ? "forest" : "outline-dark"}>
                {branch}
              </Badge>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
