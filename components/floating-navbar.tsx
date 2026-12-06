"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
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
 * Uses an SVG metaball goo filter behind crisp foreground controls so the two capsules
 * melt together in the middle on hover and emerge cleanly in swapped positions.
 */
function LiquidActionPair() {
  const [swapped, setSwapped] = React.useState(false);
  const [hasInteracted, setHasInteracted] = React.useState(false);
  const [isCoalescing, setIsCoalescing] = React.useState(false);
  const swappedRef = React.useRef(false);
  const timerRef = React.useRef<number | null>(null);

  const triggerSwap = (nextSwapped: boolean) => {
    if (swappedRef.current === nextSwapped) return;
    swappedRef.current = nextSwapped;
    setHasInteracted(true);
    setSwapped(nextSwapped);
    setIsCoalescing(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setIsCoalescing(false);
    }, 740);
  };

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const liquidTransition = {
    x: { duration: 0.72, ease: [0.32, 0.08, 0.24, 1] as const },
    scaleX: { duration: 0.72, times: [0, 0.45, 1], ease: "easeInOut" as const },
    scaleY: { duration: 0.72, times: [0, 0.45, 1], ease: "easeInOut" as const },
  };

  const dissolveTransition = {
    x: { duration: 0.72, ease: [0.32, 0.08, 0.24, 1] as const },
    opacity: { duration: 0.72, times: [0, 0.45, 1], ease: "easeInOut" as const },
    filter: { duration: 0.72, times: [0, 0.45, 1], ease: "easeInOut" as const },
  };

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

      {/* Layer A: Liquid metaball droplet backgrounds (crisp at rest, fused in motion) */}
      <div
        aria-hidden="true"
        style={{ filter: isCoalescing ? "url(#nav-liquid-goo)" : "none" }}
        className="pointer-events-none absolute inset-0 flex items-center gap-2"
      >
        <motion.div
          animate={{
            x: swapped ? 112 : 0,
            scaleX: hasInteracted ? (swapped ? [1, 1.32, 1.001] : [1.001, 1.32, 1]) : 1,
            scaleY: hasInteracted ? (swapped ? [1, 0.84, 1.001] : [1.001, 0.84, 1]) : 1,
          }}
          transition={liquidTransition}
          className="h-9 w-9 shrink-0 rounded-full bg-secondary"
        />
        <motion.div
          animate={{
            x: swapped ? -44 : 0,
            scaleX: hasInteracted ? (swapped ? [1, 1.18, 1.001] : [1.001, 1.18, 1]) : 1,
            scaleY: hasInteracted ? (swapped ? [1, 0.88, 1.001] : [1.001, 0.88, 1]) : 1,
          }}
          transition={liquidTransition}
          className="h-9 w-[104px] shrink-0 rounded-full bg-primary"
        />
      </div>

      {/* Layer B: Crisp foreground ThemeToggle + GitHub controls dissolving cleanly through swap */}
      <motion.div
        animate={{
          x: swapped ? 112 : 0,
          opacity: hasInteracted ? (swapped ? [1, 0.25, 0.999] : [0.999, 0.25, 1]) : 1,
          filter: hasInteracted
            ? swapped
              ? ["blur(0px)", "blur(2px)", "blur(0.01px)"]
              : ["blur(0.01px)", "blur(2px)", "blur(0px)"]
            : "blur(0px)",
        }}
        transition={dissolveTransition}
        className="relative z-10 flex size-9 shrink-0 items-center justify-center [&_button]:size-9 [&_button]:hover:bg-transparent"
      >
        <ThemeToggle />
      </motion.div>

      <motion.div
        onMouseEnter={() => triggerSwap(true)}
        animate={{
          x: swapped ? -44 : 0,
          opacity: hasInteracted ? (swapped ? [1, 0.25, 0.999] : [0.999, 0.25, 1]) : 1,
          filter: hasInteracted
            ? swapped
              ? ["blur(0px)", "blur(2px)", "blur(0.01px)"]
              : ["blur(0.01px)", "blur(2px)", "blur(0px)"]
            : "blur(0px)",
        }}
        transition={dissolveTransition}
        className="relative z-10 w-[104px] shrink-0"
      >
        <Button
          nativeButton={false}
          render={
            <a
              href="https://github.com/Karelaking/modus"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open GitHub repository"
            />
          }
          className="h-9 w-[104px] justify-center gap-2 rounded-full bg-transparent px-4 text-sm font-medium text-primary-foreground shadow-none hover:bg-transparent"
        >
          <PikaIcon icon={GithubIcon} className="size-4 shrink-0" aria-hidden="true" />
          <span>GitHub</span>
        </Button>
      </motion.div>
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
                  render={<Link href="/dashboard" />}
                  className="h-9 rounded-full bg-brand-purple-soft px-3.5 py-2 text-sm font-medium text-brand-purple hover:bg-brand-purple/20"
                >
                  Dashboard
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
                    Dashboard
                  </Link>
                  <Link
                    href="/dashboard/recent"
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/8"
                  >
                    Recent &amp; Files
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
