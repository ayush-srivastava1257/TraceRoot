"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import type {
  ConnectionMode,
  FixPatch,
  NotificationItem,
  Repository,
} from "@/types/traceroot";
import {
  traceRootApi,
  type AuthUser,
  type BackendHealth,
} from "@/services/api";

const EMPTY_REPO: Repository = {
  id: "",
  name: "",
  owner: "",
  fullName: "",
  description: "",
  language: "",
  defaultBranch: "main",
  branches: ["main"],
  visibility: "public",
  lastUpdated: "",
  lastScanAt: "",
  healthScore: 0,
  healthBreakdown: {
    codeQuality: 0,
    security: 0,
    dependencies: 0,
    maintainability: 0,
    testCoverage: 0,
  },
  openIssues: 0,
  securityFindings: 0,
  techDebtHours: 0,
  filesCount: 0,
  linesOfCode: 0,
  testCoverage: 0,
  scanHistory: [],
  mode: "connected",
};

export interface ToastItem {
  id: string;
  title: string;
  detail?: string;
}

interface AppContextValue {
  mode: ConnectionMode;
  backendChecked: boolean;
  hasRepo: boolean;
  backendHealth: BackendHealth | null;
  authUser: AuthUser | null;
  refreshBackendStatus: (preferredRepoId?: string) => Promise<void>;
  logout: () => Promise<void>;
  repositories: Repository[];
  selectedRepoId: string;
  selectedRepo: Repository;
  selectedBranch: string;
  setSelectedRepoId: (id: string) => void;
  setSelectedBranch: (branch: string) => void;
  fixes: FixPatch[];
  updateFixStatus: (id: string, status: FixPatch["status"], prNumber?: number) => void;
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  toasts: ToastItem[];
  pushToast: (title: string, detail?: string) => void;
  dismissToast: (id: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  globalSearchOpen: boolean;
  setGlobalSearchOpen: (v: boolean) => void;
  settings: {
    aiModel: string;
    requireApprovalForPr: boolean;
    dockerIsolation: boolean;
    notifyOnCritical: boolean;
    notifyOnCiFailure: boolean;
    weeklyDigest: boolean;
    readOnlyGithubScope: boolean;
  };
  updateSettings: (partial: Partial<AppContextValue["settings"]>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [backendChecked, setBackendChecked] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoIdState] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("main");
  const [fixes, setFixes] = useState<FixPatch[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [settings, setSettings] = useState({
    aiModel: "TraceRoot Orchestrator (Hybrid)",
    requireApprovalForPr: true,
    dockerIsolation: true,
    notifyOnCritical: true,
    notifyOnCiFailure: true,
    weeklyDigest: false,
    readOnlyGithubScope: true,
  });

  // Load persisted user preferences from localStorage safely on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("traceroot_preferences_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setSettings((prev) => ({
            ...prev,
            aiModel: typeof parsed.aiModel === "string" ? parsed.aiModel : prev.aiModel,
            notifyOnCritical: typeof parsed.notifyOnCritical === "boolean" ? parsed.notifyOnCritical : prev.notifyOnCritical,
            notifyOnCiFailure: typeof parsed.notifyOnCiFailure === "boolean" ? parsed.notifyOnCiFailure : prev.notifyOnCiFailure,
            weeklyDigest: typeof parsed.weeklyDigest === "boolean" ? parsed.weeklyDigest : prev.weeklyDigest,
            // Safety invariants remain enforced server-side
            requireApprovalForPr: true,
            dockerIsolation: true,
            readOnlyGithubScope: true,
          }));
        }
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const refreshBackendStatus = useCallback(async (preferredRepoId?: string) => {
    const health = await traceRootApi.checkHealth();
    setBackendHealth(health);
    if (health) {
      const me = await traceRootApi.getAuthMe();
      setAuthUser(me.user);
      const repoRes = await traceRootApi.listRepositories();
      if (repoRes.ok && repoRes.data) {
        setRepositories(repoRes.data);
        if (repoRes.data.length > 0) {
          const preferred = preferredRepoId
            ? repoRes.data.find((r) => r.id === preferredRepoId)
            : undefined;
          if (preferred) {
            setSelectedRepoIdState(preferred.id);
            setSelectedBranch(preferred.defaultBranch);
            const fixRes = await traceRootApi.listFixPatches(preferred.id);
            if (fixRes.ok && fixRes.data) setFixes(fixRes.data);
          } else {
            setSelectedRepoIdState((prev) => {
              const exists = repoRes.data!.some((r) => r.id === prev);
              if (exists) return prev;
              setSelectedBranch(repoRes.data![0].defaultBranch);
              return repoRes.data![0].id;
            });
          }
        }
      }
    } else {
      setAuthUser(null);
    }
    setBackendChecked(true);
  }, []);

  useEffect(() => {
    refreshBackendStatus();
  }, [refreshBackendStatus]);

  const logout = useCallback(async () => {
    await traceRootApi.logout();
    setAuthUser(null);
  }, []);

  const hasRepo = repositories.length > 0;
  const selectedRepo =
    repositories.find((r) => r.id === selectedRepoId) ?? repositories[0] ?? EMPTY_REPO;

  // Keep fixes & notifications synced live whenever the user switches repositories
  useEffect(() => {
    if (selectedRepo.id && backendHealth) {
      traceRootApi.listFixPatches(selectedRepo.id).then((res) => {
        if (res.ok && res.data) setFixes(res.data);
      });
      traceRootApi.getRepositoryNotifications(selectedRepo.id).then((rows: NotificationItem[]) => {
        let readIds: string[] = [];
        try {
          const saved = window.localStorage.getItem("traceroot_read_notifs_v1");
          if (saved) readIds = JSON.parse(saved);
        } catch {
          // ignore
        }
        const readSet = new Set(Array.isArray(readIds) ? readIds : []);
        setNotifications(
          (Array.isArray(rows) ? rows : []).map((n) => ({
            ...n,
            read: readSet.has(n.id),
          }))
        );
      });
    } else {
      setFixes([]);
      setNotifications([]);
    }
  }, [selectedRepo.id, backendHealth]);

  const setSelectedRepoId = useCallback(
    (id: string) => {
      setSelectedRepoIdState(id);
      const repo = repositories.find((r) => r.id === id);
      if (repo) setSelectedBranch(repo.defaultBranch);
    },
    [repositories]
  );

  const pushToast = useCallback((title: string, detail?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, detail }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateFixStatus = useCallback(
    (id: string, status: FixPatch["status"], prNumber?: number) => {
      setFixes((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status, prNumber: prNumber ?? f.prNumber } : f))
      );
    },
    []
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      try {
        window.localStorage.setItem("traceroot_read_notifs_v1", JSON.stringify(next.map((n) => n.id)));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      try {
        const readIds = next.filter((n) => n.read).map((n) => n.id);
        window.localStorage.setItem("traceroot_read_notifs_v1", JSON.stringify(readIds));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<AppContextValue["settings"]>) => {
    setSettings((prev) => {
      const next = {
        ...prev,
        ...partial,
        // Platform safety invariants are always enforced
        requireApprovalForPr: true,
        dockerIsolation: true,
        readOnlyGithubScope: true,
      };
      try {
        window.localStorage.setItem("traceroot_preferences_v1", JSON.stringify(next));
      } catch {
        // ignore storage access issues
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setGlobalSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AppContext.Provider
      value={{
        mode: "connected",
        backendChecked,
        hasRepo,
        backendHealth,
        authUser,
        refreshBackendStatus,
        logout,
        repositories,
        selectedRepoId,
        selectedRepo,
        selectedBranch,
        setSelectedRepoId,
        setSelectedBranch,
        fixes,
        updateFixStatus,
        notifications,
        markAllNotificationsRead,
        markNotificationRead,
        toasts,
        pushToast,
        dismissToast,
        sidebarCollapsed,
        setSidebarCollapsed,
        globalSearchOpen,
        setGlobalSearchOpen,
        settings,
        updateSettings,
      }}
    >
      {children}
      <div
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-forest text-blush border border-gold/60 rounded-[4px] px-4 py-3 flex items-start justify-between gap-3"
          >
            <div>
              <p className="text-[13px] font-medium text-blush">{toast.title}</p>
              {toast.detail && (
                <p className="text-[12px] text-rose mt-0.5 leading-snug">{toast.detail}</p>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-rose hover:text-gold font-mono text-[11px] cursor-pointer"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
