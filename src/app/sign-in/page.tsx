"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Github, Globe, Lock, ArrowRight } from "lucide-react";
import { TraceRootLogo } from "@/components/brand/logo";
import { RootTree } from "@/components/brand/root-tree";
import { useApp } from "@/components/providers/app-provider";
import { Badge, Button, Panel } from "@/components/ui/primitives";
import { traceRootApi } from "@/services/api";

export default function SignInPage() {
  const router = useRouter();
  const { backendHealth, authUser } = useApp();
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleGitHubClick = async () => {
    const res = await traceRootApi.startGitHubOAuth();
    if (!res.ok) {
      setNotice(
        res.error ||
          "GitHub OAuth backend is not connected yet. Use Scan a Public Repository to continue."
      );
      return;
    }
    if (res.data?.redirectUrl) {
      window.location.href = res.data.redirectUrl;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/onboarding");
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-forest text-blush">
      {/* Left botanical field — pixel-locked 64% horizon matching the landing page */}
      <div className="hidden lg:block lg:col-span-6 relative h-screen sticky top-0 overflow-hidden border-r border-forest-line">
        {/* Flat Forest + Blush fields — 58% split gives generous root & caption clearance */}
        <div className="absolute inset-0 flex flex-col pointer-events-none" aria-hidden="true">
          <div className="h-[58%] bg-forest" />
          <div className="flex-1 bg-blush" />
        </div>
        {/* Crisp 3px antique gold horizon line tucked behind the trunk base */}
        <div
          className="pointer-events-none absolute left-0 right-0 z-[5] h-[3px] bg-gold"
          style={{ top: "58%", transform: "translateY(-50%)" }}
          aria-hidden="true"
        />

        {/* Logo pinned top-left */}
        <div className="absolute top-8 left-10 z-20">
          <Link href="/">
            <TraceRootLogo tone="light" />
          </Link>
        </div>

        {/* Full square tree scaled cleanly so roots stay well above bottom caption */}
        <div
          className="pointer-events-none absolute left-1/2 z-10"
          style={{
            width: "min(76vh, 42vw)",
            height: "min(76vh, 42vw)",
            top: "calc(58% - 0.64 * min(76vh, 42vw))",
            transform: "translateX(-50%)",
          }}
        >
          <RootTree
            groundRatio={0.64}
            seed={4219}
            density="full"
            animate={false}
            className="h-full w-full"
          />
        </div>

        {/* Calm caption pinned cleanly below roots inside Blush field */}
        <div className="absolute bottom-7 left-10 right-10 z-20 text-forest max-w-md">
          <p className="font-serif text-[20px] leading-snug">
            Understand before modifying. Verify before shipping.
          </p>
          <p className="text-[12px] text-forest/75 mt-1">
            GitHub credentials stay server-side; pull requests always wait for human sign-off.
          </p>
        </div>
      </div>

      {/* Right auth surface */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 md:p-14 bg-blush-paper text-forest">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] text-forest/75 hover:text-forest transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            Back to home
          </Link>
          <Badge tone={authUser ? "gold-solid" : backendHealth?.github_oauth_configured ? "forest" : "outline-dark"}>
            {authUser
              ? `@${authUser.login.toUpperCase()}`
              : backendHealth?.github_oauth_configured
              ? "GITHUB OAUTH READY"
              : "DEMO PREVIEW"}
          </Badge>
        </div>

        <div className="max-w-md w-full mx-auto my-12">
          <div className="lg:hidden mb-8">
            <TraceRootLogo tone="dark" />
          </div>
          <h1 className="font-serif font-normal text-[34px] leading-tight text-forest">
            Sign in to TraceRoot
          </h1>
          <p className="text-[14px] text-forest/75 mt-2">
            {authUser
              ? `Signed in as @${authUser.login}. Open your workspace or scan another GitHub repository.`
              : "Connect your GitHub workspace or scan any public GitHub repository."}
          </p>

          <div className="mt-7 space-y-3">
            {authUser ? (
              <>
                <Link href="/app" className="block">
                  <Button type="button" variant="gold" size="lg" className="w-full">
                    Open Workspace (@{authUser.login})
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </Button>
                </Link>
                <Link href="/onboarding" className="block">
                  <Button type="button" variant="forest" size="lg" className="w-full">
                    <Github className="w-4 h-4" strokeWidth={1.6} />
                    Scan a GitHub Repository
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="forest"
                  size="lg"
                  className="w-full"
                  onClick={handleGitHubClick}
                >
                  <Github className="w-4 h-4" strokeWidth={1.6} />
                  Continue with GitHub
                </Button>
                <Link href="/onboarding?mode=public" className="block">
                  <Button type="button" variant="gold" size="lg" className="w-full">
                    <Globe className="w-4 h-4" strokeWidth={1.6} />
                    Scan a Public Repository
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </Button>
                </Link>
              </>
            )}
          </div>

          {notice && (
            <Panel surface="blush-soft" padding="sm" className="mt-4 border-forest/35">
              <p className="text-[12.5px] text-forest leading-relaxed">{notice}</p>
            </Panel>
          )}

          <div className="relative my-7 flex items-center gap-3">
            <div className="h-px flex-1 bg-blush-line" />
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/55">
              or continue to onboarding
            </span>
            <div className="h-px flex-1 bg-blush-line" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block font-mono text-[11px] uppercase tracking-[0.06em] text-forest/75 mb-1.5"
              >
                Work email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3.5 rounded-[3px] bg-blush-light border border-forest/25 text-forest text-[13.5px] focus:border-forest focus:outline-none"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block font-mono text-[11px] uppercase tracking-[0.06em] text-forest/75 mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                defaultValue="demo-preview"
                className="w-full h-10 px-3.5 rounded-[3px] bg-blush-light border border-forest/25 text-forest text-[13.5px] focus:border-forest focus:outline-none"
              />
            </div>
            <Button type="submit" variant="outline-dark" size="lg" className="w-full">
              Continue to onboarding
            </Button>
          </form>

          <p className="mt-6 flex items-center gap-2 text-[11.5px] text-forest/65">
            <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
            {backendHealth?.github_oauth_configured
              ? "GitHub OAuth tokens are encrypted server-side behind HttpOnly session cookies."
              : "Local preview mode — connect GitHub OAuth in backend/.env for private repo access."}
          </p>
        </div>

        <p className="text-[12px] text-forest/60">
          Need to configure a repository?{" "}
          <Link href="/onboarding" className="underline underline-offset-4 text-forest">
            Start onboarding flow
          </Link>
        </p>
      </div>
    </div>
  );
}
