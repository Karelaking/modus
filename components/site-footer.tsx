import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  GithubIcon,
  GridDashboard02Icon,
  LayerThreeIcon,
} from "@pikaicons/core-free";

import "./landing-animations.css";
import { BrandLogo } from "@/components/brand-logo";

type ProductSlug = "threadboard" | "fakeapi" | "schemaflow" | "tscollection";

const FOOTER_PRODUCTS: ReadonlyArray<{
  slug: ProductSlug;
  name: string;
  href: string;
}> = [
  {
    slug: "threadboard",
    name: "Threadboard",
    href: "https://github.com/Karelaking/modus",
  },
  {
    slug: "fakeapi",
    name: "FakeAPI Studio",
    href: "https://github.com/Karelaking/fack-api-studio",
  },
  {
    slug: "schemaflow",
    name: "SchemaFlow",
    href: "https://github.com/Karelaking/schema-flow",
  },
  {
    slug: "tscollection",
    name: "TSCollection",
    href: "https://github.com/Karelaking/ts-collections",
  },
];

const WORKSPACE_LINKS = [
  { label: "Interactive workflow", href: "#how-it-works" },
  { label: "Capabilities", href: "#capabilities" },
  { label: "Use cases", href: "#use-cases" },
  { label: "FAQ", href: "#faq" },
] as const;

const OPEN_SOURCE_LINKS = [
  { label: "GitHub Profile", href: "https://github.com/Karelaking", external: true },
  { label: "Source Code", href: "https://github.com/Karelaking/modus", external: true },
  { label: "Issues & Ideas", href: "https://github.com/Karelaking/modus/issues", external: true },
  {
    label: "All Repositories",
    href: "https://github.com/Karelaking?tab=repositories",
    external: true,
  },
] as const;

/**
 * Passive hover-reactive Hero-style word highlight doodle for the footer brand tagline.
 */
