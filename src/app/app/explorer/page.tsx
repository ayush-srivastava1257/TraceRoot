"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, Folder, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileTreeNode } from "@/types/traceroot";
import { DEMO_FILE_TREE } from "@/data/demo-data";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Panel, SeverityIndicator } from "@/components/ui/primitives";
import { CodeBlock, DemoBanner, EmptyState } from "@/components/ui/data-components";

function flattenFiles(nodes: FileTreeNode[]): FileTreeNode[] {
  return nodes.flatMap((n) => (n.type === "file" ? [n] : flattenFiles(n.children ?? [])));
}

export default function CodebaseExplorerPage() {
  const { selectedRepo } = useApp();
  const isLive = selectedRepo.mode === "connected";

  const [tree, setTree] = useState<FileTreeNode[]>(isLive ? [] : DEMO_FILE_TREE);
  const allFiles = useMemo(() => flattenFiles(tree), [tree]);
  const [selectedPath, setSelectedPath] = useState("src/billing/webhook_handler.py");
  const [liveContent, setLiveContent] = useState<string>("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ src: true });

  useEffect(() => {
    if (!isLive) {
      setTree(DEMO_FILE_TREE);
      setSelectedPath("src/billing/webhook_handler.py");
      setExpanded({ src: true, "src/app": true, "src/billing": true, "src/auth": true, "src/jobs": true });
      return;
    }
    let cancelled = false;
    traceRootApi.getRepositoryFiles(selectedRepo.id).then((data) => {
      if (cancelled || !data) return;
      const nextTree: FileTreeNode[] = data.tree ?? [];
      setTree(nextTree);
      const firstFile = flattenFiles(nextTree)[0];
      if (firstFile) setSelectedPath(firstFile.path);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id]);

  useEffect(() => {
    if (!isLive || !selectedPath) return;
    let cancelled = false;
    setLoadingFile(true);
    traceRootApi
      .getRepositoryFileContent(selectedRepo.id, selectedPath)
      .then((content) => {
        if (!cancelled) setLiveContent(content ?? "// Unable to read file from workspace.");
      })
      .finally(() => {
        if (!cancelled) setLoadingFile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id, selectedPath]);

  const selectedFile = allFiles.find((f) => f.path === selectedPath) ?? allFiles[0];

  const matchingFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return allFiles.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        (f.symbols ?? []).some((s) => s.name.toLowerCase().includes(q))
    );
  }, [allFiles, query]);

  const toggleDir = (path: string) => {
    setExpanded((prev) => ({ ...prev, [path]: !(prev[path] ?? false) }));
  };

  const renderTree = (nodes: FileTreeNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.type === "dir") {
        const isOpen = expanded[node.path] ?? depth === 0;
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleDir(node.path)}
              style={{ paddingLeft: `${10 + depth * 14}px` }}
              className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-left text-[12.5px] font-mono text-forest/85 hover:bg-blush-soft rounded-[2px] cursor-pointer"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-forest/60 shrink-0" strokeWidth={1.5} />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-forest/60 shrink-0" strokeWidth={1.5} />
              )}
              <Folder className="w-3.5 h-3.5 text-forest/70 shrink-0" strokeWidth={1.5} />
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      const active = node.path === selectedPath;
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => setSelectedPath(node.path)}
          style={{ paddingLeft: `${24 + depth * 14}px` }}
          className={cn(
            "w-full flex items-center justify-between gap-2 py-1.5 pr-2.5 text-left text-[12px] font-mono rounded-[2px] cursor-pointer transition-colors",
            active
              ? "bg-forest text-gold font-medium"
              : "text-forest/80 hover:bg-blush-soft"
          )}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <FileCode2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
            <span className="truncate">{node.name}</span>
          </span>
          {(node.risk === "critical" || node.risk === "high") && (
            <span className="w-1.5 h-1.5 rounded-full bg-gold border border-forest shrink-0" />
          )}
        </button>
      );
    });

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          Repository
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Codebase Explorer
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          {isLive
            ? `Browsing real source files from ${selectedRepo.fullName} (${allFiles.length} indexed files).`
            : "Navigate repository files, inspect AST symbols, and review dependencies."}
        </p>
      </div>

      {allFiles.length === 0 ? (
        <EmptyState
          title="Loading repository files..."
          description={`Reading indexed file tree for ${selectedRepo.fullName}.`}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <Panel surface="blush-paper" padding="sm" className="lg:col-span-3 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-forest/55 absolute left-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search files or symbols..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] text-forest focus:border-forest focus:outline-none"
              />
            </div>

            <div className="space-y-0.5 max-h-[560px] overflow-y-auto">
              {matchingFiles ? (
                matchingFiles.length === 0 ? (
                  <p className="px-2 py-6 text-center text-[12px] text-forest/60">No matches found.</p>
                ) : (
                  matchingFiles.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setSelectedPath(f.path)}
                      className={cn(
                        "w-full text-left px-2.5 py-2 rounded-[2px] font-mono text-[11.5px] cursor-pointer truncate",
                        f.path === selectedPath
                          ? "bg-forest text-gold"
                          : "hover:bg-blush-soft text-forest"
                      )}
                    >
                      {f.path}
                    </button>
                  ))
                )
              ) : (
                renderTree(tree)
              )}
            </div>
          </Panel>

          <div className="lg:col-span-6 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[12.5px] font-medium text-forest truncate">
                  {selectedFile?.path}
                </span>
                {selectedFile?.risk && <SeverityIndicator severity={selectedFile.risk} />}
              </div>
              <Badge tone="outline-dark">{selectedFile?.language ?? "text"}</Badge>
            </div>
            <CodeBlock
              code={isLive ? (loadingFile ? "Loading real file contents..." : liveContent) : (selectedFile?.content ?? "")}
              filename={selectedFile?.path}
              language={selectedFile?.language}
            />
          </div>

          <Panel surface="blush-paper" padding="md" className="lg:col-span-3 space-y-5">
            <div>
              <h2 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/60 mb-2">
                AST Symbols ({selectedFile?.symbols?.length ?? 0})
              </h2>
              {!selectedFile?.symbols || selectedFile.symbols.length === 0 ? (
                <p className="text-[12px] text-forest/60">No parsed symbols in this file.</p>
              ) : (
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                  {selectedFile.symbols.map((sym, i) => (
                    <div
                      key={`${sym.name}-${i}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[2px] bg-blush-soft border border-blush-line font-mono text-[11px]"
                    >
                      <span className="text-forest truncate">{sym.name}</span>
                      <span className="text-forest/60 shrink-0">L{sym.line}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-blush-line">
              <h2 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/60 mb-2">
                Imports ({selectedFile?.dependencies?.length ?? 0})
              </h2>
              {!selectedFile?.dependencies?.length ? (
                <p className="text-[12px] text-forest/60">None</p>
              ) : (
                <ul className="space-y-1 font-mono text-[11px] text-forest/80 max-h-[220px] overflow-y-auto">
                  {selectedFile.dependencies.map((d) => (
                    <li key={d} className="truncate">→ {d}</li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
