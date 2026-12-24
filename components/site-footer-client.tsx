"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { ArrowUpIcon, GithubIcon } from "@pikaicons/core-free";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Interactive liquid-droplet morph capsule matching the top navigation bar:
 * hovering GitHub Open Source triggers metaball coalescence and swaps smoothly with ThemeToggle.
 */
export function FooterLiquidActionPair() {
  const gooFilterId = `footer-goo-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [swapped, setSwapped] = React.useState(false);
  const [isCoalescing, setIsCoalescing] = React.useState(false);
  const swappedRef = React.useRef(false);
  const timerRef = React.useRef<number | null>(null);

  const triggerSwap = (nextSwapped: boolean) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    if (swappedRef.current === nextSwapped) return;
    swappedRef.current = nextSwapped;
    setSwapped(nextSwapped);
    setIsCoalescing(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setIsCoalescing(false);
    }, 720);
  };

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <div className="macos-glass mt-4 inline-flex h-12 items-center rounded-full p-1.5">
      <div
        data-variant="footer"
        data-swapped={swapped ? "true" : "false"}
        data-coalescing={isCoalescing ? "true" : "false"}
        className="modus-nav-pair relative flex items-center gap-2"
        onMouseLeave={() => triggerSwap(false)}
      >
        <svg aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
          <defs>
            <filter id={gooFilterId} x="-15%" y="-25%" width="130%" height="150%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              />
            </filter>
          </defs>
        </svg>

        {/* Layer A: Liquid metaball droplet backgrounds (smooth GPU transform + keyframe squish) */}
        <div
          aria-hidden="true"
          style={{ filter: isCoalescing ? `url(#${gooFilterId})` : "none" }}
          className="pointer-events-none absolute inset-0 flex items-center gap-2"
        >
          <div className="modus-nav-drop-theme size-9 shrink-0 rounded-full bg-secondary" />
          <div className="modus-nav-drop-github h-9 w-[158px] shrink-0 rounded-full bg-brand-purple" />
        </div>

        {/* Layer B: Crisp foreground ThemeToggle + GitHub controls */}
        <div className="modus-nav-fg-theme relative z-10 flex size-9 shrink-0 items-center justify-center [&_button]:size-9 [&_button]:hover:bg-transparent">
          <ThemeToggle />
        </div>

        <div
          onMouseEnter={() => triggerSwap(true)}
          className="modus-nav-fg-github relative z-10 w-[158px] shrink-0"
        >
          <a
            href="https://github.com/Karelaking"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub Open Source by Karelaking (opens in a new tab)"
            className="inline-flex h-9 w-[158px] items-center justify-center gap-1.5 rounded-full bg-transparent px-3.5 text-xs font-medium whitespace-nowrap text-brand-purple-foreground outline-none transition-opacity hover:text-brand-purple-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <PikaIcon
              icon={GithubIcon}
              data-icon="inline-start"
              className="size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>GitHub Open Source</span>
            <span className="sr-only"> by Karelaking (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Icon-only Back-to-top launch button with liquid-glass morphing droplet backdrop.
 */
export function BackToTopLaunchButton() {
  const topFilterId = `footer-top-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [hovered, setHovered] = React.useState(false);

  const handleScrollTop = () => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
  };

  return (
    <div className="relative inline-flex items-center justify-center overflow-visible">
      <svg aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
        <defs>
          <filter id={topFilterId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8"
            />
          </filter>
        </defs>
      </svg>

      <div
        aria-hidden="true"
        style={{ filter: hovered ? `url(#${topFilterId})` : "none" }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <span
          className={`size-11 rounded-full bg-brand-purple/45 transition-[scale] duration-500 ease-[cubic-bezier(0.32,0.08,0.24,1)] motion-reduce:transition-none ${
            hovered ? "scale-110" : "scale-100"
          }`}
        />
      </div>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              size="icon"
              aria-label="Scroll back to top"
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onFocus={() => setHovered(true)}
              onBlur={() => setHovered(false)}
              onClick={handleScrollTop}
              className="relative z-10 size-11 rounded-full border border-brand-purple-foreground/35 bg-brand-purple/90 text-brand-purple-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_color-mix(in_oklab,var(--brand-purple)_55%,transparent)] backdrop-blur-md transition-colors hover:bg-brand-purple focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <span
                className={`inline-flex items-center justify-center ${
                  hovered ? "modus-rocket-shake" : ""
                }`}
              >
                <PikaIcon
                  data-icon="inline-start"
                  icon={ArrowUpIcon}
                  className="size-4"
                  aria-hidden="true"
                />
              </span>
            </Button>
          }
        />
        <TooltipContent side="left" sideOffset={8}>
          Back to top
        </TooltipContent>
      </Tooltip>

      {hovered && (
        <svg
          aria-hidden="true"
          viewBox="0 0 40 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute top-full left-1/2 h-6 w-10 -translate-x-1/2 overflow-visible"
        >
          <path
            d="M17 0 V10"
            className="modus-jet-flicker stroke-brand-purple/80"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M23 0 V10"
            style={{ animationDelay: "0.14s" }}
            className="modus-jet-flicker stroke-brand-purple/80"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M20 0 V13"
            style={{ animationDelay: "0.08s" }}
            className="modus-jet-flicker stroke-foreground/75"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
