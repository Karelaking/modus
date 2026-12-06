"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  File02Icon,
  GithubIcon,
  GridDashboard02Icon,
  LayerThreeIcon,
} from "@pikaicons/core-free";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

type ProductSlug = "modus" | "fakeapi" | "schemaflow" | "tscollection";

const FOOTER_PRODUCTS: ReadonlyArray<{
  slug: ProductSlug;
  name: string;
  href: string;
}> = [
  {
    slug: "modus",
    name: "Modus",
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
  const prefersReduced = useReducedMotion();

  if (variant === "underline") {
    return (
      <motion.span
        whileHover={prefersReduced ? undefined : "hovered"}
        className="relative inline-block text-brand-purple"
      >
        <span className="relative z-10">{children}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 120 14"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.2em] w-full overflow-visible"
        >
          <motion.path
            d="M2 7 C36 2.5, 84 3, 118 6.5"
            className="stroke-brand-purple"
            strokeWidth="2.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 1 }}
            variants={{
              hovered: { pathLength: [0.2, 1], transition: { duration: 0.45, ease: EASE_OUT } },
            }}
          />
          <motion.path
            d="M14 12 C44 9.5, 78 9.5, 108 11.5"
            className="stroke-brand-purple/55"
            strokeWidth="1.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 1 }}
            variants={{
              hovered: { pathLength: [0.2, 1], transition: { duration: 0.5, ease: EASE_OUT } },
            }}
          />
        </svg>
      </motion.span>
    );
  }

  return (
    <motion.span
      whileHover={prefersReduced ? undefined : "hovered"}
      className="relative inline-block text-brand-purple"
    >
      <span className="relative z-10">{children}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 160 56"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -inset-x-[0.16em] -inset-y-[0.06em] h-[calc(100%+0.12em)] w-[calc(100%+0.32em)] overflow-visible"
      >
        <motion.path
          d="M16 14 C62 4, 132 6, 150 22 C160 35, 138 50, 82 52 C28 53, 4 42, 8 27 C12 16, 36 11, 64 11"
          className="stroke-brand-purple/70"
          strokeWidth="1.9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 1 }}
          variants={{
            hovered: { pathLength: [0.25, 1], transition: { duration: 0.55, ease: EASE_OUT } },
          }}
        />
      </svg>
    </motion.span>
  );
}

/**
 * Full-container, centered Notion-style footer illustration anchored flush at the
 * bottom horizon (y=95.2), echoing the hero's paper glider smoke loop, open notebook,
 * steaming coffee mug, stacked books, and swaying potted plants.
 */
export function FooterHeroEchoDoodle() {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      whileHover={prefersReduced ? undefined : "hovered"}
      className="relative mx-auto mt-4 w-full overflow-hidden select-none"
    >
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
        <motion.g
          animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
        >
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
        </motion.g>

        {/* Center Focal Scene (centered cleanly around cx=640 across desktop & mobile) */}
        {/* Animated 360° smoke-trail loop starting cleanly within mobile frame */}
        <motion.path
          d="M422 51 C446 55, 466 54, 484 44 C498 34, 490 17, 476 20 C462 23, 464 43, 490 47 C518 52, 546 38, 566 32"
          className="stroke-brand-purple/65"
          strokeWidth="1.55"
          strokeDasharray="4.5 4.5"
          strokeLinecap="round"
          animate={prefersReduced ? undefined : { strokeDashoffset: [0, -18] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          variants={{
            hovered: { strokeOpacity: 1, strokeWidth: 1.9 },
          }}
        />

        {/* Folded paper glider poised cleanly above center */}
        <g transform="translate(581, 33)">
          <motion.g
            animate={prefersReduced ? undefined : { y: [0, -2.5, 0], rotate: [0, -2, 0] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
            variants={{
              hovered: {
                x: [0, 8, 2],
                y: [0, -5.5, -2.5],
                rotate: [0, -7, -3],
                transition: { duration: 0.75, ease: EASE_OUT },
              },
            }}
          >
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
          </motion.g>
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
          <motion.path
            d="M647 85 C654 83.8, 661 85.8, 669 84.5"
            className="stroke-brand-purple"
            strokeWidth="1.55"
            strokeLinecap="round"
            initial={{ pathLength: prefersReduced ? 1 : 0.2 }}
            animate={prefersReduced ? { pathLength: 1 } : { pathLength: [0.2, 1, 1, 0.2] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </g>

        {/* Center-right Steaming Ceramic Coffee Mug resting flat on y=95.2 */}
        <g>
          <motion.path
            d="M718 58 C715 51, 722 45, 719 38"
            className="stroke-muted-foreground/80"
            strokeWidth="1.4"
            strokeLinecap="round"
            initial={{ y: 0, opacity: prefersReduced ? 0.5 : 0 }}
            animate={prefersReduced ? undefined : { y: [2, -5, -12], opacity: [0, 0.85, 0] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M725 57 C729 50, 722 44, 726 36"
            className="stroke-brand-purple/60"
            strokeWidth="1.3"
            strokeLinecap="round"
            initial={{ y: 0, opacity: prefersReduced ? 0.45 : 0 }}
            animate={prefersReduced ? undefined : { y: [2, -6, -13], opacity: [0, 0.78, 0] }}
            transition={{ duration: 3.1, delay: 0.9, repeat: Infinity, ease: "easeInOut" }}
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
            <motion.g
              animate={prefersReduced ? undefined : { rotate: [-1.4, 1.4, -1.4] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
              variants={{
                hovered: { rotate: [0, 5, -3, 0], transition: { duration: 0.9 } },
              }}
            >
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
            </motion.g>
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

        {/* Right wing floating mini Canvas node + books + companion succulent flat on y=95.2 */}
        <motion.g
          animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
          transition={{ duration: 5.8, delay: 0.6, repeat: Infinity, ease: "easeInOut" }}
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
        </motion.g>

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
          {/* Tiny companion succulent */}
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
    </motion.div>
  );
}

/**
 * Interactive liquid-droplet morph capsule matching the top navigation bar:
 * hovering GitHub Open Source triggers metaball coalescence and swaps smoothly with ThemeToggle.
 */
function FooterLiquidActionPair() {
  const prefersReduced = useReducedMotion();
  const gooFilterId = `footer-goo-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [swapped, setSwapped] = React.useState(false);
  const [hasInteracted, setHasInteracted] = React.useState(false);
  const [isCoalescing, setIsCoalescing] = React.useState(false);
  const swappedRef = React.useRef(false);
  const timerRef = React.useRef<number | null>(null);

  const triggerSwap = (nextSwapped: boolean) => {
    if (prefersReduced || swappedRef.current === nextSwapped) return;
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
  };

  const toggleShiftX = swapped ? 166 : 0;
  const githubShiftX = swapped ? -44 : 0;

  return (
    <div className="macos-glass mt-4 inline-flex h-12 items-center rounded-full p-1.5">
      <div className="relative flex items-center gap-2" onMouseLeave={() => triggerSwap(false)}>
        <svg aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
          <defs>
            <filter id={gooFilterId} x="-20%" y="-40%" width="140%" height="180%">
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
          style={{ filter: isCoalescing && !prefersReduced ? `url(#${gooFilterId})` : "none" }}
          className="pointer-events-none absolute inset-0 flex items-center gap-2"
        >
          <motion.div
            animate={
              prefersReduced
                ? { x: 0, scaleX: 1, scaleY: 1 }
                : {
                    x: toggleShiftX,
                    scaleX: hasInteracted ? (swapped ? [1, 1.32, 1.001] : [1.001, 1.32, 1]) : 1,
                    scaleY: hasInteracted ? (swapped ? [1, 0.84, 1.001] : [1.001, 0.84, 1]) : 1,
                  }
            }
            transition={liquidTransition}
            className="size-9 shrink-0 rounded-full bg-secondary"
          />
          <motion.div
            animate={
              prefersReduced
                ? { x: 0, scaleX: 1, scaleY: 1 }
                : {
                    x: githubShiftX,
                    scaleX: hasInteracted ? (swapped ? [1, 1.18, 1.001] : [1.001, 1.18, 1]) : 1,
                    scaleY: hasInteracted ? (swapped ? [1, 0.88, 1.001] : [1.001, 0.88, 1]) : 1,
                  }
            }
            transition={liquidTransition}
            className="h-9 w-[158px] shrink-0 rounded-full bg-brand-purple"
          />
        </div>

        {/* Layer B: Crisp foreground ThemeToggle + GitHub controls */}
        <motion.div
          animate={
            prefersReduced
              ? { x: 0, opacity: 1 }
              : {
                  x: toggleShiftX,
                  opacity: hasInteracted ? (swapped ? [1, 0.2, 0.999] : [0.999, 0.2, 1]) : 1,
                }
          }
          transition={dissolveTransition}
          className="relative z-10 flex size-9 shrink-0 items-center justify-center [&_button]:size-9 [&_button]:hover:bg-transparent"
        >
          <ThemeToggle />
        </motion.div>

        <motion.div
          onMouseEnter={() => triggerSwap(true)}
          animate={
            prefersReduced
              ? { x: 0, opacity: 1 }
              : {
                  x: githubShiftX,
                  opacity: hasInteracted ? (swapped ? [1, 0.2, 0.999] : [0.999, 0.2, 1]) : 1,
                }
          }
          transition={dissolveTransition}
          className="relative z-10 w-[158px] shrink-0"
        >
          <Button
            nativeButton={false}
            render={
              <a
                href="https://github.com/Karelaking"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Explore Karelaking open-source projects on GitHub"
              />
            }
            className="h-9 w-[158px] justify-center gap-1.5 rounded-full bg-transparent px-3.5 text-xs font-medium text-brand-purple-foreground shadow-none hover:bg-transparent focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <PikaIcon icon={GithubIcon} className="size-3.5 shrink-0" aria-hidden="true" />
            <span>GitHub Open Source</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </Button>
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Compact inline animated micro-SVG glyph for each Product link item.
 */
function ProductInlineMicroSvg({ slug }: { slug: ProductSlug }) {
  if (slug === "modus") {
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
        <motion.rect
          x="10"
          y="7"
          width="8"
          height="8"
          rx="2"
          className="fill-brand-purple-soft stroke-brand-purple"
          strokeWidth="1.2"
          variants={{ hovered: { x: 1.5, y: -1, transition: { duration: 0.25 } } }}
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
        <motion.path
          d="M8 10 H12"
          className="stroke-brand-purple"
          strokeWidth="1.5"
          strokeLinecap="round"
          variants={{ hovered: { pathLength: [0.3, 1], transition: { duration: 0.3 } } }}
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
        <motion.path
          d="M5 8 C5 10.5, 9 10.5, 9 12 M15 8 C15 10.5, 11 10.5, 11 12"
          className="stroke-brand-purple"
          strokeWidth="1.25"
          strokeLinecap="round"
          variants={{ hovered: { pathLength: [0.3, 1], transition: { duration: 0.4 } } }}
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
      <motion.rect
        x="4"
        y="3"
        width="12"
        height="3.5"
        rx="1.2"
        className="fill-brand-purple-soft stroke-brand-purple"
        strokeWidth="1.2"
        variants={{ hovered: { y: -1, transition: { duration: 0.25 } } }}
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
      <motion.rect
        x="2"
        y="13.5"
        width="16"
        height="3.5"
        rx="1.2"
        className="fill-surface stroke-foreground/75"
        strokeWidth="1.2"
        variants={{ hovered: { y: 1, transition: { duration: 0.25 } } }}
      />
    </svg>
  );
}

/**
 * Icon-only Back-to-top launch button with liquid-glass morphing droplet backdrop:
 * hovering coalesces the glass capsule smoothly while igniting compact exhaust puffs.
 */
function BackToTopLaunchButton() {
  const prefersReduced = useReducedMotion();
  const topFilterId = `footer-top-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [hovered, setHovered] = React.useState(false);

  const animateHover = hovered && !prefersReduced;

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

      {/* Subtle liquid-glass morphing aura droplet under the Back-to-top button */}
      <div
        aria-hidden="true"
        style={{ filter: animateHover ? `url(#${topFilterId})` : "none" }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <motion.span
          animate={
            animateHover
              ? {
                  scaleX: [1, 1.22, 0.96, 1.1],
                  scaleY: [1, 0.88, 1.14, 1.04],
                }
              : { scaleX: 1, scaleY: 1 }
          }
          transition={{ duration: 0.7, ease: [0.32, 0.08, 0.24, 1] }}
          className="size-11 rounded-full bg-brand-purple/45"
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
              onClick={() =>
                window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" })
              }
              className="relative z-10 size-11 rounded-full border border-brand-purple-foreground/35 bg-brand-purple/90 text-brand-purple-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_color-mix(in_oklab,var(--brand-purple)_55%,transparent)] backdrop-blur-md transition-colors hover:bg-brand-purple focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <motion.span
                className="inline-flex items-center justify-center"
                animate={
                  animateHover
                    ? {
                        y: [-1, -3, -1.5, -3.2, -1],
                        x: [-0.4, 0.4, -0.3, 0.3, 0],
                      }
                    : { y: 0, x: 0 }
                }
                transition={
                  animateHover
                    ? { duration: 0.42, repeat: Infinity, ease: "easeInOut" }
                    : { duration: 0.2 }
                }
              >
                <PikaIcon icon={ArrowUpIcon} className="size-4" aria-hidden="true" />
              </motion.span>
            </Button>
          }
        />
        <TooltipContent side="left" sideOffset={8}>
          Back to top
        </TooltipContent>
      </Tooltip>

      {/* Compact downward thruster jet & smoke puffs inside reserved margin */}
      {animateHover && (
        <svg
          aria-hidden="true"
          viewBox="0 0 40 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute top-full left-1/2 h-6 w-10 -translate-x-1/2 overflow-visible"
        >
          <motion.path
            d="M17 0 V10"
            className="stroke-brand-purple/80"
            strokeWidth="1.5"
            strokeLinecap="round"
            animate={{ pathLength: [0.3, 1, 0.4], opacity: [0.5, 1, 0.4] }}
            transition={{ duration: 0.4, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.path
            d="M23 0 V10"
            className="stroke-brand-purple/80"
            strokeWidth="1.5"
            strokeLinecap="round"
            animate={{ pathLength: [0.4, 1, 0.3], opacity: [0.4, 1, 0.5] }}
            transition={{ duration: 0.4, delay: 0.14, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.path
            d="M20 0 V13"
            className="stroke-foreground/75"
            strokeWidth="1.7"
            strokeLinecap="round"
            animate={{ pathLength: [0.35, 1, 0.35], opacity: [0.45, 0.95, 0.4] }}
            transition={{ duration: 0.36, delay: 0.08, repeat: Infinity, ease: "easeOut" }}
          />

          <motion.circle
            cx="20"
            cy="3"
            r="2.6"
            className="fill-brand-purple/50"
            animate={{ cy: [3, 11, 20], r: [2, 3.8, 5], opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.72, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.circle
            cx="15"
            cy="4"
            r="2.2"
            className="fill-muted-foreground/55"
            animate={{
              cx: [17, 12, 9],
              cy: [3, 11, 19],
              r: [1.8, 3.4, 4.4],
              opacity: [0, 0.75, 0],
            }}
            transition={{ duration: 0.78, delay: 0.18, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.circle
            cx="25"
            cy="4"
            r="2.2"
            className="fill-muted-foreground/55"
            animate={{
              cx: [23, 28, 31],
              cy: [3, 11, 19],
              r: [1.8, 3.4, 4.4],
              opacity: [0, 0.75, 0],
            }}
            transition={{ duration: 0.78, delay: 0.34, repeat: Infinity, ease: "easeOut" }}
          />
        </svg>
      )}
    </div>
  );
}

/**
 * Clean, structured multi-column footer matching the Hero atmospheric theme,
 * interactive SVG doodles, navbar liquid morph pill, and card-free Products link list.
 */
export function SiteFooter() {
  const prefersReduced = useReducedMotion();

  return (
    <footer
      id="site-footer"
      className="relative w-full overflow-hidden border-t border-border bg-background text-foreground"
    >
      {/* Subtle Hero atmosphere + liquid glass top hairline seam */}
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
          {/* Left Brand Column + Hero Word Doodles + Navbar Liquid Pill */}
          <div className="flex flex-col items-start md:col-span-5">
            <a
              href="#top"
              className="inline-flex min-h-11 items-center gap-3 rounded-full py-1 pe-3 font-heading text-xl font-semibold tracking-tight text-foreground transition-colors hover:text-brand-purple focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:text-2xl"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-brand-purple-soft text-brand-purple">
                <PikaIcon icon={File02Icon} className="size-5" aria-hidden="true" />
              </span>
              <span>Modus</span>
            </a>

            <p className="mt-3 max-w-[21rem] text-balance font-heading text-lg font-semibold tracking-tight text-foreground">
              Capture thoughts <FooterWordDoodle variant="underline">simply</FooterWordDoodle>. Let
              your ideas <FooterWordDoodle variant="loop">expand</FooterWordDoodle>.
            </p>

            <p className="mt-1.5 max-w-[19.5rem] text-pretty text-xs leading-relaxed text-muted-foreground">
              Built for fast daily notes, modular structure, and open-source longevity.
            </p>

            <FooterLiquidActionPair />
          </div>

          {/* Right Side: Products, Workspace & Open Source categories aligned in the same row */}
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-3 sm:gap-8 md:col-span-7">
            {/* Products Category */}
            <div>
              <h2 className="flex items-center gap-2 border-b border-border/80 pb-2 font-heading text-base font-semibold tracking-tight text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple">
                  <PikaIcon icon={LayerThreeIcon} className="size-3.5" aria-hidden="true" />
                </span>
                <span>Products</span>
              </h2>
              <nav aria-label="Footer products navigation" className="mt-3">
                <ul className="flex flex-col gap-1">
                  {FOOTER_PRODUCTS.map((product) => (
                    <li key={product.name}>
                      <motion.a
                        href={product.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={prefersReduced ? undefined : "hovered"}
                        className="group inline-flex min-h-11 items-center gap-2 rounded-md px-1 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-9"
                      >
                        <ProductInlineMicroSvg slug={product.slug} />
                        <span className="transition-colors group-hover:text-brand-purple">
                          {product.name}
                        </span>
                        <PikaIcon
                          icon={ArrowRightIcon}
                          className="size-3 shrink-0 -rotate-45 opacity-55 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </motion.a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* Workspace Category */}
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

            {/* Open Source Category */}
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
                              className="size-3 shrink-0 -rotate-45 opacity-55 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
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

        {/* Back-to-top Launch Button pinned cleanly to the bottom right */}
        <div className="relative z-10 mt-6 mb-2 flex justify-end">
          <BackToTopLaunchButton />
        </div>

        {/* Full-container, centered Hero-echo SVG anchored flush along the footer bottom */}
        <FooterHeroEchoDoodle />
      </div>
    </footer>
  );
}
