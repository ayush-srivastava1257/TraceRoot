"use client";

import React from "react";
import Link from "next/link";
import { Github, Lock, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { traceRootApi } from "@/services/api";
import { Badge, Button, Panel } from "@/components/ui/primitives";
import { DemoBanner } from "@/components/ui/data-components";

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div>
        <p className="text-[13.5px] font-medium text-forest">{label}</p>
        <p className="text-[12.5px] text-forest/70 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full border shrink-0 transition-colors cursor-pointer ${
          checked ? "bg-forest border-forest" : "bg-blush-soft border-forest/30"
        }`}
      >
        <span
          className={`absolute top-0.5 w-4.5 h-4.5 rounded-full transition-transform ${
            checked ? "translate-x-[22px] bg-gold" : "translate-x-0.5 bg-forest/55"
          }`}
        />
      </button>
    </div>
  );
}

function EnforcedPolicyRow({
  label,
  description,
}: {
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div>
        <p className="text-[13.5px] font-medium text-forest">{label}</p>
        <p className="text-[12.5px] text-forest/70 mt-0.5">{description}</p>
      </div>
      <Badge tone="forest" className="shrink-0 mt-0.5">
        <Lock className="w-3 h-3" strokeWidth={1.6} />
        ENFORCED
      </Badge>
    </div>
  );
}

export default function SettingsPage() {
  const {
    settings,
    updateSettings,
    backendHealth,
    authUser,
    refreshBackendStatus,
    logout,
    pushToast,
  } = useApp();

  const handleCheckBackend = async () => {
    await refreshBackendStatus();
    pushToast(
      backendHealth ? "Connection verified" : "Service unreachable",
      backendHealth
        ? "Your TraceRoot API connection is active."
        : "Falling back to offline preview until the API is reachable."
    );
  };

  const handleGitHubAuth = async () => {
    const res = await traceRootApi.startGitHubOAuth();
    if (!res.ok) {
      pushToast("GitHub sign-in unavailable", res.error ?? "OAuth is not configured on this server.");
      return;
    }
    if (res.data?.redirectUrl) {
      window.location.href = res.data.redirectUrl;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <DemoBanner compact />

      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-forest/60">
          System
        </p>
        <h1 className="font-serif font-normal text-[32px] leading-tight text-forest mt-1">
          Settings
        </h1>
        <p className="text-[13.5px] text-forest/75 mt-1">
          Manage your connected GitHub account, workspace preferences, and view platform safety guarantees.
        </p>
      </div>

      {/* Connected GitHub Account */}
      <Panel surface="forest" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Github className="w-4 h-4 text-gold" strokeWidth={1.6} />
              <h2 className="font-serif text-[21px] text-blush">GitHub Account</h2>
              <Badge tone={authUser ? "gold-solid" : "outline-light"}>
                {authUser ? "CONNECTED" : "NOT SIGNED IN"}
              </Badge>
            </div>
            <p className="text-[13px] text-rose/85 max-w-xl">
              {authUser
                ? `Signed in as ${authUser.name || authUser.login} (@${authUser.login}). Your access token is encrypted server-side and never exposed to the browser.`
                : "Sign in with GitHub to browse your private repositories, view pull requests, and authorize draft PRs from Fix Studio."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {authUser ? (
              <>
                <Link href="/onboarding">
                  <Button variant="gold" size="sm">Scan repository</Button>
                </Link>
                <Button
                  variant="outline-light"
                  size="sm"
                  onClick={async () => {
                    await logout();
                    pushToast("Signed out", "Your GitHub session has been disconnected.");
                  }}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button variant="gold" size="sm" onClick={handleGitHubAuth}>
                Sign in with GitHub
              </Button>
            )}
          </div>
        </div>
      </Panel>

      {/* Enforced Platform Safety Policies (read-only for every user) */}
      <Panel surface="blush-paper" padding="lg" className="space-y-1 divide-y divide-blush-line">
        <div className="pb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-forest" strokeWidth={1.5} />
          <h2 className="font-serif text-[21px] text-forest">Platform Safety Guarantees</h2>
        </div>
        <EnforcedPolicyRow
          label="Human approval required for pull requests"
          description="TraceRoot never creates, modifies, or merges GitHub pull requests without explicit confirmation."
        />
        <EnforcedPolicyRow
          label="Isolated execution sandboxing"
          description="Untrusted repository tests are only executed inside isolated containers — never directly on the host server."
        />
        <EnforcedPolicyRow
          label="Server-side encrypted credentials"
          description="GitHub OAuth tokens are encrypted at rest and stored behind HttpOnly session cookies."
        />
      </Panel>

      {/* User Workspace Preferences (persisted in localStorage per browser) */}
      <Panel surface="blush-paper" padding="lg" className="space-y-4">
        <div>
          <h2 className="font-serif text-[21px] text-forest">Analysis Preferences</h2>
          <p className="text-[12.5px] text-forest/70 mt-0.5">
            Saved locally in your browser for future visits.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-[10.5px] uppercase tracking-[0.07em] text-forest/65 mb-1.5">
              Default analysis profile
            </label>
            <select
              value={settings.aiModel}
              onChange={(e) => updateSettings({ aiModel: e.target.value })}
              className="w-full h-10 px-3 rounded-[3px] bg-blush-light border border-forest/25 text-[13px] text-forest focus:outline-none"
            >
              <option>TraceRoot Orchestrator (Hybrid)</option>
              <option>Deterministic Static Tools Only</option>
              <option>Deep Investigation Profile</option>
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10.5px] uppercase tracking-[0.07em] text-forest/65 mb-1.5">
              Server Status
            </label>
            <div className="h-10 px-3 rounded-[3px] bg-blush-soft border border-blush-line flex items-center justify-between gap-2 text-[12px] font-mono text-forest">
              <span>{backendHealth ? "Connected" : "Offline"}</span>
              <button
                type="button"
                onClick={handleCheckBackend}
                className="underline underline-offset-2 text-forest/75 hover:text-forest cursor-pointer"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </Panel>

      {/* Notification Preferences */}
      <Panel surface="blush-paper" padding="lg" className="space-y-1 divide-y divide-blush-line">
        <div className="pb-3">
          <h2 className="font-serif text-[21px] text-forest">Notifications</h2>
        </div>
        <ToggleRow
          label="Alert on critical root cause findings"
          description="Highlight newly traced critical bugs and security risks inside your workspace."
          checked={settings.notifyOnCritical}
          onChange={(v) => updateSettings({ notifyOnCritical: v })}
        />
        <ToggleRow
          label="Alert on CI/CD workflow failures"
          description="Surface failing GitHub Actions workflows with suspected files."
          checked={settings.notifyOnCiFailure}
          onChange={(v) => updateSettings({ notifyOnCiFailure: v })}
        />
        <ToggleRow
          label="Weekly engineering health digest"
          description="Summary of technical debt trend, resolved issues, and dependency advisories."
          checked={settings.weeklyDigest}
          onChange={(v) => updateSettings({ weeklyDigest: v })}
        />
      </Panel>

      {/* Compact public-safe capability status strip */}
      {backendHealth && (
        <Panel surface="blush-soft" padding="md">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/60 mb-2.5">
            Instance Capabilities
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge tone="outline-dark">
              OAuth: {backendHealth.github_oauth_configured ? "Enabled" : "Disabled"}
            </Badge>
            <Badge tone="outline-dark">
              Orchestrator: {backendHealth.langgraph_available ? "LangGraph" : "Sequential"}
            </Badge>
            <Badge tone="outline-dark">
              Sandbox: {backendHealth.docker_sandbox_available ? "Docker Ready" : "Not Available"}
            </Badge>
            <Badge tone="outline-dark">
              AI Summaries: {backendHealth.llm_configured ? backendHealth.llm_provider : "Static Mode"}
            </Badge>
          </div>
        </Panel>
      )}

      <div className="flex justify-end">
        <Button
          variant="gold"
          onClick={() => pushToast("Preferences saved", "Your workspace preferences are saved in this browser.")}
        >
          Save preferences
        </Button>
      </div>
    </div>
  );
}
