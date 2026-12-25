"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";
import { ChevronDown, ChevronRight, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CAPABILITY_CATEGORIES,
  PROBLEM_ITEMS,
  SOLUTION_PANELS,
  SPECIALIZED_AGENTS,
  TECHNOLOGY_NODES,
  WORKFLOW_STEPS,
} from "@/data/landing-data";
import { LandingNavbar } from "@/components/landing/navbar";
import { RootSpreadBackdrop, RootTree } from "@/components/brand/root-tree";
import { AgentEmblem, BotanicalMotif } from "@/components/brand/motifs";
import { TraceRootLogo } from "@/components/brand/logo";
import { Badge, Button, Panel } from "@/components/ui/primitives";

const HERO_STEPS = [
  {
    title: "Connect your repository",
    desc: "TraceRoot maps its files and dependencies.",
  },
  {
    title: "Trace the cause",
    desc: "Every finding comes with evidence.",
  },
  {
    title: "Approve the fix",
    desc: "Tested first, and a pull request opens only when you approve.",
  },
];

/* -------------------------------------------------------------------------- */
/*                     Scroll-linked descending gold root                     */
/* -------------------------------------------------------------------------- */

function WorkflowRootTimeline() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 75%", "end 65%"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });
  const lineScaleY = useTransform(smoothProgress, [0, 1], [0, 1]);
  const [activeIndex, setActiveIndex] = useState(0);

  React.useEffect(() => {
    return smoothProgress.on("change", (v) => {
      const idx = Math.min(
        WORKFLOW_STEPS.length - 1,
        Math.max(0, Math.floor(v * WORKFLOW_STEPS.length))
      );
      setActiveIndex(idx);
    });
  }, [smoothProgress]);

  return (
    <div ref={containerRef} className="relative mt-14 max-w-4xl mx-auto">
      {/* Unfilled root spine */}
      <div
        className="absolute left-5 md:left-1/2 md:-translate-x-1/2 top-0 bottom-0 w-[2px] bg-rose/20"
        aria-hidden="true"
      />
      {/* Gold-filled descending root spine */}
      <motion.div
        style={{ scaleY: lineScaleY, originY: 0 }}
        className="absolute left-5 md:left-1/2 md:-translate-x-1/2 top-0 bottom-0 w-[2px] bg-gold"
        aria-hidden="true"
      />

      <div className="space-y-10 md:space-y-12">
        {WORKFLOW_STEPS.map((step, idx) => {
          const isLeft = idx % 2 === 0;
          const isActive = idx <= activeIndex;
          return (
            <div
              key={step.number}
              className={cn(
                "relative pl-14 md:pl-0 md:grid md:grid-cols-2 md:gap-12 items-start"
              )}
            >
              {/* Branching root node marker */}
              <div
                className={cn(
                  "absolute left-5 md:left-1/2 -translate-x-1/2 top-1.5 w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 z-10",
                  isActive
                    ? "bg-gold border-forest ring-4 ring-gold/25"
                    : "bg-forest border-rose/45"
                )}
                aria-hidden="true"
              />
              {/* Tiny horizontal root connector on desktop */}
              <span
                className={cn(
                  "hidden md:block absolute top-[12px] h-px w-8 transition-colors duration-300",
                  isLeft ? "right-1/2 mr-1.5" : "left-1/2 ml-1.5",
                  isActive ? "bg-gold" : "bg-rose/25"
                )}
                aria-hidden="true"
              />

              <div
                className={cn(
                  isLeft ? "md:text-right md:pr-4" : "md:col-start-2 md:pl-4"
                )}
              >
                <div
                  className={cn(
                    "font-mono text-[11px] tracking-[0.12em] uppercase transition-colors",
                    isActive ? "text-gold" : "text-rose/65"
                  )}
                >
                  {step.number} — {step.title}
                </div>
                <h3 className="font-serif text-[21px] text-blush mt-1.5 leading-snug">
                  {step.summary}
                </h3>
                <p className="text-[13.5px] text-rose/85 mt-1.5 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Connected technology root network                    */
/* -------------------------------------------------------------------------- */

function TechnologyRootNetwork() {
  const tier1 = TECHNOLOGY_NODES.filter((t) => t.tier === 1);
  const tier2 = TECHNOLOGY_NODES.filter((t) => t.tier === 2);
  const tier3 = TECHNOLOGY_NODES.filter((t) => t.tier === 3);

  return (
    <div className="mt-14">
      {/* SVG branching root schematic */}
      <div className="hidden lg:block w-full max-w-5xl mx-auto mb-2" aria-hidden="true">
        <svg viewBox="0 0 1000 120" className="w-full h-[108px]" fill="none">
          <circle cx="500" cy="8" r="4.5" fill="#CDA45E" />
          <line x1="500" y1="8" x2="500" y2="34" stroke="#CDA45E" strokeWidth="1.5" />
          {/* Tier 1 roots */}
          <path d="M500 34 C 360 34, 210 46, 130 98" stroke="#192E1B" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M500 34 C 420 42, 385 58, 375 98" stroke="#192E1B" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M500 34 C 580 42, 615 58, 625 98" stroke="#192E1B" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M500 34 C 640 34, 790 46, 870 98" stroke="#192E1B" strokeOpacity="0.35" strokeWidth="1.2" />
          {[130, 375, 625, 870].map((x) => (
            <circle key={x} cx={x} cy="98" r="3.5" fill="#CDA45E" stroke="#192E1B" strokeWidth="1" />
          ))}
        </svg>
      </div>

      {/* Tier 1 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
        {tier1.map((tech) => (
          <div
            key={tech.name}
            className="border border-forest/22 bg-blush-paper rounded-[4px] px-4 py-4 flex flex-col gap-1 transition-all hover:border-forest hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-medium text-forest">{tech.name}</span>
              <span className="w-2 h-2 rounded-full bg-gold border border-forest shrink-0" />
            </div>
            <span className="text-[12px] text-forest/70">{tech.role}</span>
          </div>
        ))}
      </div>

      {/* Connecting stems */}
      <div className="hidden lg:flex justify-around max-w-4xl mx-auto h-8" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="w-px h-full bg-forest/25 relative">
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-forest" />
          </span>
        ))}
      </div>

      {/* Tier 2 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 max-w-5xl mx-auto mt-4 lg:mt-0">
        {tier2.map((tech) => (
          <div
            key={tech.name}
            className="border border-forest/20 bg-blush-soft rounded-[4px] px-3.5 py-3.5 flex flex-col gap-1 transition-all hover:border-forest hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12.5px] font-medium text-forest">{tech.name}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-forest shrink-0" />
            </div>
            <span className="text-[11.5px] text-forest/70">{tech.role}</span>
          </div>
        ))}
      </div>

      {/* Connecting stems */}
      <div className="hidden lg:flex justify-around max-w-4xl mx-auto h-8" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="w-px h-full bg-forest/22 relative">
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-gold border border-forest" />
          </span>
        ))}
      </div>

      {/* Tier 3 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 max-w-5xl mx-auto mt-4 lg:mt-0">
        {tier3.map((tech) => (
          <div
            key={tech.name}
            className="border border-forest/18 bg-blush-paper/80 rounded-[4px] px-3.5 py-3.5 flex flex-col gap-1 transition-all hover:border-forest hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12.5px] font-medium text-forest">{tech.name}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-gold border border-forest/80 shrink-0" />
            </div>
            <span className="text-[11.5px] text-forest/70">{tech.role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Landing Page                                */
/* -------------------------------------------------------------------------- */

export function LandingPage() {
  const [openCategory, setOpenCategory] = useState<string>(CAPABILITY_CATEGORIES[0].id);
  const [selectedAgentId, setSelectedAgentId] = useState<string>(SPECIALIZED_AGENTS[0].id);

  const selectedAgent =
    SPECIALIZED_AGENTS.find((a) => a.id === selectedAgentId) ?? SPECIALIZED_AGENTS[0];

  const groupedBranches = [
    { label: "Crown — Orchestration", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "crown") },
    { label: "Upper Left Bough", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "left-upper") },
    { label: "Upper Right Bough", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "right-upper") },
    { label: "Lower Left Bough", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "left-lower") },
    { label: "Lower Right Bough", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "right-lower") },
    { label: "Root Network — Context & Foresight", agents: SPECIALIZED_AGENTS.filter((a) => a.branch === "roots") },
  ];

  return (
    <div className="min-h-screen bg-forest text-blush">
      <LandingNavbar />

      {/* =================================================================== */}
      {/* B. HERO + GROUND LINE + BELOW-GROUND STEPS (matches reference)      */}
      {/* =================================================================== */}
      <section id="product" data-nav-tone="forest" className="relative overflow-hidden">
        {/* Top spacer seamlessly matching the sticky Forest navbar */}
        <div className="h-[74px] bg-forest" aria-hidden="true" />

        {/* Desktop composition matching traceroot-landing-gold.png — pixel-exact shared horizon */}
        <div className="hidden lg:block relative h-[820px] w-full">
          {/* Two flat color fields */}
          <div className="absolute inset-0 pointer-events-none flex flex-col" aria-hidden="true">
            <div data-nav-tone="forest" className="h-[64%] bg-forest" />
            <div data-nav-tone="blush" className="flex-1 bg-blush" />
          </div>
          {/* Crisp, thicker antique gold horizon line running edge-to-edge behind the trunk base */}
          <div
            className="pointer-events-none absolute left-0 right-0 z-[5] h-[3px] bg-gold"
            style={{ top: "64%", transform: "translateY(-50%)" }}
            aria-hidden="true"
          />

          <div className="relative h-full max-w-[1380px] mx-auto px-10 grid grid-cols-12 z-10">
            {/* Left column split at the exact same 64% horizon */}
            <div className="col-span-6 h-full flex flex-col z-10">
              {/* Above ground (Forest) */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-[64%] pr-6 flex flex-col justify-center"
              >
                <h1 className="font-serif font-normal text-blush text-[clamp(3.3rem,5vw,4.75rem)] leading-[1.03] tracking-[-0.02em]">
                  Understand
                  <br />
                  the code.
                  <br />
                  Trace the root.
                </h1>
                <p className="mt-7 max-w-[465px] text-[15.5px] leading-[1.68] text-blush/85 font-light">
                  Your AI engineering team that understands repositories, investigates software failures, detects vulnerabilities, and verifies fixes before they reach production.
                </p>
                <div className="mt-9 flex items-center gap-6">
                  <Link href="/onboarding">
                    <Button variant="gold" size="lg">
                      Start investigating
                    </Button>
                  </Link>
                  <a
                    href="#how-it-works"
                    className="text-[14px] text-blush/90 hover:text-gold transition-colors inline-flex items-center gap-1.5"
                  >
                    Explore the platform
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </a>
                </div>
              </motion.div>

              {/* Below ground (Blush) — generous calm breathing room */}
              <div className="flex-1 pr-8 py-10 flex flex-col justify-center">
                <h2 className="font-serif font-normal text-forest text-[30px] leading-tight tracking-[-0.015em]">
                  Every bug has a root.
                </h2>
                <div className="mt-5 space-y-4">
                  {HERO_STEPS.map((step) => (
                    <div key={step.title}>
                      <h3 className="text-[14.5px] font-medium text-forest leading-snug">
                        {step.title}
                      </h3>
                      <p className="text-[13px] text-forest/78 mt-0.5 leading-snug">
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right column: Tree spans exact 100% height (820px) so groundRatio=0.64 hits the gold line pixel-for-pixel */}
            <div className="col-span-6 relative h-full flex items-center justify-end overflow-visible">
              <div className="h-[820px] w-[820px] max-w-none shrink-0 relative lg:-mr-16 xl:-mr-8">
                <RootTree
                  groundRatio={0.64}
                  seed={4219}
                  density="full"
                  className="h-full w-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tablet & Mobile stacked composition: headline -> full tree -> steps */}
        <div className="lg:hidden">
          <div className="bg-forest px-6 pt-12 pb-8 text-left">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="font-serif font-normal text-blush text-[clamp(2.5rem,9vw,3.8rem)] leading-[1.05] tracking-[-0.02em]">
                Understand
                <br />
                the code.
                <br />
                Trace the root.
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-[1.65] text-blush/85 font-light">
                Your AI engineering team that understands repositories, investigates software failures, detects vulnerabilities, and verifies fixes before they reach production.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link href="/onboarding">
                  <Button variant="gold" size="lg">
                    Start investigating
                  </Button>
                </Link>
                <a
                  href="#how-it-works"
                  className="text-[14px] text-blush/90 hover:text-gold transition-colors inline-flex items-center gap-1.5 px-2"
                >
                  Explore the platform
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              </div>
            </motion.div>
          </div>

          {/* Scaled full tree with exact inline horizon */}
          <div className="relative w-full">
            <div className="absolute inset-0 flex flex-col pointer-events-none" aria-hidden="true">
              <div className="h-[64%] bg-forest" />
              <div className="flex-1 bg-blush" />
            </div>
            <div
              className="pointer-events-none absolute left-0 right-0 z-[5] h-[3px] bg-gold"
              style={{ top: "64%", transform: "translateY(-50%)" }}
              aria-hidden="true"
            />
            <div className="relative z-10 max-w-[540px] mx-auto px-3">
              <RootTree groundRatio={0.64} seed={4219} density="medium" className="w-full h-auto" />
            </div>
          </div>

          <div className="bg-blush text-forest px-6 py-10">
            <h2 className="font-serif font-normal text-[28px] leading-tight">
              Every bug has a root.
            </h2>
            <div className="mt-6 space-y-5">
              {HERO_STEPS.map((step) => (
                <div key={step.title} className="border-t border-blush-line pt-4">
                  <h3 className="text-[15px] font-medium text-forest">{step.title}</h3>
                  <p className="text-[13.5px] text-forest/78 mt-1">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* D. THE PROBLEM SECTION (Blush paper surface)                        */}
      {/* =================================================================== */}
      <section
        data-nav-tone="blush"
        className="botanical-paper-blush text-forest py-24 md:py-28"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-forest/60">
              The problem
            </p>
            <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
              Code is complex.
              <br />
              Debugging shouldn&apos;t be.
            </h2>
            <p className="text-[15px] leading-[1.7] text-forest/78 mt-4">
              Visible failures sit in the canopy of a codebase, while their causes hide quietly beneath the surface in shared assumptions, stale dependencies, and brittle boundaries.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12 mt-16 border-t border-blush-line pt-12">
            {PROBLEM_ITEMS.map((item) => (
              <div key={item.id} className="space-y-3.5">
                <BotanicalMotif motif={item.motif} tone="forest" />
                <h3 className="font-serif text-[20px] font-normal text-forest leading-snug">
                  {item.title}
                </h3>
                <p className="text-[13.5px] leading-[1.68] text-forest/78">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* E. THE TRACEROOT SOLUTION (Forest surface)                          */}
      {/* =================================================================== */}
      <section
        data-nav-tone="forest"
        className="bg-forest text-blush py-24 md:py-28 border-t border-gold/50"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold">
                The solution
              </p>
              <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
                Meet your autonomous engineering team.
              </h2>
            </div>
            <p className="text-[14.5px] text-rose/90 max-w-md leading-relaxed">
              Six tightly connected intelligence domains working together with deterministic static analyzers and human-in-the-loop approval gates.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mt-14">
            {SOLUTION_PANELS.map((panel) => (
              <Panel
                key={panel.id}
                surface="forest-deep"
                padding="lg"
                className="group hover:border-gold/60 hover:-translate-y-1 transition-all duration-200 flex flex-col gap-5"
              >
                <div className="flex items-start justify-between">
                  <BotanicalMotif motif={panel.motif} tone="blush" />
                  <span className="w-2 h-2 rounded-full bg-gold/40 group-hover:bg-gold transition-colors" />
                </div>
                <div>
                  <h3 className="font-serif text-[22px] font-normal text-blush">
                    {panel.title}
                  </h3>
                  <p className="text-[13.5px] text-rose/85 leading-[1.68] mt-2">
                    {panel.description}
                  </p>
                </div>
                <ul className="mt-auto pt-4 border-t border-forest-line space-y-2">
                  {panel.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2.5 text-[12.5px] text-blush/85">
                      <span className="w-1 h-1 rounded-full bg-gold mt-2 shrink-0" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* F. HOW IT WORKS — SCROLL-LINKED DESCENDING ROOT (Forest deep)       */}
      {/* =================================================================== */}
      <section
        id="how-it-works"
        data-nav-tone="forest"
        className="bg-forest-deep text-blush py-24 md:py-32 border-t border-forest-line"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="text-center max-w-2xl mx-auto">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold">
              How it works
            </p>
            <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
              From problem to verified fix.
            </h2>
            <p className="text-[14.5px] text-rose/85 mt-4 leading-relaxed">
              TraceRoot never edits blindly. Each step descends deeper with concrete evidence, culminating in a verified patch waiting for your approval.
            </p>
          </div>

          <WorkflowRootTimeline />
        </div>
      </section>

      {/* =================================================================== */}
      {/* G. SPECIALIZED AGENTS (Blush surface, arranged along branches)      */}
      {/* =================================================================== */}
      <section
        id="agents"
        data-nav-tone="blush"
        className="bg-blush text-forest py-24 md:py-28 border-t border-gold/60"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-forest/65">
                Specialized engineering roster
              </p>
              <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
                A team of specialized AI engineers.
              </h2>
              <p className="text-[14.5px] text-forest/80 mt-4 leading-relaxed">
                TraceRoot combines focused agent workflows with deterministic tools like Tree-sitter, Semgrep, Gitleaks, OSV-Scanner, and Pytest—not sixteen separate LLMs guessing in isolation.
              </p>
            </div>
            <div className="border border-forest/25 bg-blush-paper rounded-[4px] px-4 py-3 max-w-sm">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest/60">
                Selected role
              </div>
              <div className="flex items-center gap-2.5 mt-1.5">
                <AgentEmblem emblem={selectedAgent.emblem} tone="forest" />
                <div>
                  <p className="text-[14px] font-medium text-forest">{selectedAgent.name}</p>
                  <p className="text-[12px] text-forest/75">{selectedAgent.responsibility}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-14 space-y-8 relative">
            {/* Subtle vertical trunk stem connecting branch rows on desktop */}
            <div
              className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-px bg-forest/20"
              aria-hidden="true"
            />
            {groupedBranches.map((group) => (
              <div key={group.label} className="relative">
                <div className="flex items-center justify-center mb-4">
                  <span className="inline-flex items-center gap-2 px-3 py-1 bg-blush border border-forest/25 rounded-full font-mono text-[10.5px] uppercase tracking-[0.08em] text-forest">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold border border-forest" />
                    {group.label}
                  </span>
                </div>
                <div
                  className={cn(
                    "grid gap-3.5",
                    group.agents.length === 1
                      ? "max-w-md mx-auto"
                      : group.agents.length === 2
                      ? "sm:grid-cols-2 max-w-3xl mx-auto"
                      : "sm:grid-cols-2 lg:grid-cols-3"
                  )}
                >
                  {group.agents.map((agent) => {
                    const active = agent.id === selectedAgentId;
                    return (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => setSelectedAgentId(agent.id)}
                        className={cn(
                          "text-left p-4 rounded-[4px] border transition-all duration-150 cursor-pointer flex items-start gap-3",
                          active
                            ? "bg-forest text-blush border-forest"
                            : "bg-blush-paper text-forest border-forest/20 hover:border-forest/55"
                        )}
                      >
                        <AgentEmblem
                          emblem={agent.emblem}
                          tone={active ? "gold" : "forest"}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-medium truncate">
                              {agent.name}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[9.5px] px-1.5 py-0.5 rounded-[2px] border shrink-0",
                                active
                                  ? "border-gold/50 text-gold"
                                  : "border-forest/20 text-forest/65"
                              )}
                            >
                              {agent.mode === "Deterministic tool"
                                ? "TOOL"
                                : agent.mode === "Agent workflow"
                                ? "AGENT"
                                : "HYBRID"}
                            </span>
                          </div>
                          <p
                            className={cn(
                              "text-[12px] mt-1 leading-relaxed",
                              active ? "text-rose" : "text-forest/75"
                            )}
                          >
                            {agent.responsibility}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* H. PRODUCT CAPABILITIES — EXPANDABLE 46-CAPABILITY INDEX (Forest)   */}
      {/* =================================================================== */}
      <section
        id="capabilities"
        data-nav-tone="forest"
        className="bg-forest text-blush py-24 md:py-28 border-t border-gold/45"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold">
                Product capabilities
              </p>
              <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
                Forty-six disciplines, organized cleanly.
              </h2>
            </div>
            <Badge tone="outline-light">7 expandable categories · 46 capabilities</Badge>
          </div>

          <div className="mt-12 border-t border-forest-line divide-y divide-forest-line">
            {CAPABILITY_CATEGORIES.map((cat) => {
              const isOpen = openCategory === cat.id;
              return (
                <div key={cat.id}>
                  <button
                    type="button"
                    onClick={() => setOpenCategory(isOpen ? "" : cat.id)}
                    className="w-full py-6 flex items-center justify-between gap-4 text-left group cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-5">
                      <span
                        className={cn(
                          "font-serif text-[23px] font-normal transition-colors",
                          isOpen ? "text-gold" : "text-blush group-hover:text-gold"
                        )}
                      >
                        {cat.name}
                      </span>
                      <span className="font-mono text-[11px] text-rose/70">
                        {cat.count} capabilities
                      </span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="hidden lg:inline text-[13px] text-rose/75 max-w-md text-right">
                        {cat.summary}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="w-5 h-5 text-gold" strokeWidth={1.5} />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-rose/70 group-hover:text-gold" strokeWidth={1.5} />
                      )}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="pb-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {cat.items.map((item) => (
                        <div
                          key={item.name}
                          className="border border-forest-line bg-forest-deep/70 rounded-[4px] p-4"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                            <h4 className="text-[13.5px] font-medium text-blush">
                              {item.name}
                            </h4>
                          </div>
                          <p className="text-[12.5px] text-rose/80 mt-1.5 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* I. TECHNOLOGY SECTION — CONNECTED ROOT NETWORK (Blush)              */}
      {/* =================================================================== */}
      <section
        id="technology"
        data-nav-tone="blush"
        className="botanical-paper-blush text-forest py-24 md:py-28 border-t border-gold/55"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="text-center max-w-2xl mx-auto">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-forest/65">
              Technology ecosystem
            </p>
            <h2 className="font-serif font-normal text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.015em] mt-3">
              Built for real software engineering.
            </h2>
            <p className="text-[14.5px] text-forest/78 mt-4 leading-relaxed">
              Grounded in proven static analyzers, sandboxed runtimes, stateful orchestration, and structured code intelligence—with clear boundaries between demo previews and live integrations.
            </p>
          </div>

          <TechnologyRootNetwork />
        </div>
      </section>

      {/* =================================================================== */}
      {/* J. FINAL CTA (Blush with faint root backdrop)                       */}
      {/* =================================================================== */}
      <section
        id="about"
        data-nav-tone="blush"
        className="relative bg-blush text-forest py-28 md:py-36 overflow-hidden border-t border-blush-line"
      >
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <RootSpreadBackdrop opacity={0.085} seed={7731} />
        </div>
        <div className="relative max-w-3xl mx-auto px-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-forest/65">
            Understand · Investigate · Trace · Verify
          </p>
          <h2 className="font-serif font-normal text-[clamp(2.4rem,4.6vw,3.6rem)] leading-[1.08] tracking-[-0.02em] mt-4">
            Ready to trace the root?
          </h2>
          <p className="text-[15.5px] text-forest/80 mt-5 max-w-xl mx-auto leading-relaxed">
            Connect your repository and let your engineering intelligence begin. Every finding includes evidence, and every pull request requires your explicit approval.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link href="/onboarding">
              <Button variant="gold" size="lg">
                Start investigating
              </Button>
            </Link>
            <Link href="/onboarding?mode=public">
              <Button variant="outline-dark" size="lg">
                Scan a Public Repository
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* K. FOOTER (Forest)                                                  */}
      {/* =================================================================== */}
      <footer
        data-nav-tone="forest"
        className="bg-forest text-blush border-t border-gold/55 py-16"
      >
        <div className="max-w-[1380px] mx-auto px-6 md:px-10">
          <div className="grid md:grid-cols-12 gap-10 pb-12 border-b border-forest-line">
            <div className="md:col-span-5 space-y-4">
              <TraceRootLogo tone="light" />
              <p className="text-[13.5px] text-rose/85 max-w-sm leading-relaxed">
                Understand the code. Find the problem. Trace the root. Fix it.
              </p>
              <p className="font-mono text-[11px] text-rose/60">
                Built for calm, evidence-backed software engineering.
              </p>
            </div>
            <div className="md:col-span-2 space-y-3">
              <h4 className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-gold">
                Product
              </h4>
              <ul className="space-y-2 text-[13px] text-blush/80">
                <li><a href="#product" className="hover:text-gold transition-colors">Overview</a></li>
                <li><a href="#capabilities" className="hover:text-gold transition-colors">Capabilities</a></li>
                <li><a href="#how-it-works" className="hover:text-gold transition-colors">How It Works</a></li>
                <li><Link href="/onboarding?mode=public" className="hover:text-gold transition-colors">Scan a Public Repo</Link></li>
              </ul>
            </div>
            <div className="md:col-span-2 space-y-3">
              <h4 className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-gold">
                Resources
              </h4>
              <ul className="space-y-2 text-[13px] text-blush/80">
                <li><Link href="/app/documentation" className="hover:text-gold transition-colors">Documentation</Link></li>
                <li><a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-gold transition-colors">GitHub</a></li>
                <li><a href="#technology" className="hover:text-gold transition-colors">Technology</a></li>
                <li><a href="#about" className="hover:text-gold transition-colors">About</a></li>
              </ul>
            </div>
            <div className="md:col-span-3 space-y-3">
              <h4 className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-gold">
                Philosophy
              </h4>
              <p className="text-[12.5px] text-rose/80 leading-relaxed">
                Understand before modifying. Investigate before suggesting. Verify every fix. Human sign-off for every consequential GitHub action.
              </p>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-rose/65">
            <p>© {new Date().getFullYear()} TraceRoot. Illustrative demo workspace included.</p>
            <div className="flex items-center gap-6">
              <Link href="/app/settings" className="hover:text-gold transition-colors">Privacy</Link>
              <Link href="/app/settings" className="hover:text-gold transition-colors">Terms</Link>
              <Link href="/sign-in" className="hover:text-gold transition-colors">Sign in</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
