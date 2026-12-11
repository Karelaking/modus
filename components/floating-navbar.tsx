"use client";

import * as React from "react";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import {
  BurgerMenuThreeIcon,
  File02Icon,
  GithubIcon,
  GridDashboard02Icon,
  PaintBrushIcon,
} from "@pikaicons/core-free";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * Coalescing liquid water-droplet swap between ThemeToggle and GitHub inside Pill 3.
 * Driven by CSS transitions + SVG metaball filter for zero JS animation-frame overhead,
 * while respecting `prefers-reduced-motion: reduce`.
 */
function LiquidActionPair() {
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
    }, 700);
  };

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <div className="relative flex items-center gap-2" onMouseLeave={() => triggerSwap(false)}>
      {/* Inline SVG metaball filter for liquid droplet coalescence */}
      <svg aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
        <defs>
          <filter id="nav-liquid-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
            />
          </filter>
        </defs>
      </svg>

      {/* Layer A: Liquid metaball droplet backgrounds */}
      <div
        aria-hidden="true"
        style={{ filter: isCoalescing ? "url(#nav-liquid-goo)" : "none" }}
        className="pointer-events-none absolute inset-0 flex items-center gap-2"
      >
        <div
          style={{
            transform: swapped ? "translateX(112px)" : "translateX(0px)",
          }}
          className={`h-9 w-9 shrink-0 rounded-full bg-secondary transition-transform duration-700 ease-[cubic-bezier(0.32,0.08,0.24,1)] motion-reduce:transition-none ${
            isCoalescing ? "scale-x-125 scale-y-85" : "scale-100"
          }`}
        />
        <div
          style={{
            transform: swapped ? "translateX(-44px)" : "translateX(0px)",
          }}
          className={`h-9 w-[104px] shrink-0 rounded-full bg-primary transition-transform duration-700 ease-[cubic-bezier(0.32,0.08,0.24,1)] motion-reduce:transition-none ${
            isCoalescing ? "scale-x-115 scale-y-90" : "scale-100"
          }`}
        />
      </div>

      {/* Layer B: Crisp foreground ThemeToggle + GitHub controls */}
      <div
        style={{ transform: swapped ? "translateX(112px)" : "translateX(0px)" }}
        className={`relative z-10 flex size-9 shrink-0 items-center justify-center transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.32,0.08,0.24,1)] motion-reduce:transition-none [&_button]:size-9 [&_button]:hover:bg-transparent ${
          isCoalescing ? "opacity-65" : "opacity-100"
        }`}
      >
        <ThemeToggle />
      </div>

      <div
        onMouseEnter={() => triggerSwap(true)}
        style={{ transform: swapped ? "translateX(-44px)" : "translateX(0px)" }}
        className={`relative z-10 w-[104px] shrink-0 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.32,0.08,0.24,1)] motion-reduce:transition-none ${
          isCoalescing ? "opacity-65" : "opacity-100"
        }`}
      >
        <Button
          nativeButton={false}
          render={
            <a
              href="https://github.com/Karelaking/modus"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub repository (opens in a new tab)"
            />
          }
          className="h-9 w-[104px] justify-center gap-2 rounded-full bg-transparent px-4 text-sm font-medium text-primary-foreground shadow-none hover:bg-transparent"
        >
          <PikaIcon icon={GithubIcon} className="size-4 shrink-0" aria-hidden="true" />
          <span>GitHub</span>
          <span className="sr-only"> repository (opens in a new tab)</span>
        </Button>
      </div>
    </div>
  );
}

/**
 * Separated three-part floating macOS frosted-glass navigation bar:
 * 1) Floating Logo pill (left)
 * 2) Floating shadcn NavigationMenu pill (center, md+)
 * 3) Floating Theme + Explore CTA pill (+ mobile menu trigger < md)
 * Scaled cleanly with cohesive tight spacing between pills.
 */
