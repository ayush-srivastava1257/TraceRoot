"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GitBranch,
  Github,
  Globe,
  ShieldCheck,
  Clock,
  Code2,
} from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { AnalysisModuleId } from "@/types/traceroot";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { TraceRootLogo } from "@/components/brand/logo";
import { Badge, Button, Panel, RootProgressBar } from "@/components/ui/primitives";
import { LogWindow, type LogEntry } from "@/components/ui/data-components";

const ANALYSIS_MODULES: {
  id: AnalysisModuleId;
  title: string;
  description: string;
  tool: string;
}[] = [
  {
    id: "repository-scan",
    title: "Repository Scan",
    description: "Index files, symbols, call sites, and commit history incrementally.",
    tool: "Tree-sitter",
  },
  {
    id: "architecture",
    title: "Architecture Analysis",
    description: "Map module boundaries, dependency layers, and high-coupling hotspots.",
    tool: "Architecture Agent",
  },
  {
    id: "bug-detection",
    title: "Bug Detection",
    description: "Identify likely defects, race conditions, and unhandled edge cases.",
    tool: "Bug Hunter Agent",
  },
  {
    id: "security-scan",
    title: "Security Scan",
    description: "Detect vulnerabilities, exposed secrets, auth gaps, and config risks.",
    tool: "Semgrep + Gitleaks",
  },
  {
    id: "code-quality",
    title: "Code Quality Analysis",
    description: "Measure complexity, duplication, dead code, and technical debt.",
    tool: "Quality Agent",
  },
  {
    id: "dependency-analysis",
    title: "Dependency Analysis",
    description: "Audit packages for CVEs, abandonment, and upgrade breaking risk.",
    tool: "OSV-Scanner",
  },
];

const STEP_LABELS = [
  "Welcome",
  "Repository",
  "Configuration",
  "Initialization",
  "Summary",
];

const INIT_STEPS = [
  "Connecting repository",
  "Reading repository structure",
  "Identifying frameworks",
  "Mapping dependencies",
  "Initializing agents",
];