function FooterWordDoodle({
  variant,
  children,
}: {
  variant: "underline" | "loop";
  children: React.ReactNode;
}) {
  if (variant === "underline") {
    return (
      <span className="group/doodle relative inline-block text-brand-purple">
        <span className="relative z-10">{children}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 120 14"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.2em] w-full overflow-visible"
        >
          <path
            d="M2 7 C36 2.5, 84 3, 118 6.5"
            pathLength={1}
            className="modus-doodle-draw stroke-brand-purple"
            strokeWidth="2.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M14 12 C44 9.5, 78 9.5, 108 11.5"
            pathLength={1}
            className="modus-doodle-draw stroke-brand-purple/55"
            strokeWidth="1.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
    );
  }

  return (
    <span className="group/doodle relative inline-block text-brand-purple">
      <span className="relative z-10">{children}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 160 56"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -inset-x-[0.16em] -inset-y-[0.06em] h-[calc(100%+0.12em)] w-[calc(100%+0.32em)] overflow-visible"
      >
        <path
          d="M16 14 C62 4, 132 6, 150 22 C160 35, 138 50, 82 52 C28 53, 4 42, 8 27 C12 16, 36 11, 64 11"
          pathLength={1}
          className="modus-doodle-draw stroke-brand-purple/70"
          strokeWidth="1.9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

/**
 * Full-container, centered Notion-style footer illustration anchored flush at the
 * bottom horizon (y=95.2), rendered with CSS compositor animations and static controls.
 */
export function FooterHeroEchoDoodle() {
  return (
    <div aria-hidden="true" className="relative mx-auto mt-4 w-full overflow-hidden select-none">
      <svg
        aria-hidden="true"
        viewBox="0 0 1280 96"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-[76px] w-full sm:h-[88px] md:h-[96px]"
      >
        {/* Left wing book stack + upright leaning book resting flat on y=95.2 */}
        <g>
          <rect
            x="92"
            y="82"
            width="86"
            height="13.2"
            rx="3"
            className="fill-surface stroke-foreground/80"
            strokeWidth="1.5"
          />
          <rect
            x="98"
            y="70"
            width="70"
            height="12"
            rx="2.8"
            className="fill-card stroke-foreground/80"
            strokeWidth="1.5"
          />
          <rect x="106" y="74.5" width="20" height="3" rx="1.5" className="fill-brand-purple/85" />
          <path
            d="M186 95.2 L194 56 L208 58.5 L200 95.2 Z"
            className="fill-card stroke-foreground/80"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line
            x1="192"
            y1="68"
            x2="203"
            y2="70"
            className="stroke-brand-purple"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* Subtle mid-left floating .md note chip */}
        <g className="modus-anim-float-gentle">
          <rect
            x="306"
            y="34"
            width="84"
            height="38"
            rx="7"
            className="fill-card stroke-foreground/75"
            strokeWidth="1.4"
          />
          <rect x="316" y="44" width="24" height="5" rx="2.5" className="fill-brand-purple" />
          <path
            d="M316 56 H376 M316 63 H358"
            className="stroke-muted-foreground/60"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Center Focal Scene */}
        <path
          d="M422 51 C446 55, 466 54, 484 44 C498 34, 490 17, 476 20 C462 23, 464 43, 490 47 C518 52, 546 38, 566 32"
          className="modus-anim-dash stroke-brand-purple/65"
          strokeWidth="1.55"
          strokeDasharray="4.5 4.5"
          strokeLinecap="round"
        />

        {/* Folded paper glider poised cleanly above center */}
        <g transform="translate(581, 33)">
          <g className="modus-anim-float-gentle" style={{ animationDuration: "4.2s" }}>
            <g transform="translate(-581, -33)">
              <path
                d="M566 28 L597 34 L571 37 Z"
                className="fill-card stroke-foreground/90"
                strokeWidth="1.45"
                strokeLinejoin="round"
              />
              <path
                d="M571 37 L597 34 L573 41 Z"
                className="fill-brand-purple-soft stroke-brand-purple"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </g>

        {/* Center Open Markdown Notebook resting flat on y=95.2 (cx=640) */}
        <g>
          <path
            d="M598 95.2 L606 72 H674 L682 95.2 Z"
            className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M601 93 L608 71 C620 69.5, 631 70.5, 640 73.5 L640 94.5 C628 92.5, 612 92.5, 601 93 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M640 94.5 L640 73.5 C649 70.5, 660 69.5, 672 71 L679 93 C668 92.5, 652 92.5, 640 94.5 Z"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M638.8 73.5 L641.2 73.5 L641.2 95.2 L640 93.4 L638.8 95.2 Z"
            className="fill-brand-purple"
          />
          <path
            d="M613 78 H633 M611 84 H634 M647 78 H668"
            className="stroke-muted-foreground/55"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M647 85 C654 83.8, 661 85.8, 669 84.5"
            pathLength={1}
            className="modus-anim-ink-line stroke-brand-purple"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
        </g>

        {/* Center-right Steaming Ceramic Coffee Mug resting flat on y=95.2 */}
        <g>
          <path
            d="M718 58 C715 51, 722 45, 719 38"
            className="modus-anim-steam-sm stroke-muted-foreground/80"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M725 57 C729 50, 722 44, 726 36"
            style={{ animationDelay: "0.9s", animationDuration: "3.1s" }}
            className="modus-anim-steam-sm stroke-brand-purple/60"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <rect
            x="707"
            y="91.5"
            width="30"
            height="3.7"
            rx="1.8"
            className="fill-surface stroke-foreground/80"
            strokeWidth="1.35"
          />
          <path
            d="M712 69 C705 69, 705 81, 712 81"
            className="stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M712 64 H732 V86 C732 89.5, 728 91.5, 722 91.5 C716 91.5, 712 89.5, 712 86 V64 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>

        {/* Center-right Potted Plant grounded flat on y=95.2 */}
        <g>
          <g transform="translate(776, 62)">
            <g className="modus-anim-sway" style={{ animationDuration: "5.2s" }}>
              <g transform="translate(-776, -62)">
                <path
                  d="M776 62 C776 52, 775 44, 776 37"
                  className="stroke-foreground/85"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                />
                <path
                  d="M776 47 C767 45, 762 38, 763 30 C771 30, 776 37, 776 47 Z"
                  className="fill-surface stroke-foreground/85"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M776 47 C777 37, 783 31, 791 31 C790 39, 784 45, 776 47 Z"
                  className="fill-brand-purple-soft stroke-brand-purple/85"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
          <path
            d="M764 68 H788 L785 92.5 C784.5 94.2, 783 95.2, 781 95.2 H771 C769 95.2, 767.5 94.2, 767 92.5 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect
            x="761"
            y="63.5"
            width="30"
            height="5"
            rx="2.4"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.45"
          />
        </g>

        {/* Right wing floating mini Canvas node + books + companion succulent */}
        <g
          className="modus-anim-float-gentle"
          style={{ animationDelay: "0.6s", animationDuration: "5.8s" }}
        >
          <rect
            x="890"
            y="36"
            width="86"
            height="36"
            rx="7"
            className="fill-card stroke-foreground/75"
            strokeWidth="1.4"
          />
          <rect
            x="900"
            y="45"
            width="24"
            height="10"
            rx="2.5"
            className="fill-surface stroke-foreground/70"
            strokeWidth="1.1"
          />
          <path
            d="M924 50 C934 50, 934 59, 944 59"
            className="stroke-brand-purple"
            strokeWidth="1.3"
          />
          <rect
            x="944"
            y="53"
            width="24"
            height="12"
            rx="2.5"
            className="fill-brand-purple-soft stroke-brand-purple"
            strokeWidth="1.1"
          />
        </g>

        <g>
          <rect
            x="1054"
            y="82"
            width="82"
            height="13.2"
            rx="3"
            className="fill-card stroke-foreground/80"
            strokeWidth="1.5"
          />
          <rect
            x="1062"
            y="70"
            width="66"
            height="12"
            rx="2.8"
            className="fill-surface stroke-foreground/80"
            strokeWidth="1.5"
          />
          <rect x="1096" y="74.5" width="20" height="3" rx="1.5" className="fill-brand-purple/85" />
          <path
            d="M1168 72 C1163 62, 1164 52, 1168 48 C1172 52, 1173 62, 1168 72 Z"
            className="fill-[var(--ink-figure)] stroke-foreground/80 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M1156 76 H1180 L1177.5 93 C1177 94.5, 1175.5 95.2, 1174 95.2 H1162 C1160.5 95.2, 1159 94.5, 1158.5 93 Z"
            className="fill-surface stroke-foreground/80"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <rect
            x="1154"
            y="72"
            width="28"
            height="4.5"
            rx="2"
            className="fill-card stroke-foreground/80"
            strokeWidth="1.4"
          />
        </g>

        {/* Full-container horizon baseline flush with footer bottom edge */}
        <line
          x1="0"
          y1="95.2"
          x2="1280"
          y2="95.2"
          className="stroke-foreground/65"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * Compact inline micro-SVG glyph for each Product link item.
 */
function ProductInlineMicroSvg({ slug }: { slug: ProductSlug }) {
  if (slug === "threadboard") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-4 shrink-0 overflow-visible"
      >
        <rect
          x="2"
          y="3"
          width="11"
          height="14"
          rx="2.5"
          className="fill-surface stroke-foreground/75"
          strokeWidth="1.3"
        />
        <rect
          x="10"
          y="7"
          width="8"
          height="8"
          rx="2"
          className="fill-brand-purple-soft stroke-brand-purple transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (slug === "fakeapi") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-4 shrink-0 overflow-visible"
      >
        <rect
          x="2"
          y="6"
          width="6"
          height="8"
          rx="2"
          className="fill-surface stroke-foreground/75"
          strokeWidth="1.3"
        />
        <rect
          x="12"
          y="6"
          width="6"
          height="8"
          rx="2"
          className="fill-brand-purple-soft stroke-brand-purple"
          strokeWidth="1.3"
        />
        <path
          d="M8 10 H12"
          className="stroke-brand-purple"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (slug === "schemaflow") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-4 shrink-0 overflow-visible"
      >
        <rect
          x="2"
          y="3"
          width="6"
          height="5"
          rx="1.5"
          className="fill-surface stroke-foreground/75"
          strokeWidth="1.2"
        />
        <rect
          x="12"
          y="3"
          width="6"
          height="5"
          rx="1.5"
          className="fill-card stroke-foreground/75"
          strokeWidth="1.2"
        />
        <rect
          x="7"
          y="12"
          width="6"
          height="5"
          rx="1.5"
          className="fill-brand-purple-soft stroke-brand-purple"
          strokeWidth="1.2"
        />
        <path
          d="M5 8 C5 10.5, 9 10.5, 9 12 M15 8 C15 10.5, 11 10.5, 11 12"
          className="stroke-brand-purple"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="size-4 shrink-0 overflow-visible"
    >
      <rect
        x="4"
        y="3"
        width="12"
        height="3.5"
        rx="1.2"
        className="fill-brand-purple-soft stroke-brand-purple transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none"
        strokeWidth="1.2"
      />
      <rect
        x="3"
        y="8.2"
        width="14"
        height="3.5"
        rx="1.2"
        className="fill-card stroke-foreground/75"
        strokeWidth="1.2"
      />
      <rect
        x="2"
        y="13.5"
        width="16"
        height="3.5"
        rx="1.2"
        className="fill-surface stroke-foreground/75 transition-transform duration-200 group-hover:translate-y-0.5 motion-reduce:transition-none"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/**
 * Clean, structured multi-column footer matching the Hero atmospheric theme,
 * server-rendered SVG doodles, static controls, and card-free Products link list.
 */
export function SiteFooter() {
  return (
    <footer
      id="site-footer"
      className="relative w-full overflow-hidden border-t border-border bg-background text-foreground [content-visibility:auto] [contain-intrinsic-size:auto_420px]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-purple/45 to-transparent"
      />
      <div
        aria-hidden="true"
        className="hero-white-gradient pointer-events-none absolute inset-0 rotate-180 opacity-85"
      />
      <div
        aria-hidden="true"
        className="notion-grid-corner pointer-events-none absolute inset-0 opacity-55"
      />

      <div className="site-container relative pt-10 pb-0 sm:pt-12 sm:pb-0">
        <div className="grid gap-10 md:grid-cols-12 md:items-start md:gap-8">
          <div className="flex flex-col items-start md:col-span-5">
            <a
              href="#top"
              aria-label="Threadboard — back to top"
              className="inline-flex min-h-11 items-center rounded-full py-1 transition-colors hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
            >
              <BrandLogo size={40} className="size-10 rounded-full" />
            </a>

            <p className="mt-3 max-w-[21rem] text-balance font-heading text-lg font-semibold tracking-tight text-foreground">
              Capture thoughts <FooterWordDoodle variant="underline">simply</FooterWordDoodle>. Let
              your ideas <FooterWordDoodle variant="loop">expand</FooterWordDoodle>.
            </p>

            <p className="mt-1.5 max-w-[19.5rem] text-pretty text-xs leading-relaxed text-muted-foreground">
              Built for fast daily notes, modular structure, and open-source longevity.
            </p>

            <div className="macos-glass mt-4 inline-flex h-12 items-center rounded-full p-1.5">
              <a
                href="https://github.com/Karelaking"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Open Source by Karelaking (opens in a new tab)"
                className="inline-flex h-9 w-[158px] items-center justify-center gap-1.5 rounded-full bg-brand-purple px-3.5 text-xs font-medium text-brand-purple-foreground transition-colors hover:bg-brand-purple/90 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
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

          <div className="grid grid-cols-1 gap-7 sm:grid-cols-3 sm:gap-8 md:col-span-7">
            <div>
              <h2 className="flex items-center gap-2 border-b border-border/80 pb-2 font-heading text-base font-semibold tracking-tight text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                  <PikaIcon icon={LayerThreeIcon} className="size-3.5" aria-hidden="true" />
                </span>
                <span>Other projects</span>
              </h2>
              <nav aria-label="Footer other projects" className="mt-3">
                <ul className="flex flex-col gap-1">
                  {FOOTER_PRODUCTS.map((product) => (
                    <li key={product.name}>
                      <a
                        href={product.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex min-h-11 items-center gap-2 rounded-md px-1 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-9"
                      >
                        <ProductInlineMicroSvg slug={product.slug} />
                        <span className="transition-colors group-hover:text-brand-purple">
                          {product.name}
                        </span>
                        <PikaIcon
                          icon={ArrowRightIcon}
                          className="size-3 shrink-0 -rotate-45 opacity-55 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 motion-reduce:transition-none"
                          aria-hidden="true"
                        />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            <div>
              <h2 className="flex items-center gap-2 border-b border-border/80 pb-2 font-heading text-base font-semibold tracking-tight text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                  <PikaIcon icon={GridDashboard02Icon} className="size-3.5" aria-hidden="true" />
                </span>
                <span>Workspace</span>
              </h2>
              <nav aria-label="Footer workspace links" className="mt-3">
                <ul className="flex flex-col gap-1">
                  {WORKSPACE_LINKS.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        className="inline-flex min-h-11 items-center rounded-md px-1 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-9"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            <div>
              <h2 className="flex items-center gap-2 border-b border-border/80 pb-2 font-heading text-base font-semibold tracking-tight text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                  <PikaIcon icon={GithubIcon} className="size-3.5" aria-hidden="true" />
                </span>
                <span>Open Source</span>
              </h2>
              <nav aria-label="Footer open-source links" className="mt-3">
                <ul className="flex flex-col gap-1">
                  {OPEN_SOURCE_LINKS.map((item) => (
                    <li key={item.label}>
                      <a
                        href={item.href}
                        {...(item.external
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : undefined)}
                        className="group inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-9"
                      >
                        {item.external && (
                          <PikaIcon
                            icon={GithubIcon}
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{item.label}</span>
                        {item.external && (
                          <>
                            <PikaIcon
                              icon={ArrowRightIcon}
                              className="size-3 shrink-0 -rotate-45 opacity-55 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 motion-reduce:transition-none"
                              aria-hidden="true"
                            />
                            <span className="sr-only"> (opens in a new tab)</span>
                          </>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-6 mb-2 flex justify-end">
          <a
            href="#top"
            aria-label="Back to top"
            className="inline-flex size-11 items-center justify-center rounded-full border border-brand-purple-foreground/35 bg-brand-purple/90 text-brand-purple-foreground transition-colors hover:bg-brand-purple focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <PikaIcon
              icon={ArrowUpIcon}
              data-icon="inline-start"
              className="size-4"
              aria-hidden="true"
            />
          </a>
        </div>

        <FooterHeroEchoDoodle />
      </div>
    </footer>
  );
}
