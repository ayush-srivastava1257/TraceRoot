"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderGit2,
  Gauge,
  Github,
  Globe,
  GitBranch,
  GitPullRequest,
  History,
  LayoutDashboard,
  Loader2,
  Menu,
  Network,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Wrench,
  X,
  FileCode2,
  Brain,
  Workflow,
  SearchCheck,
} from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import type {
  DependencyRecord,
  Investigation,
  MemoryEntry,
  SecurityFinding,
} from "@/types/traceroot";
import { TraceRootLogo } from "@/components/brand/logo";
import { Badge, Button, NavigationItem, SeverityIndicator } from "@/components/ui/primitives";

interface NavGroup {
  id: string;
  label: string;
  items: {
    label: string;
    href: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    label: "OVERVIEW",
    items: [
      { label: "Overview", href: "/app", icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
  {
    id: "repository",
    label: "REPOSITORY",
    items: [
      { label: "Repositories", href: "/app/repositories", icon: <FolderGit2 className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Architecture", href: "/app/architecture", icon: <Network className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Codebase Explorer", href: "/app/explorer", icon: <FileCode2 className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Documentation", href: "/app/documentation", icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
  {
    id: "intelligence",
    label: "INTELLIGENCE",
    items: [
      { label: "Investigations", href: "/app/investigations", icon: <SearchCheck className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Security Center", href: "/app/security", icon: <ShieldAlert className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Code Quality", href: "/app/quality", icon: <Gauge className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Dependencies", href: "/app/dependencies", icon: <Package className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "CI/CD Intelligence", href: "/app/cicd", icon: <Workflow className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
  {
    id: "engineering",
    label: "ENGINEERING",
    items: [
      { label: "Fix Studio", href: "/app/fix-studio", icon: <Wrench className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Pull Requests", href: "/app/pull-requests", icon: <GitPullRequest className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Engineering Memory", href: "/app/memory", icon: <Brain className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Agent Activity", href: "/app/agents", icon: <Bot className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
  {
    id: "system",
    label: "SYSTEM",
    items: [
      { label: "History", href: "/app/history", icon: <History className="w-4 h-4" strokeWidth={1.5} /> },
      { label: "Settings", href: "/app/settings", icon: <Settings className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authUser,
    backendChecked,
    backendHealth,
    hasRepo,
    refreshBackendStatus,
    logout,
    repositories,
    selectedRepoId,
    selectedRepo,
    selectedBranch,
    setSelectedRepoId,
    setSelectedBranch,
    fixes,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    sidebarCollapsed,
    setSidebarCollapsed,
    globalSearchOpen,
    setGlobalSearchOpen,
  } = useApp();

  const isLive = hasRepo && selectedRepo.mode === "connected";
  const [liveInvs, setLiveInvs] = useState<Investigation[]>([]);
  const [liveSecs, setLiveSecs] = useState<SecurityFinding[]>([]);
  const [liveDeps, setLiveDeps] = useState<DependencyRecord[]>([]);
  const [liveMems, setLiveMems] = useState<MemoryEntry[]>([]);

  useEffect(() => {
    if (!isLive || !globalSearchOpen) return;
    let cancelled = false;
    Promise.all([
      traceRootApi.listInvestigations(selectedRepo.id),
      traceRootApi.listSecurityFindings(selectedRepo.id),
      traceRootApi.getRepositoryDependencies(selectedRepo.id),
      traceRootApi.getRepositoryMemory(selectedRepo.id),
    ]).then(([invRes, secRows, depRes, memRows]) => {
      if (cancelled) return;
      setLiveInvs(invRes.ok && invRes.data ? invRes.data : []);
      setLiveSecs(Array.isArray(secRows) ? secRows : []);
      setLiveDeps(depRes?.packages ?? []);
      setLiveMems(Array.isArray(memRows) ? memRows : []);
    });
    return () => {
      cancelled = true;
    };
  }, [isLive, selectedRepo.id, globalSearchOpen]);

  const pendingFixesCount = fixes.filter((f) => f.status === "awaiting-review").length;
  const getLiveBadge = (href: string): number | undefined => {
    if (href === "/app/investigations") return selectedRepo.openIssues || undefined;
    if (href === "/app/security") return selectedRepo.securityFindings || undefined;
    if (href === "/app/fix-studio") return pendingFixesCount || undefined;
    return undefined;
  };

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    repository: true,
    intelligence: true,
    engineering: true,
    system: true,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
        setGlobalSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setGlobalSearchOpen]);

  const actionableNotifications = notifications.filter((n) => !n.id.startsWith("notif-scan-"));
  const unreadCount = actionableNotifications.filter((n) => !n.read).length;

  const isActive = (href: string) =>
    href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pages = NAV_GROUPS.flatMap((g) => g.items).filter(
      (i) => !q || i.label.toLowerCase().includes(q)
    );
    const invPool = liveInvs;
    const secPool = liveSecs;
    const depPool = liveDeps;
    const memPool = liveMems;

    const invs = invPool.filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.file.toLowerCase().includes(q)
    ).slice(0, 3);
    const secs = secPool.filter(
      (s) =>
        q &&
        (s.title.toLowerCase().includes(q) || s.file.toLowerCase().includes(q))
    ).slice(0, 3);
    const deps = depPool.filter(
      (d) => q && d.name.toLowerCase().includes(q)
    ).slice(0, 3);
    const mems = memPool.filter(
      (m) => q && m.title.toLowerCase().includes(q)
    ).slice(0, 2);
    return { pages: pages.slice(0, q ? 6 : 5), invs, secs, deps, mems };
  }, [searchQuery, isLive, liveInvs, liveSecs, liveDeps, liveMems]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-forest text-blush">
      {/* Brand header — collapse / expand ALWAYS lives at the top */}
      <div
        className={cn(
          "shrink-0 border-b border-forest-line flex items-center",
          sidebarCollapsed && !isMobile
            ? "flex-col justify-center gap-2 py-3 px-2"
            : "h-[60px] justify-between px-4"
        )}
      >
        <Link href="/" onClick={() => setMobileMenuOpen(false)} aria-label="TraceRoot home">
          <TraceRootLogo tone="light" compact={sidebarCollapsed && !isMobile} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="text-rose hover:text-gold p-1 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        ) : sidebarCollapsed ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="w-10 h-7 flex items-center justify-center rounded-[4px] border border-forest-line text-rose/80 hover:text-gold hover:border-gold/55 hover:bg-forest-soft transition-colors cursor-pointer"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="w-7 h-7 flex items-center justify-center rounded-[4px] text-rose/75 hover:text-gold hover:bg-forest-soft transition-colors cursor-pointer"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Groups */}
      <nav
        className={cn(
          "flex-1 overflow-y-auto forest-scroll py-3 space-y-3.5",
          sidebarCollapsed && !isMobile ? "px-2" : "px-2.5 space-y-5 py-4"
        )}
        aria-label="Workspace navigation"
      >
        {NAV_GROUPS.map((group, groupIdx) => {
          const open = openGroups[group.id] ?? true;
          return (
            <div key={group.id}>
              {!(sidebarCollapsed && !isMobile) ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 mb-1.5 font-mono text-[10px] tracking-[0.12em] text-rose/55 hover:text-rose cursor-pointer"
                >
                  <span>{group.label}</span>
                  {open ? (
                    <ChevronDown className="w-3 h-3" strokeWidth={1.5} />
                  ) : (
                    <ChevronRight className="w-3 h-3" strokeWidth={1.5} />
                  )}
                </button>
              ) : (
                groupIdx > 0 && (
                  <div className="h-px bg-forest-line mx-3 mb-2.5" aria-hidden="true" />
                )
              )}
              {(open || (sidebarCollapsed && !isMobile)) && (
                <div className={cn(sidebarCollapsed && !isMobile ? "space-y-1.5" : "space-y-0.5")}>
                  {group.items.map((item) => (
                    <NavigationItem
                      key={item.href}
                      href={item.href}
                      label={item.label}
                      icon={item.icon}
                      badge={getLiveBadge(item.href)}
                      active={isActive(item.href)}
                      collapsed={sidebarCollapsed && !isMobile}
                      onClick={() => setMobileMenuOpen(false)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-blush-paper text-forest">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 border-r border-forest-line sticky top-0 h-screen transition-all duration-200 z-30",
          sidebarCollapsed ? "w-[72px]" : "w-[248px]"
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-forest-deep/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full border-r border-forest-line z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top header */}
        <header className="sticky top-0 z-20 h-[60px] bg-blush-paper border-b border-blush-line px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-[3px] border border-forest/20 text-forest cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {/* Repository selector */}
            <div className="flex items-center gap-1.5 min-w-0">
              <FolderGit2 className="w-3.5 h-3.5 text-forest/65 shrink-0 hidden sm:block" strokeWidth={1.5} />
              <select
                value={selectedRepoId}
                onChange={(e) => setSelectedRepoId(e.target.value)}
                aria-label="Current repository"
                className="h-8 pl-2 pr-6 rounded-[3px] bg-blush-light border border-forest/20 text-[12.5px] font-mono text-forest max-w-[190px] sm:max-w-[240px] truncate focus:border-forest focus:outline-none cursor-pointer"
              >
                {repositories.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.fullName}
                  </option>
                ))}
              </select>
            </div>

            {/* Branch selector */}
            <div className="hidden md:flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-forest/60 shrink-0" strokeWidth={1.5} />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                aria-label="Current branch"
                className="h-8 pl-2 pr-6 rounded-[3px] bg-blush-light border border-forest/20 text-[12px] font-mono text-forest focus:border-forest focus:outline-none cursor-pointer"
              >
                {selectedRepo.branches.map((branch) => (
                  <option key={branch} value={branch}>
                    {branch}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Global search trigger */}
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="h-8 px-2.5 md:px-3 rounded-[3px] border border-forest/20 bg-blush-light hover:border-forest/45 text-forest/75 text-[12px] flex items-center gap-2 cursor-pointer"
              aria-label="Global search"
            >
              <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Search</span>
              <span className="hidden md:inline font-mono text-[10px] px-1 border border-forest/20 rounded-[2px]">
                ⌘K
              </span>
            </button>

            {/* Notifications popover */}
            <div className="relative">
              {(notifOpen || profileOpen) && (
                <div
                  className="fixed inset-0 z-30"
                  aria-hidden="true"
                  onClick={() => {
                    setNotifOpen(false);
                    setProfileOpen(false);
                  }}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative h-8 w-8 rounded-[3px] border border-forest/20 bg-blush-light hover:border-forest/45 flex items-center justify-center text-forest cursor-pointer z-40"
                aria-label={`Notifications (${unreadCount} unread actionable findings)`}
              >
                <Bell className="w-4 h-4" strokeWidth={1.5} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-forest text-blush font-mono text-[9.5px] leading-none flex items-center justify-center border border-gold">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[4px] bg-blush-paper border border-forest/30 z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-blush-line bg-blush-soft space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-forest">
                        Notifications ({actionableNotifications.length})
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="font-mono text-[10.5px] underline underline-offset-2 text-forest/75 hover:text-forest cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>
                    <p className="font-mono text-[10.5px] text-forest/65">
                      {selectedRepo.openIssues} issues · {selectedRepo.securityFindings} security · {pendingFixesCount} pending {pendingFixesCount === 1 ? "fix" : "fixes"}
                    </p>
                  </div>
                  <div className="divide-y divide-blush-line max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-[12.5px] text-forest/65">
                        No notifications for this repository.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            router.push(n.href);
                          }}
                          className={cn(
                            "w-full text-left px-3.5 py-3 hover:bg-blush-soft/70 transition-colors cursor-pointer",
                            !n.read && !n.id.startsWith("notif-scan-") && "bg-blush-soft/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <SeverityIndicator severity={n.severity} />
                            <span className="font-mono text-[10px] text-forest/60">
                              {formatShortDate(n.timestamp)}
                            </span>
                          </div>
                          <p className="text-[12.5px] font-medium text-forest">{n.title}</p>
                          <p className="text-[11.5px] text-forest/70 mt-0.5 leading-snug">
                            {n.detail}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="px-3.5 py-2 border-t border-blush-line bg-blush-light flex items-center justify-between">
                    <Link
                      href="/app/investigations"
                      onClick={() => setNotifOpen(false)}
                      className="font-mono text-[10.5px] text-forest hover:underline underline-offset-2"
                    >
                      All investigations ({selectedRepo.openIssues}) →
                    </Link>
                    <Link
                      href="/app/security"
                      onClick={() => setNotifOpen(false)}
                      className="font-mono text-[10.5px] text-forest/75 hover:text-forest hover:underline underline-offset-2"
                    >
                      Security ({selectedRepo.securityFindings})
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* User profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="h-8 px-2 rounded-[3px] border border-forest/20 bg-forest text-blush font-mono text-[11px] flex items-center gap-2 cursor-pointer"
                aria-label="User menu"
              >
                <span className="w-4 h-4 rounded-full bg-gold text-forest font-semibold flex items-center justify-center text-[10px]">
                  {authUser ? (authUser.name || authUser.login).charAt(0).toUpperCase() : "G"}
                </span>
                <span className="hidden md:inline max-w-[120px] truncate">
                  {authUser ? authUser.login : "Guest"}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-[4px] bg-blush-paper border border-forest/30 z-40 overflow-hidden text-[12.5px]">
                  <div className="px-3.5 py-3 border-b border-blush-line bg-blush-soft">
                    <p className="font-medium text-forest truncate">
                      {authUser ? authUser.name || authUser.login : "Guest Session"}
                    </p>
                    <p className="font-mono text-[10.5px] text-forest/65 truncate">
                      {authUser ? authUser.email || `@${authUser.login}` : "Not signed in to GitHub"}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/app/settings"
                      onClick={() => setProfileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-[2px] hover:bg-blush-soft text-forest"
                    >
                      Workspace settings
                    </Link>
                    <Link
                      href="/onboarding"
                      onClick={() => setProfileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-[2px] hover:bg-blush-soft text-forest"
                    >
                      {authUser ? "Scan another repository" : "Connect GitHub"}
                    </Link>
                    <Link
                      href="/"
                      onClick={() => setProfileOpen(false)}
                      className="block px-2.5 py-1.5 rounded-[2px] hover:bg-blush-soft text-forest"
                    >
                      Public landing page
                    </Link>
                    {authUser && (
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileOpen(false);
                          await logout();
                          router.push("/sign-in");
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-blush-soft text-forest border-t border-blush-line mt-1 pt-2 cursor-pointer"
                      >
                        Sign out
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-[1440px] w-full mx-auto">
          {!backendChecked ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
              <Loader2 className="w-6 h-6 text-forest animate-spin mb-3" strokeWidth={1.6} />
              <h1 className="font-serif text-[26px] text-forest">Connecting to TraceRoot…</h1>
              <p className="text-[13.5px] text-forest/70 mt-1.5 max-w-md">
                Checking your live backend status. Hosted free-tier servers can take 20–45 seconds to wake up.
              </p>
            </div>
          ) : !backendHealth ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
              <h1 className="font-serif text-[28px] text-forest">Backend unavailable</h1>
              <p className="text-[13.5px] text-forest/75 mt-2 max-w-md leading-relaxed">
                TraceRoot doesn&apos;t show made-up demo data when the backend can&apos;t be reached. Wait a moment for the server to wake up and retry.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button variant="gold" size="md" onClick={() => refreshBackendStatus()}>
                  <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
                  Retry connection
                </Button>
                <Link href="/">
                  <Button variant="outline-dark" size="md">Back to home</Button>
                </Link>
              </div>
            </div>
          ) : !hasRepo ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
              <h1 className="font-serif text-[30px] text-forest">No repository connected yet</h1>
              <p className="text-[14px] text-forest/75 mt-2 max-w-md leading-relaxed">
                Sign in with GitHub or scan any public GitHub repository to load real code intelligence, architecture graphs, and findings.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {authUser ? (
                  <Link href="/onboarding">
                    <Button variant="forest" size="lg">
                      <Github className="w-4 h-4" strokeWidth={1.6} />
                      Select a GitHub repository
                    </Button>
                  </Link>
                ) : (
                  <Button
                    variant="forest"
                    size="lg"
                    onClick={async () => {
                      const res = await traceRootApi.startGitHubOAuth();
                      if (res.ok && res.data?.redirectUrl) {
                        window.location.href = res.data.redirectUrl;
                      } else {
                        router.push("/sign-in");
                      }
                    }}
                  >
                    <Github className="w-4 h-4" strokeWidth={1.6} />
                    Continue with GitHub
                  </Button>
                )}
                <Link href="/onboarding?mode=public">
                  <Button variant="gold" size="lg">
                    <Globe className="w-4 h-4" strokeWidth={1.6} />
                    Scan a Public Repository
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Global Search Modal */}
      {globalSearchOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center pt-[10vh] px-4 bg-forest-deep/65"
          onClick={() => setGlobalSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-[4px] bg-blush-paper border border-forest/40 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 border-b border-blush-line bg-blush-light">
              <Search className="w-4 h-4 text-forest/65" strokeWidth={1.5} />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages, investigations, security findings, dependencies..."
                className="flex-1 h-12 bg-transparent text-[13.5px] text-forest focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setGlobalSearchOpen(false)}
                className="font-mono text-[10.5px] text-forest/60 px-1.5 py-0.5 border border-forest/20 rounded-[2px] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[420px] overflow-y-auto p-2 space-y-3">
              {searchResults.pages.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-forest/55">
                    Workspace Modules
                  </p>
                  {searchResults.pages.map((p) => (
                    <button
                      key={p.href}
                      type="button"
                      onClick={() => {
                        setGlobalSearchOpen(false);
                        router.push(p.href);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[3px] hover:bg-blush-soft text-left text-[13px] text-forest cursor-pointer"
                    >
                      {p.icon}
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.invs.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-forest/55">
                    Investigations
                  </p>
                  {searchResults.invs.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setGlobalSearchOpen(false);
                        router.push(`/app/investigations/${inv.id}`);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[3px] hover:bg-blush-soft text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] text-forest truncate">{inv.title}</p>
                        <p className="font-mono text-[10.5px] text-forest/60 truncate">{inv.file}</p>
                      </div>
                      <SeverityIndicator severity={inv.severity} />
                    </button>
                  ))}
                </div>
              )}

              {searchResults.secs.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-forest/55">
                    Security Findings
                  </p>
                  {searchResults.secs.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setGlobalSearchOpen(false);
                        router.push("/app/security");
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[3px] hover:bg-blush-soft text-left cursor-pointer"
                    >
                      <span className="text-[13px] text-forest truncate">{s.title}</span>
                      <Badge tone="outline-dark">{s.tool}</Badge>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.deps.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-forest/55">
                    Dependencies
                  </p>
                  {searchResults.deps.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setGlobalSearchOpen(false);
                        router.push("/app/dependencies");
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-[3px] hover:bg-blush-soft text-left cursor-pointer"
                    >
                      <span className="font-mono text-[12.5px] text-forest">{d.name}</span>
                      <span className="font-mono text-[11px] text-forest/65">{d.currentVersion} → {d.latestVersion}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.mems.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-forest/55">
                    Engineering Memory
                  </p>
                  {searchResults.mems.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setGlobalSearchOpen(false);
                        router.push("/app/memory");
                      }}
                      className="w-full px-2.5 py-2 rounded-[3px] hover:bg-blush-soft text-left text-[13px] text-forest cursor-pointer"
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
