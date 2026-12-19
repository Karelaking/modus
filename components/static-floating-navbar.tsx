/* eslint-disable @next/next/no-html-link-for-pages -- keep the landing route free of client-side Link hydration */
import { PikaIcon } from "@pikaicons/react";
import {
  BurgerMenuThreeIcon,
  BulbOnIcon,
  FolderIcon,
  GithubIcon,
  GridDashboard02Icon,
  LockOpenIcon,
  PaintBrushIcon,
  QuestionMarkCircleIcon,
} from "@pikaicons/core-free";

import { BrandLogo } from "@/components/brand-logo";

const SECTION_LINKS = [
  { href: "#how-it-works", label: "Workflow", icon: GridDashboard02Icon },
  { href: "#capabilities", label: "Capabilities", icon: BulbOnIcon },
  { href: "#use-cases", label: "Use cases", icon: PaintBrushIcon },
  { href: "#faq", label: "FAQ", icon: QuestionMarkCircleIcon },
] as const;

/**
 * Static version of the floating landing nav. It keeps the separated glass
 * capsules without shipping menus, scroll listeners, or WebGL to the first load.
 */
export function StaticFloatingNavbar() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-40 px-4 sm:top-5 sm:px-6">
      <div className="relative mx-auto flex w-fit max-w-full items-center justify-center gap-2.5 sm:gap-4">
        <div className="pointer-events-auto relative z-20 shrink-0">
          <a
            href="#top"
            aria-label="Threadboard — back to top"
            className="macos-glass flex items-center rounded-full p-2 text-foreground transition-colors hover:bg-card/45 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
          >
            <BrandLogo size={42} priority className="size-[42px] rounded-full" />
          </a>
        </div>

        <nav
          aria-label="Primary"
          className="macos-glass pointer-events-auto relative z-20 hidden h-[62px] items-center gap-1 rounded-full p-0.5 lg:flex"
        >
          {SECTION_LINKS.map(({ href, label, icon }) => (
            <a
              key={href}
              href={href}
              className="inline-flex h-[54px] items-center gap-2 rounded-full px-3.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
            >
              <PikaIcon icon={icon} className="size-5 shrink-0" aria-hidden="true" />
              {label}
            </a>
          ))}
          <a
            href="/dashboard/recent"
            className="inline-flex h-[54px] items-center gap-2 rounded-full px-3.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
          >
            <PikaIcon icon={FolderIcon} className="size-5 shrink-0" aria-hidden="true" />
            Library
          </a>
          <a
            href="/dashboard"
            className="inline-flex h-[54px] items-center gap-2 rounded-full bg-brand-purple-soft px-4 text-sm font-medium text-brand-purple transition-colors hover:bg-brand-purple/20 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
          >
            <PikaIcon icon={LockOpenIcon} className="size-5 shrink-0" aria-hidden="true" />
            Open vault
          </a>
        </nav>

        <div className="macos-glass pointer-events-auto relative z-20 flex shrink-0 items-center gap-1.5 rounded-full p-0.5">
          <a
            href="https://github.com/Karelaking/modus"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository (opens in a new tab)"
            className="inline-flex h-[54px] w-[54px] items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground transition-[width] hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none sm:w-[116px]"
          >
            <PikaIcon icon={GithubIcon} className="size-6 shrink-0" aria-hidden="true" />
            <span className="hidden max-w-[52px] overflow-hidden whitespace-nowrap sm:inline">
              GitHub
            </span>
          </a>

          <details className="group/menu relative lg:hidden">
            <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-foreground/85 transition-colors hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              <PikaIcon icon={BurgerMenuThreeIcon} className="size-5" aria-hidden="true" />
              <span className="sr-only">Open section menu</span>
            </summary>
            <nav
              aria-label="Mobile section navigation"
              className="macos-glass absolute top-[calc(100%+10px)] right-0 grid w-52 gap-1 rounded-2xl p-2"
            >
              {SECTION_LINKS.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  {label}
                </a>
              ))}
              <a
                href="/dashboard"
                className="rounded-xl bg-brand-purple-soft px-3 py-3 text-sm font-medium text-brand-purple hover:bg-brand-purple/20 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
              >
                Open vault
              </a>
              <a
                href="/dashboard/recent"
                className="rounded-xl px-3 py-3 text-sm font-medium text-foreground hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:outline-none"
              >
                Library
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
