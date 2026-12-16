"use client";

import * as React from "react";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import {
  BulbOnIcon,
  BurgerMenuThreeIcon,
  File02Icon,
  FolderIcon,
  GithubIcon,
  GridDashboard02Icon,
  LockOpenIcon,
  PaintBrushIcon,
  QuestionMarkCircleIcon,
} from "@pikaicons/core-free";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { WebGlLiquidGlass } from "@/components/webgl-liquid-glass";
import { cn } from "cn";

/**
 * Keep action hit areas stationary; a local WebGL layer animates between the fixed capsule
 * fills while the button icons and labels stay above it.
 */
type NavIcon = React.ComponentProps<typeof PikaIcon>["icon"];

/**
 * One shared motion curve for every shrink/expand property (width, height,
 * padding, gap, grid columns, opacity) so all pieces move together instead
 * of finishing at different times — mismatched timings read as "harsh".
 */
const NAV_MOTION =
  "duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * Icon + text label that cross-fades between the two navbar states: expanded
 * shows the text, compact (scrolled down) collapses the text and reveals the
 * icon instead. Width animates via grid-template-columns (0fr <-> 1fr), which
 * tracks the real rendered width — unlike max-width, which sits idle until
 * it crosses the content width and then clips abruptly. The text stays in
 * the accessibility tree either way, so icon-only links keep their name.
 */
function NavLabel({ compact, icon, label }: { compact: boolean; icon: NavIcon; label: string }) {
  return (
    <span className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={`grid shrink-0 transition-[grid-template-columns,opacity] ${NAV_MOTION} ${
          compact ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0"
        }`}
      >
        <span className="flex min-w-0 items-center overflow-hidden">
          <PikaIcon icon={icon} className="size-6 shrink-0" aria-hidden="true" />
        </span>
      </span>
      <span
        className={`grid min-w-0 transition-[grid-template-columns,opacity] ${NAV_MOTION} ${
          compact ? "grid-cols-[0fr] opacity-0" : "grid-cols-[1fr] opacity-100"
        }`}
      >
        <span className="min-w-0 overflow-hidden whitespace-nowrap [text-box:trim-both_cap_alphabetic]">
          {label}
        </span>
      </span>
    </span>
  );
}

