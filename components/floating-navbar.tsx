"use client";

import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  BurgerMenuThreeIcon,
  File02Icon,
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
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* 3. Scaled Floating Utility, CTA & Mobile Menu Capsule */}
        <div className="macos-glass pointer-events-auto flex h-12 shrink-0 items-center gap-1.5 rounded-full p-1.5 pl-2">
          <ThemeToggle />

          <Button
            nativeButton={false}
            render={<a href="#how-it-works" aria-label="Explore workflow" />}
            className="h-9 gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            <span>Explore</span>
            <span className="hidden sm:inline">workflow</span>
            <PikaIcon icon={ArrowRightIcon} className="size-3.5 shrink-0" aria-hidden="true" />
          </Button>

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
                </nav>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>
    </header>
  );
}