function GrowingRootsColumn({ completedCount }: { completedCount: number }) {
  const depthPct = Math.min(100, Math.round((completedCount / INIT_STEPS.length) * 100));

  return (
    <div className="hidden md:flex flex-col items-center justify-between py-3 px-2 shrink-0" aria-hidden="true">
      <div className="relative flex flex-col items-center justify-between flex-1 min-h-[240px]">
        {/* Subtle vertical track */}
        <div className="absolute top-3 bottom-3 w-px bg-forest/20" />
        {/* Forest filled progress line */}
        <div
          className="absolute top-3 w-px bg-forest transition-all duration-500 origin-top"
          style={{ height: `calc((100% - 24px) * ${depthPct / 100})` }}
        />

        {INIT_STEPS.map((_, idx) => {
          const done = completedCount > idx;
          const active = completedCount === idx;
          return (
            <div
              key={idx}
              className={cn(
                "relative z-10 w-6 h-6 rounded-full flex items-center justify-center font-mono text-[9.5px] border transition-colors duration-300",
                done
                  ? "bg-forest text-blush border-forest font-semibold"
                  : active
                  ? "bg-gold text-forest border-forest font-semibold"
                  : "bg-blush-paper text-forest/50 border-forest/25"
              )}
            >
              {idx + 1}
            </div>
          );
        })}
      </div>
      <span className="font-mono text-[10.5px] text-forest font-medium mt-3">{depthPct}%</span>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const {
    backendHealth,
    authUser,
    repositories,
    selectedRepoId,
    setSelectedRepoId,
    selectedBranch,
    setSelectedBranch,
    refreshBackendStatus,
    pushToast,
  } = useApp();

  const [step, setStep] = useState<number>(1);
  const [entryMode, setEntryMode] = useState<"github" | "public">("public");
  const [githubUrl, setGithubUrl] = useState("");
  const [githubMessage, setGithubMessage] = useState<string | null>(null);
  const [verifyingPublic, setVerifyingPublic] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedPublicRepo, setVerifiedPublicRepo] = useState<{
    id: string;
    name: string;
    fullName: string;
    owner: string;
    description: string;
    language: string;
    defaultBranch: string;
    branches: string[];
    visibility: string;
    lastUpdated: string;
    url: string;
    stars?: number;
  } | null>(null);
  const [ghRepos, setGhRepos] = useState<
    {
      id: string;
      name: string;
      fullName: string;
      owner: string;
      description: string;
      language: string;
      defaultBranch: string;
      visibility: string;
      lastUpdated: string;
      url: string;
    }[]
  >([]);
  const [ghReposLoading, setGhReposLoading] = useState(false);
  const [ghRepoSearch, setGhRepoSearch] = useState("");
  const [selectedGhFullName, setSelectedGhFullName] = useState<string | null>(null);
  const [selectedModules, setSelectedModules] = useState<AnalysisModuleId[]>(
    ANALYSIS_MODULES.map((m) => m.id)
  );
  const [initProgress, setInitProgress] = useState<number>(0);
  const [liveJobId, setLiveJobId] = useState<string | null>(null);
  const [liveRepoId, setLiveRepoId] = useState<string | null>(null);
  const [liveLogs, setLiveLogs] = useState<LogEntry[]>([]);
  const [liveSummary, setLiveSummary] = useState<Record<string, unknown> | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  const activeRepo = repositories.find((r) => r.id === selectedRepoId) ?? repositories[0];
  const activeGhRepo =
    verifiedPublicRepo ?? ghRepos.find((r) => r.fullName === selectedGhFullName) ?? null;
  const activeLabel = activeGhRepo
    ? `${activeGhRepo.fullName}@${selectedBranch}`
    : githubUrl.trim()
    ? `${githubUrl.trim()}@${selectedBranch}`
    : `${activeRepo.fullName}@${selectedBranch}`;

  const handleVerifyPublicRepo = async () => {
    const url = githubUrl.trim();
    if (!url) {
      setVerifyError("Please paste a public GitHub URL like https://github.com/owner/repo");
      setVerifiedPublicRepo(null);
      return;
    }
    setVerifyingPublic(true);
    setVerifyError(null);
    const res = await traceRootApi.verifyPublicRepository(url);
    setVerifyingPublic(false);
    if (!res.ok || !res.data) {
      setVerifiedPublicRepo(null);
      setVerifyError(res.error ?? "Unable to verify that repository URL on GitHub.");
      return;
    }
    setVerifiedPublicRepo(res.data);
    setGithubUrl(res.data.url);
    setSelectedBranch(res.data.defaultBranch);
    pushToast("Repository verified", `${res.data.fullName} (${res.data.visibility}) is ready to scan.`);
  };

  // Automatically jump to Repository Selection (Step 2) right after GitHub OAuth callback
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "github") {
      setEntryMode("github");
      setStep(2);
      refreshBackendStatus();
      pushToast("GitHub connected", "Select one of your repositories below to start scanning.");
      window.history.replaceState({}, "", "/onboarding");
    } else if (params.get("mode") === "public") {
      setEntryMode("public");
      setStep(2);
      window.history.replaceState({}, "", "/onboarding");
    }
  }, [refreshBackendStatus, pushToast]);

  // Load real GitHub repositories once authenticated
  useEffect(() => {
    if (!authUser) return;
    let cancelled = false;
    setGhReposLoading(true);
    traceRootApi
      .listGitHubRepositories()
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.data) {
          const list = res.data as unknown as typeof ghRepos;
          setGhRepos(list);
          if (list.length > 0 && !selectedGhFullName && !githubUrl) {
            setSelectedGhFullName(list[0].fullName);
            setGithubUrl(list[0].url);
            setSelectedBranch(list[0].defaultBranch);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setGhReposLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleModule = (id: AnalysisModuleId) => {
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected = selectedModules.length === ANALYSIS_MODULES.length;
  const toggleAll = () => {
    setSelectedModules(allSelected ? [] : ANALYSIS_MODULES.map((m) => m.id));
  };

  const handleConnectGitHub = async () => {
    const res = await traceRootApi.startGitHubOAuth();
    if (!res.ok) {
      setGithubMessage(
        res.error ||
          "GitHub App/OAuth backend is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to backend/.env, or scan a public GitHub URL instead."
      );
      return;
    }
    if (res.data?.redirectUrl) {
      window.location.href = res.data.redirectUrl;
    }
  };

  // Screen 4: Poll live backend job when a real scan was started; otherwise run simulated demo progress
  useEffect(() => {
    if (step !== 4) return;

    if (liveJobId) {
      let stopped = false;
      const poll = async () => {
        if (stopped) return;
        const res = await traceRootApi.getScanStatus(liveJobId);
        if (res.ok && res.data) {
          setLiveLogs(
            res.data.logs.map((l) => ({
              timestamp: l.timestamp,
              status: l.status,
              text: l.text,
            }))
          );
          setInitProgress(Math.max(1, Math.round((res.data.progress / 100) * INIT_STEPS.length)));
          if (res.data.repositoryId) {
            setLiveRepoId(res.data.repositoryId);
          }
          if (res.data.status === "completed") {
            setLiveSummary(res.data.summary);
            await refreshBackendStatus(res.data.repositoryId || liveRepoId || undefined);
            setTimeout(() => !stopped && setStep(5), 600);
            return;
          }
          if (res.data.status === "failed") {
            setLiveError(res.data.error ?? "Scan failed on backend.");
            return;
          }
        }
        setTimeout(poll, 1200);
      };
      poll();
      return () => {
        stopped = true;
      };
    }

    setInitProgress(2); // matches initial state: 2 OK, 1 RUNNING, 2 WAITING
    const timers = [
      setTimeout(() => setInitProgress(3), 1100),
      setTimeout(() => setInitProgress(4), 2200),
      setTimeout(() => setInitProgress(5), 3300),
      setTimeout(() => setStep(5), 4200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [step, liveJobId, liveRepoId, refreshBackendStatus]);

  const initLogs: LogEntry[] = liveJobId
    ? liveLogs.length > 0
      ? liveLogs
      : [{ status: "RUNNING", text: `Dispatching live LangGraph scan for ${githubUrl}` }]
    : INIT_STEPS.map((label, idx) => {
        if (idx < initProgress) return { status: "OK", text: label };
        if (idx === initProgress) return { status: "RUNNING", text: label };
        return { status: "WAITING", text: label };
      });

  const handleStartAnalysis = async () => {
    if (selectedModules.length === 0) {
      pushToast("Select at least one module", "Choose at least one analysis pass before initializing.");
      return;
    }
    setLiveError(null);
    setLiveSummary(null);
    if (githubUrl.trim() && backendHealth) {
      const res = await traceRootApi.requestAnalysis({
        repositoryUrl: githubUrl.trim(),
        branch: selectedBranch,
        modules: selectedModules,
      });
      if (res.ok && res.data?.jobId && res.mode === "connected") {
        setLiveJobId(res.data.jobId);
        if (res.data.repositoryId) {
          setLiveRepoId(res.data.repositoryId);
        }
        setStep(4);
        return;
      }
      pushToast("Could not start live scan", res.error ?? "Falling back to demo initialization.");
    }
    setLiveJobId(null);
    setStep(4);
  };

  const enterWorkspace = async () => {
    if (liveRepoId) {
      await refreshBackendStatus(liveRepoId);
      setSelectedRepoId(liveRepoId);
      pushToast("Workspace ready", `Loaded ${activeGhRepo?.fullName ?? activeLabel}`);
    } else {
      pushToast("Workspace ready", `Loaded ${activeRepo.fullName} on ${selectedBranch}`);
    }
    router.push("/app");
  };

  return (
    <div className="min-h-screen flex flex-col botanical-paper-blush text-forest">
      {/* Top onboarding header */}
      <header className="border-b px-6 md:px-10 h-[70px] flex items-center justify-between gap-4 border-blush-line bg-blush">
        <Link href="/">
          <TraceRootLogo tone="dark" />
        </Link>

        {/* Quiet 5-step indicator */}
        <div className="hidden md:flex items-center gap-3" aria-label="Onboarding progress">
          {STEP_LABELS.map((label, i) => {
            const num = i + 1;
            const active = num === step;
            const done = num < step;
            return (
              <React.Fragment key={label}>
                <button
                  type="button"
                  disabled={step === 4 || num > step}
                  onClick={() => num < step && setStep(num)}
                  className={cn(
                    "inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] cursor-pointer disabled:cursor-default",
                    active
                      ? "text-forest font-semibold"
                      : done
                      ? "text-forest/75"
                      : "text-forest/40"
                  )}
                >
                  <span
                    className={cn(
                      "w-5 h-5 rounded-full flex items-center justify-center border text-[10px]",
                      active
                        ? "bg-gold text-forest border-gold"
                        : done
                        ? "border-forest bg-forest text-blush"
                        : "border-forest/25"
                    )}
                  >
                    {done ? <Check className="w-3 h-3" strokeWidth={2} /> : num}
                  </span>
                  <span className="hidden xl:inline">{label}</span>
                </button>
                {i < STEP_LABELS.length - 1 && (
                  <span className="w-5 h-px bg-forest/20" aria-hidden="true" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <Link
          href="/app"
          className="font-mono text-[11px] underline underline-offset-4 text-forest/75 hover:text-forest"
        >
          Open workspace
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12 md:py-16">
        <div className="w-full max-w-4xl">
          {/* SCREEN 1 — WELCOME */}
          {step === 1 && (
            <div className="max-w-2xl mx-auto text-center">
              <Badge tone="outline-dark" className="mb-5">
                STEP 01 · WORKSPACE SETUP
              </Badge>
              <h1 className="font-serif font-normal text-[clamp(2.4rem,4.5vw,3.4rem)] leading-[1.08] text-forest">
                Welcome to TraceRoot.
              </h1>
              <p className="text-[15.5px] text-forest/78 mt-4 max-w-xl mx-auto leading-relaxed">
                Let&apos;s connect your codebase and build your engineering intelligence workspace.
              </p>

              <div className="grid sm:grid-cols-2 gap-4 mt-10 text-left">
                <Panel surface="blush-paper" padding="lg" className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-[4px] border border-forest/25 flex items-center justify-center bg-blush-soft">
                      <Github className="w-5 h-5 text-forest" strokeWidth={1.5} />
                    </div>
                    {authUser && <Badge tone="forest">@{authUser.login}</Badge>}
                  </div>
                  <div>
                    <h2 className="font-serif text-[21px] text-forest">
                      {authUser ? "GitHub Connected" : "Connect GitHub"}
                    </h2>
                    <p className="text-[13px] text-forest/75 mt-1.5 leading-relaxed">
                      {authUser
                        ? `Signed in as @${authUser.login}. Browse your personal and private repositories to launch a live TraceRoot scan.`
                        : "Authorize via GitHub OAuth with server-side encrypted tokens to browse your repos and open human-approved PRs."}
                    </p>
                  </div>
                  {authUser ? (
                    <Button
                      type="button"
                      variant="forest"
                      className="mt-auto w-full"
                      onClick={() => {
                        setEntryMode("github");
                        setVerifiedPublicRepo(null);
                        setVerifyError(null);
                        setStep(2);
                      }}
                    >
                      Select a repository
                      <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline-dark"
                      className="mt-auto w-full"
                      onClick={handleConnectGitHub}
                    >
                      Connect GitHub
                    </Button>
                  )}
                </Panel>

                <Panel surface="forest" padding="lg" className="flex flex-col gap-4 border-forest">
                  <div className="w-10 h-10 rounded-[4px] border border-gold/45 flex items-center justify-center bg-forest-soft">
                    <Globe className="w-5 h-5 text-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h2 className="font-serif text-[21px] text-blush">Scan a Public Repository</h2>
                    <p className="text-[13px] text-rose/90 mt-1.5 leading-relaxed">
                      Try TraceRoot without signing in. Paste any public GitHub URL to verify it live, index its code, and inspect real findings.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="gold"
                    className="mt-auto w-full"
                    onClick={() => {
                      setEntryMode("public");
                      setSelectedGhFullName(null);
                      setVerifiedPublicRepo(null);
                      setVerifyError(null);
                      setGithubUrl("");
                      setStep(2);
                    }}
                  >
                    Try with a public repo
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </Button>
                </Panel>
              </div>

              {githubMessage && (
                <Panel surface="blush-soft" padding="sm" className="mt-5 text-left border-forest/35">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" strokeWidth={1.5} />
                    <p className="text-[12.5px] text-forest leading-relaxed">{githubMessage}</p>
                  </div>
                </Panel>
              )}
            </div>
          )}

          {/* SCREEN 2 — REPOSITORY SELECTION */}
          {step === 2 && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <Badge tone={authUser && entryMode === "github" ? "gold-solid" : "outline-dark"} className="mb-3">
                    STEP 02 · {entryMode === "github" && authUser ? `GITHUB CONNECTED (@${authUser.login.toUpperCase()})` : "VERIFY PUBLIC REPOSITORY"}
                  </Badge>
                  <h1 className="font-serif font-normal text-[34px] leading-tight text-forest">
                    {entryMode === "github" && authUser
                      ? "Select a repository to analyze."
                      : "Paste a public GitHub repository."}
                  </h1>
                  <p className="text-[14px] text-forest/75 mt-2">
                    {entryMode === "github" && authUser
                      ? "Pick any of your GitHub repositories below or paste another repository URL."
                      : "We verify the repository live against GitHub before starting your analysis — no demo repos required."}
                  </p>
                </div>
                {entryMode === "github" && authUser && (
                  <input
                    type="text"
                    value={ghRepoSearch}
                    onChange={(e) => setGhRepoSearch(e.target.value)}
                    placeholder="Filter your repos..."
                    className="h-9 px-3.5 rounded-[3px] bg-blush-light border border-forest/25 text-[13px] text-forest focus:border-forest focus:outline-none w-full sm:w-64"
                  />
                )}
              </div>

              {entryMode === "github" && authUser && (
                ghReposLoading ? (
                  <Panel surface="blush-paper" padding="lg" className="text-center font-mono text-[12.5px] text-forest/75">
                    Loading your GitHub repositories from @{authUser.login}...
                  </Panel>
                ) : ghRepos.length > 0 ? (
                  <div className="grid md:grid-cols-3 gap-4 max-h-[340px] overflow-y-auto pr-1">
                    {ghRepos
                      .filter(
                        (r) =>
                          !ghRepoSearch.trim() ||
                          r.fullName.toLowerCase().includes(ghRepoSearch.toLowerCase()) ||
                          (r.description || "").toLowerCase().includes(ghRepoSearch.toLowerCase())
                      )
                      .map((repo) => {
                        const selected = repo.fullName === selectedGhFullName && !verifiedPublicRepo;
                        return (
                          <button
                            key={repo.id}
                            type="button"
                            onClick={() => {
                              setVerifiedPublicRepo(null);
                              setVerifyError(null);
                              setSelectedGhFullName(repo.fullName);
                              setGithubUrl(repo.url);
                              setSelectedBranch(repo.defaultBranch);
                            }}
                            className={cn(
                              "text-left p-5 rounded-[4px] border transition-all cursor-pointer flex flex-col gap-3",
                              selected
                                ? "bg-forest text-blush border-forest ring-1 ring-gold"
                                : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-serif text-[17px] leading-snug truncate">{repo.name}</span>
                              <span
                                className={cn(
                                  "font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border shrink-0",
                                  selected
                                    ? "border-gold text-gold"
                                    : "border-forest/25 text-forest/70"
                                )}
                              >
                                {repo.visibility.toUpperCase()}
                              </span>
                            </div>
                            <p className={cn("font-mono text-[11px] truncate", selected ? "text-rose" : "text-forest/65")}>
                              {repo.fullName}
                            </p>
                            <div
                              className={cn(
                                "pt-3 border-t mt-auto flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10.5px]",
                                selected
                                  ? "border-forest-line text-blush/85"
                                  : "border-blush-line text-forest/70"
                              )}
                            >
                              <span>{repo.language}</span>
                              <span>{repo.defaultBranch}</span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                ) : null
              )}

              {/* GitHub URL Input + Live Verification */}
              <Panel surface="blush-paper" padding="lg" className="space-y-5">
                <div className="grid md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-7">
                    <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-forest/70 mb-1.5">
                      {entryMode === "github" && authUser
                        ? "Or paste any GitHub repository URL"
                        : "Public GitHub repository URL"}
                    </label>
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => {
                        setGithubUrl(e.target.value);
                        setVerifyError(null);
                        if (verifiedPublicRepo && e.target.value.trim() !== verifiedPublicRepo.url) {
                          setVerifiedPublicRepo(null);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleVerifyPublicRepo();
                        }
                      }}
                      placeholder="https://github.com/owner/repository"
                      className="w-full h-10 px-3.5 rounded-[3px] bg-blush-light border border-forest/25 text-forest text-[13.5px] font-mono focus:border-forest focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <Button
                      type="button"
                      variant="forest"
                      className="w-full h-10"
                      disabled={verifyingPublic}
                      onClick={handleVerifyPublicRepo}
                    >
                      {verifyingPublic ? "Verifying..." : verifiedPublicRepo ? "Re-verify" : "Verify repository"}
                    </Button>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-forest/70 mb-1.5">
                      Branch
                    </label>
                    {verifiedPublicRepo && verifiedPublicRepo.branches.length > 0 ? (
                      <select
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-[3px] bg-blush-light border border-forest/25 text-forest text-[13px] font-mono focus:border-forest focus:outline-none"
                      >
                        {verifiedPublicRepo.branches.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                        placeholder="main"
                        className="w-full h-10 px-2.5 rounded-[3px] bg-blush-light border border-forest/25 text-forest text-[13px] font-mono focus:border-forest focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                {verifyError && (
                  <div className="p-3 rounded-[3px] border border-forest/40 bg-blush-soft text-[12.5px] text-forest">
                    {verifyError}
                  </div>
                )}

                {verifiedPublicRepo && (
                  <div className="p-4 rounded-[4px] bg-forest text-blush space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-gold shrink-0" strokeWidth={2} />
                        <span className="font-serif text-[19px] text-blush">{verifiedPublicRepo.fullName}</span>
                      </div>
                      <Badge tone="gold-solid">VERIFIED {verifiedPublicRepo.visibility.toUpperCase()}</Badge>
                    </div>
                    {verifiedPublicRepo.description && (
                      <p className="text-[12.5px] text-rose/90">{verifiedPublicRepo.description}</p>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-3 border-t border-forest-line text-[12px]">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Owner</div>
                        <div className="font-medium mt-0.5 truncate">{verifiedPublicRepo.owner}</div>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Language</div>
                        <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                          <Code2 className="w-3.5 h-3.5 text-gold" strokeWidth={1.5} />
                          {verifiedPublicRepo.language}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Default branch</div>
                        <div className="font-mono mt-0.5 inline-flex items-center gap-1 text-gold">
                          <GitBranch className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {verifiedPublicRepo.defaultBranch}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Branches</div>
                        <div className="font-mono mt-0.5">{verifiedPublicRepo.branches.length}</div>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Stars</div>
                        <div className="font-mono mt-0.5">{verifiedPublicRepo.stars ?? 0}</div>
                      </div>
                      <div>
                        <div className="font-mono text-[10px] uppercase text-rose/65">Updated</div>
                        <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-gold" strokeWidth={1.5} />
                          {formatShortDate(verifiedPublicRepo.lastUpdated)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {entryMode === "github" && authUser && activeGhRepo && !verifiedPublicRepo && (
                  <div className="pt-4 border-t border-blush-line grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-[12px]">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Repository</div>
                      <div className="font-medium mt-0.5 truncate">{activeGhRepo.name}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Owner</div>
                      <div className="font-medium mt-0.5 truncate">{activeGhRepo.owner}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Language</div>
                      <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                        <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {activeGhRepo.language}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Updated</div>
                      <div className="font-medium mt-0.5 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {formatShortDate(activeGhRepo.lastUpdated)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Default Branch</div>
                      <div className="font-medium mt-0.5 inline-flex items-center gap-1 font-mono">
                        <GitBranch className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {activeGhRepo.defaultBranch}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase text-forest/55">Visibility</div>
                      <div className="font-medium mt-0.5 capitalize">{activeGhRepo.visibility}</div>
                    </div>
                  </div>
                )}
              </Panel>

              <div className="flex items-center justify-between">
                <Button variant="outline-dark" onClick={() => setStep(1)}>
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                  Back
                </Button>
                <Button
                  variant="gold"
                  size="lg"
                  disabled={entryMode === "public" ? !verifiedPublicRepo : !githubUrl.trim()}
                  onClick={() => setStep(3)}
                >
                  Configure analysis
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Button>
              </div>
            </div>
          )}

          {/* SCREEN 3 — INITIAL ANALYSIS CONFIGURATION */}
          {step === 3 && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <Badge tone="outline-dark" className="mb-3">
                    STEP 03 · ANALYSIS MODULES
                  </Badge>
                  <h1 className="font-serif font-normal text-[34px] leading-tight text-forest">
                    Choose initial analysis modules.
                  </h1>
                  <p className="text-[14px] text-forest/75 mt-2">
                    Running against <span className="font-mono">{activeLabel}</span> ({githubUrl.trim() && backendHealth ? "live backend scan" : "demo mode"}).
                  </p>
                </div>
                <Button variant="outline-dark" size="sm" onClick={toggleAll}>
                  {allSelected ? "Deselect all" : "Select all"} ({selectedModules.length}/6)
                </Button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {ANALYSIS_MODULES.map((mod) => {
                  const checked = selectedModules.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      className={cn(
                        "text-left p-5 rounded-[4px] border transition-all cursor-pointer flex items-start gap-3.5",
                        checked
                          ? "bg-forest text-blush border-forest"
                          : "bg-blush-paper text-forest border-blush-line hover:border-forest/45"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 w-5 h-5 rounded-[3px] border flex items-center justify-center shrink-0",
                          checked
                            ? "bg-gold border-gold text-forest"
                            : "border-forest/35 bg-transparent"
                        )}
                      >
                        {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.2} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14.5px] font-medium">{mod.title}</span>
                          <span
                            className={cn(
                              "font-mono text-[10px] px-1.5 py-0.5 border rounded-[2px]",
                              checked
                                ? "border-gold/50 text-gold"
                                : "border-forest/20 text-forest/65"
                            )}
                          >
                            {mod.tool}
                          </span>
                        </div>
                        <p
                          className={cn(
                            "text-[12.5px] mt-1.5 leading-relaxed",
                            checked ? "text-rose" : "text-forest/75"
                          )}
                        >
                          {mod.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between">
                <Button variant="outline-dark" onClick={() => setStep(2)}>
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
                  Back
                </Button>
                <Button variant="gold" size="lg" onClick={handleStartAnalysis}>
                  Initialize analysis
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Button>
              </div>
            </div>
          )}

          {/* SCREEN 4 — ANALYSIS INITIALIZATION (Blush reading surface + crisp Forest log) */}
          {step === 4 && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div>
                <Badge tone="outline-dark" className="mb-3">
                  {liveJobId ? "STEP 04 · LIVE BACKEND SCAN" : "STEP 04 · SIMULATED DEMO INITIALIZATION"}
                </Badge>
                <h1 className="font-serif font-normal text-[34px] leading-tight text-forest">
                  Growing your codebase map.
                </h1>
                <p className="text-[14px] text-forest/78 mt-2">
                  {liveJobId ? (
                    <>Streaming live backend task logs for <span className="font-mono font-medium text-forest">{activeLabel}</span>.</>
                  ) : (
                    <>Running simulated demo initialization for <span className="font-mono font-medium text-forest">{activeLabel}</span>.</>
                  )}
                </p>
                {liveError && (
                  <p className="text-[12.5px] text-forest font-medium mt-2 font-mono">Error: {liveError}</p>
                )}
              </div>

              <div className="flex items-stretch gap-6">
                <GrowingRootsColumn completedCount={initProgress} />
                <div className="flex-1 space-y-4">
                  <LogWindow
                    title={`traceroot-init · ${activeLabel}`}
                    entries={initLogs}
                    footer={
                      <RootProgressBar
                        value={initProgress}
                        max={INIT_STEPS.length}
                        surface="forest"
                        label="Initialization progress"
                      />
                    }
                  />
                  <div className="flex justify-end">
                    <Button variant="outline-dark" size="sm" onClick={() => setStep(5)}>
                      Skip to summary
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 5 — ANALYSIS COMPLETED */}
          {step === 5 && (
            <div className="space-y-8">
              <div>
                <Badge tone="gold-solid" className="mb-3">
                  {liveSummary ? "STEP 05 · LIVE ANALYSIS COMPLETE" : "STEP 05 · DEMO ANALYSIS COMPLETE"}
                </Badge>
                <h1 className="font-serif font-normal text-[34px] leading-tight text-forest">
                  Your workspace is ready.
                </h1>
                <p className="text-[14px] text-forest/78 mt-2">
                  {liveSummary ? "Real scan results prepared for " : "Illustrative findings prepared for "}
                  <span className="font-mono">{activeLabel}</span> across {selectedModules.length} selected modules.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Panel surface="forest" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-rose">
                    Repository Health
                  </p>
                  <p className="font-serif text-[38px] text-gold leading-none mt-2">
                    {liveSummary ? String(liveSummary.health_score ?? activeRepo.healthScore) : activeRepo.healthScore}
                    <span className="text-[18px] text-rose">/100</span>
                  </p>
                  <p className="text-[12px] text-rose/85 mt-2">
                    {liveSummary
                      ? `${liveSummary.files_count ?? 0} files · ${Number(liveSummary.lines_of_code ?? 0).toLocaleString()} LOC mapped`
                      : `${activeRepo.filesCount} files · ${activeRepo.linesOfCode.toLocaleString()} LOC mapped`}
                  </p>
                </Panel>

                <Panel surface="blush-paper" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/65">
                    Quality Hotspots
                  </p>
                  <p className="font-serif text-[38px] text-forest leading-none mt-2">
                    {liveSummary ? String(liveSummary.quality_issues ?? 0) : activeRepo.openIssues}
                  </p>
                  <p className="text-[12px] text-forest/75 mt-2">
                    {liveSummary
                      ? `Avg complexity: ${liveSummary.avg_complexity ?? 0} (${liveSummary.primary_language ?? "Mixed"})`
                      : "Illustrative demo findings"}
                  </p>
                </Panel>

                <Panel surface="blush-paper" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/65">
                    Security Findings
                  </p>
                  <p className="font-serif text-[38px] text-forest leading-none mt-2">
                    {liveSummary ? String(liveSummary.security_findings ?? 0) : activeRepo.securityFindings}
                  </p>
                  <p className="text-[12px] text-forest/75 mt-2">
                    {liveSummary
                      ? `Scanned by ${Array.isArray(liveSummary.tools_used) && liveSummary.tools_used.length > 0 ? liveSummary.tools_used.join(", ") : "TraceRoot Static Checks"}`
                      : "Illustrative demo security findings"}
                  </p>
                </Panel>

                <Panel surface="blush-paper" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/65">
                    Code Quality Debt
                  </p>
                  <p className="font-serif text-[38px] text-forest leading-none mt-2">
                    {liveSummary ? `${liveSummary.tech_debt_hours ?? 0}h` : `${activeRepo.techDebtHours}h`}
                  </p>
                  <p className="text-[12px] text-forest/75 mt-2">
                    {liveSummary
                      ? "Estimated effort from AST quality scan"
                      : "Estimated technical debt across hotspots"}
                  </p>
                </Panel>

                <Panel surface="blush-paper" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/65">
                    Dependencies Audited
                  </p>
                  <p className="font-serif text-[38px] text-forest leading-none mt-2">
                    {liveSummary ? String(liveSummary.dependencies_vulnerable ?? 0) : "4"}
                  </p>
                  <p className="text-[12px] text-forest/75 mt-2">
                    {liveSummary
                      ? `OSV advisories across ${liveSummary.dependencies_total ?? 0} parsed packages`
                      : "Outdated packages · illustrative demo"}
                  </p>
                </Panel>

                <Panel surface="blush-paper" padding="md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/65">
                    Files Indexed
                  </p>
                  <p className="font-serif text-[38px] text-forest leading-none mt-2">
                    {liveSummary ? String(liveSummary.files_count ?? 0) : "10"}
                  </p>
                  <p className="text-[12px] text-forest/75 mt-2">
                    {liveSummary
                      ? `${liveSummary.orchestrator ?? "LangGraph StateGraph"} completed cleanly`
                      : "Core services & boundaries mapped cleanly"}
                  </p>
                </Panel>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-blush-line">
                <p className="text-[12.5px] text-forest/70">
                  {liveSummary
                    ? `Results persisted to backend database for ${activeLabel}.`
                    : "Demo mode active — connect a GitHub repo for live scans."}
                </p>
                <Button variant="gold" size="lg" onClick={enterWorkspace}>
                  Enter workspace
                  <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