function LiquidActionPair({ compact }: { compact: boolean }) {
  const actionPairRef = React.useRef<HTMLDivElement>(null);

  return (
    <div
      ref={actionPairRef}
      className={`relative isolate flex h-[54px] shrink-0 items-center gap-1.5 transition-[width] ${NAV_MOTION} ${
        compact ? "w-[114px]" : "w-[176px] max-sm:w-[114px]"
      }`}
    >
      <WebGlLiquidGlass containerRef={actionPairRef} mode="actions" />
      <div
        data-liquid-action
        className="group/theme-action relative flex size-[54px] shrink-0 items-center justify-center [&_button]:relative [&_button]:z-30 [&_button]:size-[54px]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-full bg-secondary transition-colors group-hover/theme-action:bg-secondary/80 group-focus-within/theme-action:bg-secondary/80 motion-reduce:transition-none"
        />
        <ThemeToggle iconClassName="size-6" />
      </div>

      <div
        data-liquid-action
        className={`group/github-action relative h-[54px] shrink-0 transition-[width] ${NAV_MOTION} ${
          compact ? "w-[54px]" : "w-[116px] max-sm:w-[54px]"
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-full bg-primary transition-colors group-hover/github-action:bg-primary/90 group-focus-within/github-action:bg-primary/90 motion-reduce:transition-none"
        />
        <a
          href="https://github.com/Karelaking/modus"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub repository (opens in a new tab)"
          className={cn(
            buttonVariants({ variant: "ghost" }),
            `relative z-30 w-full justify-center rounded-full bg-transparent text-sm font-medium text-primary-foreground shadow-none transition-[padding,gap,height] hover:bg-transparent hover:brightness-110 focus-visible:ring-ring/70 dark:hover:bg-transparent [&_svg]:relative [&_svg]:z-30 [&_span]:relative [&_span]:z-30 ${NAV_MOTION} ${
              compact ? "h-[54px] gap-0 px-0" : "h-[54px] gap-2 px-4 max-sm:gap-0 max-sm:px-0"
            }`,
          )}
        >
          <PikaIcon icon={GithubIcon} className="size-6 shrink-0" aria-hidden="true" />
          <span
            className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity] [text-box:trim-both_cap_alphabetic] ${NAV_MOTION} ${
              compact
                ? "max-w-0 opacity-0"
                : "max-w-[52px] opacity-100 max-sm:max-w-0 max-sm:opacity-0"
            }`}
          >
            GitHub
          </span>
        </a>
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
  const navRef = React.useRef<HTMLDivElement>(null);
  const [compact, setCompact] = React.useState(false);

  // Scrolling down past a small threshold collapses the bar to icons;
  // scrolling up (or returning near the top) expands the labels again.
  // Hysteresis on direction changes keeps it from flickering mid-gesture.
  React.useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= 8) {
        setCompact(false);
      } else if (y > lastY + 6 && y > 140) {
        setCompact(true);
      } else if (y < lastY - 6) {
        setCompact(false);
      }
      lastY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-40 px-4 sm:top-5 sm:px-6">
      <div
        ref={navRef}
        data-liquid-glass-nav
        className={`relative mx-auto flex w-fit max-w-full items-center justify-center gap-2.5 sm:gap-4`}
      >
        <WebGlLiquidGlass containerRef={navRef} mode="surfaces" />

        {/* 1. Scaled Floating Logo Capsule */}
        <div className="pointer-events-auto relative z-20 shrink-0">
          <a
            href="#top"
            data-liquid-glass-surface
            aria-label="Threadboard — back to top"
            className={`macos-glass flex items-center rounded-full p-2 font-heading text-base font-semibold tracking-tight text-foreground transition-[gap] hover:bg-card/45 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none ${NAV_MOTION} ${
              compact ? "gap-0" : "gap-2.5 max-md:gap-0"
            }`}
          >
            <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={File02Icon} className="size-6" aria-hidden="true" />
            </span>
            <span
              aria-hidden="true"
              className={`grid min-w-0 transition-[grid-template-columns,opacity] ${NAV_MOTION} ${
                compact
                  ? "grid-cols-[0fr] opacity-0"
                  : "grid-cols-[1fr] opacity-100 max-md:grid-cols-[0fr] max-md:opacity-0"
              }`}
            >
              <span className="min-w-0 overflow-hidden whitespace-nowrap [text-box:trim-both_cap_alphabetic]">
                Threadboard
              </span>
            </span>
          </a>
        </div>

        {/* 2. Scaled Floating Center NavigationMenu Capsule */}
        <div
          data-liquid-glass-surface
          className="macos-glass pointer-events-auto relative z-20 hidden items-center rounded-full p-0.5 lg:flex"
        >
          <NavigationMenu align="center">
            <NavigationMenuList className="gap-1">
              <NavigationMenuItem>
                <NavigationMenuTrigger
                  aria-label="Workspace"
                  className={`h-[54px] rounded-full bg-transparent py-0 text-sm font-medium text-foreground/90 transition-[padding] hover:bg-foreground/8 data-open:bg-foreground/8 data-popup-open:bg-foreground/8 focus-visible:ring-ring/70 [&>svg:last-of-type]:transition-[max-width,opacity,margin] [&>svg:last-of-type]:duration-[450ms] [&>svg:last-of-type]:ease-[cubic-bezier(0.22,1,0.36,1)] [&>svg:last-of-type]:motion-reduce:transition-none ${NAV_MOTION} ${
                    compact
                      ? "px-[15px] [&>svg:last-of-type]:ml-0 [&>svg:last-of-type]:max-w-0 [&>svg:last-of-type]:opacity-0"
                      : "px-3.5 [&>svg:last-of-type]:ml-1 [&>svg:last-of-type]:max-w-4 [&>svg:last-of-type]:opacity-100"
                  }`}
                >
                  <NavLabel compact={compact} icon={GridDashboard02Icon} label="Workspace" />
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
                  className={`h-[54px] gap-0 rounded-full py-0 text-sm font-medium text-foreground/80 transition-[padding] hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/70 ${NAV_MOTION} ${
                    compact ? "px-[15px]" : "px-3.5"
                  }`}
                >
                  <NavLabel compact={compact} icon={BulbOnIcon} label="Capabilities" />
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  href="#use-cases"
                  className={`h-[54px] gap-0 rounded-full py-0 text-sm font-medium text-foreground/80 transition-[padding] hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/70 ${NAV_MOTION} ${
                    compact ? "px-[15px]" : "px-3.5"
                  }`}
                >
                  <NavLabel compact={compact} icon={PaintBrushIcon} label="Use cases" />
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  href="#faq"
                  className={`h-[54px] gap-0 rounded-full py-0 text-sm font-medium text-foreground/80 transition-[padding] hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/70 ${NAV_MOTION} ${
                    compact ? "px-[15px]" : "px-3.5"
                  }`}
                >
                  <NavLabel compact={compact} icon={QuestionMarkCircleIcon} label="FAQ" />
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/dashboard/recent" aria-label="Open Library" />}
                  className={`h-[54px] gap-0 rounded-full py-0 text-sm font-medium text-foreground/80 transition-[padding] hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/70 ${NAV_MOTION} ${
                    compact ? "px-[15px]" : "px-3.5"
                  }`}
                >
                  <NavLabel compact={compact} icon={FolderIcon} label="Library" />
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<Link href="/dashboard" aria-label="Open vault" />}
                  className="h-[54px] gap-0 rounded-full bg-brand-purple-soft p-[15px] text-sm font-medium text-brand-purple transition-[padding] hover:bg-brand-purple/20 focus-visible:ring-ring/70"
                >
                  <NavLabel compact={compact} icon={LockOpenIcon} label="Open vault" />
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* 3. Scaled Floating Utility, CTA & Mobile Menu Capsule */}
        <div
          data-liquid-glass-surface
          className="macos-glass pointer-events-auto relative z-20 flex shrink-0 items-center gap-1.5 rounded-full p-0.5"
        >
          <LiquidActionPair compact={compact} />

          {/* Mobile/tablet section menu: the center pill only fits at lg (1024px) and up,
              where its expanded labels would otherwise clip — so below that, navigation
              lives here. On mobile (<md) the logo is icon-only, which also keeps the
              expanded bar narrow enough to fit small phones with the GitHub label visible. */}
          <div className="lg:hidden">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Open section menu"
                    className="size-11 rounded-full text-foreground/85 hover:bg-foreground/8 focus-visible:ring-ring/70"
                  />
                }
              >
                <PikaIcon icon={BurgerMenuThreeIcon} className="size-5" aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                sideOffset={10}
                className="macos-glass w-52 rounded-2xl p-2"
              >
                <nav aria-label="Mobile section navigation" className="grid gap-1">
                  <a
                    href="#how-it-works"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    Interactive workflow
                  </a>
                  <a
                    href="#capabilities"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    Capabilities
                  </a>
                  <a
                    href="#use-cases"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    Use cases
                  </a>
                  <a
                    href="#faq"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    FAQ
                  </a>
                  <Link
                    href="/dashboard"
                    className="rounded-xl bg-brand-purple-soft px-3 py-3 text-sm font-medium text-brand-purple hover:bg-brand-purple/20 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                  >
                    Open vault
                  </Link>
                  <Link
                    href="/dashboard/recent"
                    className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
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