export function FloatingNavbar() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-40 px-4 sm:top-5 sm:px-6">
      <div className="mx-auto flex w-fit max-w-full items-center justify-center gap-2.5 sm:gap-4">
        {/* 1. Scaled Floating Logo Capsule */}
        <div className="pointer-events-auto shrink-0">
          <a
            href="#top"
            className="macos-glass flex h-12 items-center gap-2.5 rounded-full px-4 font-heading text-base font-semibold tracking-tight text-foreground transition-colors hover:bg-card/45 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:px-5"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={File02Icon} className="size-4" aria-hidden="true" />
            </span>
            <span>Modus</span>
          </a>
        </div>

        {/* 2. Scaled Floating Center NavigationMenu Capsule */}
        <div className="macos-glass pointer-events-auto hidden h-12 items-center rounded-full px-2.5 md:flex">
          <NavigationMenu align="center">
            <NavigationMenuList className="gap-1">
              <NavigationMenuItem>
                <NavigationMenuTrigger className="h-9 rounded-full bg-transparent px-3.5 text-sm font-medium text-foreground/90 hover:bg-foreground/8 data-open:bg-foreground/8 data-popup-open:bg-foreground/8">
                  Workspace
                </NavigationMenuTrigger>
                <NavigationMenuContent className="w-72 p-1.5">
                  <div className="grid gap-1">
                    <NavigationMenuLink href="#how-it-works" className="items-start gap-2.5 p-2.5">
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                        <PikaIcon icon={File02Icon} className="size-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-foreground">
                          Interactive Workflow
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Live .md, blocks &amp; canvas sync
                        </span>
                      </div>
                    </NavigationMenuLink>
                    <NavigationMenuLink href="#capabilities" className="items-start gap-2.5 p-2.5">
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                        <PikaIcon
                          icon={GridDashboard02Icon}
                          className="size-4"
                          aria-hidden="true"
                        />
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-foreground">Architecture</span>
                        <span className="text-xs text-muted-foreground">
                          Portable files &amp; modular blocks
                        </span>
                      </div>
                    </NavigationMenuLink>
                    <NavigationMenuLink href="#use-cases" className="items-start gap-2.5 p-2.5">
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                        <PikaIcon icon={PaintBrushIcon} className="size-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-foreground">Audience Hubs</span>
                        <span className="text-xs text-muted-foreground">
                          Students, writers &amp; planners
                        </span>
                      </div>
                    </NavigationMenuLink>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  href="#capabilities"
                  className="h-9 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 hover:bg-foreground/8 hover:text-foreground"
                >
                  Capabilities
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  href="#use-cases"
                  className="h-9 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 hover:bg-foreground/8 hover:text-foreground"
                >
                  Use cases
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  href="#faq"
                  className="h-9 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 hover:bg-foreground/8 hover:text-foreground"
                >
                  FAQ
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/dashboard/recent" />}
                  className="h-9 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 hover:bg-foreground/8 hover:text-foreground"
                >
                  Library
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/dashboard" />}
                  className="h-9 rounded-full bg-brand-purple-soft px-3.5 py-2 text-sm font-medium text-brand-purple hover:bg-brand-purple/20"
                >
                  Open vault
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* 3. Scaled Floating Utility, CTA & Mobile Menu Capsule */}
        <div className="macos-glass pointer-events-auto flex h-12 shrink-0 items-center gap-1.5 rounded-full p-1.5">
          <LiquidActionPair />

          {/* Compact mobile section menu so < 768px visitors retain full page navigation */}
          <div className="md:hidden">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Open section menu"
                    className="size-10 rounded-full text-foreground/85 hover:bg-foreground/8"
                  />
                }
              >
                <PikaIcon icon={BurgerMenuThreeIcon} className="size-4" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={10}
                className="macos-glass w-52 rounded-2xl p-2"
              >
                <nav aria-label="Mobile section navigation" className="grid gap-1">
                  <a
                    href="#how-it-works"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    Interactive workflow
                  </a>
                  <a
                    href="#capabilities"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    Capabilities
                  </a>
                  <a
                    href="#use-cases"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    Use cases
                  </a>
                  <a
                    href="#faq"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    FAQ
                  </a>
                  <Link
                    href="/dashboard"
                    className="rounded-xl bg-brand-purple-soft px-3 py-2.5 text-sm font-medium text-brand-purple hover:bg-brand-purple/20"
                  >
                    Open vault
                  </Link>
                  <Link
                    href="/dashboard/recent"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    Library
                  </Link>
                </nav>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>
    </header>
  );
}
