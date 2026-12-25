"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TraceRootLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/primitives";

const NAV_LINKS = [
  { label: "Product", href: "#product" },
  { label: "Capabilities", href: "#capabilities" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Technology", href: "#technology" },
  { label: "About", href: "#about" },
];

export function LandingNavbar() {
  const [tone, setTone] = useState<"forest" | "blush">("forest");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let lastTone: "forest" | "blush" = "forest";
    let lastScrolled = false;
    let ticking = false;

    const updateTone = () => {
      ticking = false;
      const nextScrolled = window.scrollY > 24;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setScrolled(nextScrolled);
      }
      const sections = document.querySelectorAll<HTMLElement>("[data-nav-tone]");
      const probeY = 44;
      let matched: "forest" | "blush" = "forest";
      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.height > 0 && rect.top <= probeY && rect.bottom >= probeY) {
          matched = sec.dataset.navTone === "blush" ? "blush" : "forest";
        }
      }
      if (matched !== lastTone) {
        lastTone = matched;
        setTone(matched);
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateTone);
      }
    };

    updateTone();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const isBlush = tone === "blush";

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-colors duration-200",
        isBlush
          ? "bg-blush border-b border-blush-line"
          : scrolled
          ? "bg-forest border-b border-forest-line"
          : "bg-forest border-b border-transparent"
      )}
    >
      <div className="max-w-[1380px] mx-auto px-6 md:px-10 h-[74px] flex items-center justify-between gap-6">
        <Link href="/" aria-label="TraceRoot home" className="shrink-0">
          <TraceRootLogo tone={isBlush ? "dark" : "light"} />
        </Link>

        <nav className="hidden lg:flex items-center gap-8" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={cn(
                "text-[13.5px] transition-colors duration-150",
                isBlush
                  ? "text-forest/85 hover:text-forest"
                  : "text-blush/85 hover:text-gold"
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4 shrink-0">
          <Link
            href="/sign-in"
            className={cn(
              "text-[13.5px] px-2 py-1 transition-colors",
              isBlush
                ? "text-forest hover:opacity-70"
                : "text-blush/90 hover:text-gold"
            )}
          >
            Sign in
          </Link>
          <Link href="/onboarding">
            <Button variant="gold" size="md">
              Start tracing
            </Button>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className={cn(
            "lg:hidden p-2 rounded-[3px] border cursor-pointer",
            isBlush
              ? "text-forest border-forest/25"
              : "text-blush border-rose/30"
          )}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
        </button>
      </div>

      {menuOpen && (
        <div
          className={cn(
            "lg:hidden border-t px-6 py-5 space-y-4",
            isBlush
              ? "bg-blush border-blush-line text-forest"
              : "bg-forest border-forest-line text-blush"
          )}
        >
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="text-[15px] py-1"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="pt-3 border-t border-current/15 flex items-center gap-3">
            <Link href="/sign-in" onClick={() => setMenuOpen(false)} className="text-[14px] px-2">
              Sign in
            </Link>
            <Link href="/onboarding" onClick={() => setMenuOpen(false)} className="flex-1">
              <Button variant="gold" size="md" className="w-full">
                Start tracing
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
