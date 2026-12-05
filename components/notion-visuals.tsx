"use client";

import * as React from "react";
import { motion } from "motion/react";
import { PikaIcon } from "@pikaicons/react";
import { ArrowRightIcon, LayerThreeIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Wide, sleek Notion-inspired monochrome editorial SVG illustration:
 * one calm writer seated at an open desk drafting Markdown notes alongside
 * linked block and canvas sketches, gently animated with Motion React.
 */
export function HeroWorkspaceIllustration() {
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      whileHover="hovered"
      className="relative mx-auto w-full max-w-xl select-none"
    >
      <motion.svg
        viewBox="0 0 640 194"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-auto w-full overflow-visible"
      >
        {/* Minimal desk horizon flush with viewport/hero bottom */}
        <line
          x1="28"
          y1="193.2"
          x2="612"
          y2="193.2"
          className="stroke-foreground/85"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Left floating connected canvas / markdown sheet */}
        <motion.g
          animate={{ y: [0, -3.5, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect
            x="64"
            y="84"
            width="126"
            height="72"
            rx="10"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="76"
            y="96"
            width="40"
            height="12"
            rx="4"
            className="fill-brand-purple-soft stroke-brand-purple/40"
            strokeWidth="1"
          />
          <rect x="82" y="100.5" width="28" height="3" rx="1.5" className="fill-brand-purple" />
          <path
            d="M76 120 H168 M76 131 H146 M76 142 H122"
            className="stroke-muted-foreground/60"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="170"
            cy="141"
            r="5.5"
            className="fill-brand-purple-soft stroke-brand-purple"
            strokeWidth="1.4"
          />
        </motion.g>

        {/* Subtle dashed link from floating sheet to the writer's open notebook */}
        <motion.path
          d="M190 124 C228 124, 246 156, 286 164"
          className="stroke-brand-purple/60"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          variants={{ hovered: { pathLength: 1, opacity: 1 } }}
        />

        {/* Steaming ceramic mug */}
        <g>
          <motion.path
            d="M236 154 C234 147, 240 143, 238 136"
            className="stroke-muted-foreground/60"
            strokeWidth="1.4"
            strokeLinecap="round"
            animate={{ y: [0, -4, -7], opacity: [0, 0.75, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
          <path
            d="M226 162 H252 V183 C252 189 247 193 242 193 H236 C231 193 226 189 226 183 V162 Z"
            className="fill-card stroke-foreground/90"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M226 168 C219 168, 218 180, 226 182"
            className="stroke-foreground/90"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>

        {/* Minimal stack of closed notebooks on far right */}
        <g>
          <rect
            x="512"
            y="176"
            width="62"
            height="18"
            rx="4"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="518"
            y="162"
            width="52"
            height="14"
            rx="3.5"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect x="524" y="167" width="18" height="3.5" rx="1.75" className="fill-brand-purple" />
        </g>

        {/* Single Notion-inspired editorial writer seated at center-right */}
        <g>
          {/* Minimal chair backrest */}
          <path
            d="M460 118 C474 122, 480 142, 476 194"
            className="stroke-foreground/85"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Sweater / torso (dark charcoal ink in both light & dark modes) */}
          <path
            d="M380 194 C376 146, 390 86, 420 77 C446 69, 468 92, 470 146 L468 194 Z"
            className="fill-[var(--ink-figure)] stroke-foreground/75"
            strokeWidth="1.5"
          />

          {/* Solid anchored neck connecting torso and head seamlessly */}
          <path
            d="M405 54 L403 83 C410 88, 421 86, 426 78 L424 56 Z"
            className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Crisp collar cuff overlapping the neck base cleanly */}
          <path
            d="M400 80 C409 91, 424 89, 431 77 C423 73, 408 74, 400 80 Z"
            className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Head profile cleanly seated onto the neck */}
          <g>
            {/* Head profile */}
            <path
              d="M392 42 C391 24, 406 11, 423 15 C437 18, 444 33, 439 49 C435 60, 422 66, 407 63 C397 60, 392 52, 392 42 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Hair */}
            <path
              d="M390 38 C387 18, 402 3, 422 5 C441 7, 451 23, 447 42 C445 50, 440 55, 433 56 C432 45, 432 33, 424 27 C414 21, 399 27, 390 38 Z"
              className="fill-[var(--ink-figure)] stroke-foreground/70"
              strokeWidth="1.2"
            />
            <circle
              cx="447"
              cy="27"
              r="8.5"
              className="fill-[var(--ink-figure)] stroke-foreground/70"
              strokeWidth="1.2"
            />
            {/* Ear */}
            <path
              d="M427 38 C432 38, 433 46, 427 47"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Minimalist round glasses & focused gaze */}
            <circle
              cx="401"
              cy="42"
              r="5"
              className="fill-none stroke-[var(--ink-figure)]"
              strokeWidth="1.4"
            />
            <circle
              cx="413"
              cy="42"
              r="5"
              className="fill-none stroke-[var(--ink-figure)]"
              strokeWidth="1.4"
            />
            <line
              x1="406"
              y1="42"
              x2="408"
              y2="42"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="1.4"
            />
            <line
              x1="418"
              y1="41.5"
              x2="426"
              y2="40"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="1.3"
            />
            <circle cx="399.5" cy="43" r="1.2" className="fill-[var(--ink-figure)]" />
            <circle cx="411.5" cy="43" r="1.2" className="fill-[var(--ink-figure)]" />
            <path
              d="M401 53 C403.5 55, 407 55, 409 53"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Left hand steadying notebook */}
          <path
            d="M392 122 C376 144, 366 164, 356 179"
            className="stroke-[var(--ink-figure)]"
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            d="M392 122 C376 144, 366 164, 356 179"
            className="stroke-[var(--paper-figure)]"
            strokeWidth="9.5"
            strokeLinecap="round"
          />
          <ellipse
            cx="353"
            cy="181"
            rx="6.5"
            ry="4"
            className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
            strokeWidth="1.6"
          />

          {/* Open perspective notebook */}
          <g>
            <path
              d="M278 194 L292 154 C312 150, 332 152, 344 159 L340 194 Z"
              className="fill-surface stroke-foreground"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path
              d="M340 194 L344 159 C357 152, 379 151, 398 155 L386 194 Z"
              className="fill-card stroke-foreground"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            {/* Purple bookmark */}
            <path
              d="M342 159 L346 159 L344 185 L341.5 182 L339 185 Z"
              className="fill-brand-purple"
            />
            <path
              d="M298 164 H326 M295 173 H331 M292 182 H321"
              className="stroke-muted-foreground/60"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M351 164 H382"
              className="stroke-muted-foreground/50"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Animated ink stroke appearing on active page */}
            <motion.path
              d="M350 174 C358 172, 368 175, 378 173"
              className="stroke-brand-purple"
              strokeWidth="1.8"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: [0, 1, 1, 0] }}
              transition={{
                duration: 3.6,
                times: [0, 0.55, 0.85, 1],
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          </g>

          {/* Animated writing right arm + pen */}
          <motion.g
            animate={{
              x: [0, 6.5, 2.5, 8.5, 0],
              y: [0, -1, 0.7, -0.7, 0],
            }}
            transition={{
              duration: 3.6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <path
              d="M432 104 C443 132, 432 156, 406 163"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="15"
              strokeLinecap="round"
            />
            <path
              d="M410 162 L393 167"
              className="stroke-[var(--paper-figure)]"
              strokeWidth="10.5"
              strokeLinecap="round"
            />
            <path
              d="M410 162 L393 167"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M396 165 C386 165, 377 169, 373 174 C379 178, 390 176, 397 171 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)]"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M387 151 L368 175"
              className="stroke-foreground"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <circle cx="367.5" cy="175.5" r="2" className="fill-brand-purple" />
          </motion.g>
        </g>
      </motion.svg>
    </motion.div>
  );
}

interface StepVisualProps {
  step: "01" | "02" | "03";
}

/**
 * Clean monochrome + purple SVG step vignette matching Notion's crisp visual language.
 */
export function StepVisualIllustration({ step }: StepVisualProps) {
  if (step === "01") {
    return (
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 220 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
        whileHover="hovered"
      >
        <rect
          x="14"
          y="10"
          width="192"
          height="56"
          rx="8"
          className="fill-card stroke-border"
          strokeWidth="1.3"
        />
        <rect x="26" y="21" width="32" height="12" rx="4" className="fill-brand-purple-soft" />
        <rect x="32" y="25.5" width="20" height="3" rx="1.5" className="fill-brand-purple" />
        <path
          d="M26 42 H132 M26 51 H98"
          className="stroke-foreground/75"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <motion.rect
          x="104"
          y="46"
          width="2"
          height="10"
          rx="1"
          className="fill-brand-purple"
          animate={{ opacity: [1, 0.2, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.svg>
    );
  }

  if (step === "02") {
    return (
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 220 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
        whileHover="hovered"
      >
        <motion.g
          variants={{ hovered: { y: -1.5 } }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          <rect
            x="14"
            y="10"
            width="192"
            height="24"
            rx="6"
            className="fill-card stroke-border"
            strokeWidth="1.3"
          />
          <rect x="24" y="17" width="10" height="10" rx="3" className="fill-brand-purple" />
          <path
            d="M26.5 22 L28.5 24 L32 20"
            className="stroke-brand-purple-foreground"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 22 H118"
            className="stroke-foreground/80"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </motion.g>
        <rect
          x="14"
          y="42"
          width="192"
          height="24"
          rx="6"
          className="fill-card stroke-border"
          strokeWidth="1.3"
        />
        <rect
          x="24"
          y="49"
          width="10"
          height="10"
          rx="3"
          className="stroke-border"
          strokeWidth="1.4"
        />
        <path
          d="M42 54 H146"
          className="stroke-muted-foreground/55"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </motion.svg>
    );
  }

  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
      whileHover="hovered"
    >
      <rect
        x="18"
        y="12"
        width="64"
        height="24"
        rx="6"
        className="fill-card stroke-foreground/75"
        strokeWidth="1.3"
      />
      <path
        d="M30 24 H70"
        className="stroke-foreground/75"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      <rect
        x="132"
        y="40"
        width="70"
        height="24"
        rx="6"
        className="fill-brand-purple-soft stroke-brand-purple"
        strokeWidth="1.3"
      />
      <path
        d="M144 52 H190"
        className="stroke-brand-purple"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      <motion.path
        d="M82 24 C112 24, 102 52, 132 52"
        className="stroke-brand-purple"
        strokeWidth="1.8"
        strokeLinecap="round"
        variants={{ hovered: { pathLength: 1 } }}
      />
      <circle cx="132" cy="52" r="2.5" className="fill-brand-purple" />
    </motion.svg>
  );
}

interface HeroWordDoodleProps {
  variant: "plain" | "infinite";
  children: React.ReactNode;
}

/**
 * Notion-inspired animated SVG doodle highlights for key hero words:
 * unified purple hand-drawn underline + sparkle on "plain" and
 * clean organic oval loop on "infinite" with generous vertical clearance.
 */
export function HeroWordDoodle({ variant, children }: HeroWordDoodleProps) {
  const [tapPulse, setTapPulse] = React.useState(0);

  if (variant === "plain") {
    return (
      <motion.span
        whileHover="hovered"
        whileTap="hovered"
        onClick={() => setTapPulse((n) => n + 1)}
        className="relative inline-block cursor-pointer text-brand-purple"
      >
        <span className="relative z-10">{children}</span>

        {/* Hand-drawn Notion-style animated double underline (draws on load + replays on tap/hover) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 140 16"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.18em] w-full overflow-visible"
        >
          <motion.path
            key={`plain-top-${tapPulse}`}
            d="M2 7 C38 2, 98 3, 138 6.5"
            className="stroke-brand-purple"
            strokeWidth="2.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0.12, opacity: 0.7 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.75, ease: EASE_OUT }}
            variants={{
              hovered: { pathLength: [0.25, 1], transition: { duration: 0.45, ease: EASE_OUT } },
            }}
          />
          <motion.path
            key={`plain-bot-${tapPulse}`}
            d="M14 13 C50 9.5, 92 10, 126 12.5"
            className="stroke-brand-purple/55"
            strokeWidth="1.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0.1, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, delay: 0.18, ease: EASE_OUT }}
          />
        </svg>

        {/* Subtle animated hand-drawn doodle sparkle */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -top-[0.22em] -right-[0.24em] size-[0.3em]"
          animate={{ scale: [0.92, 1.16, 0.92], rotate: [0, 10, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M12 2 C12.6 8.2, 15.8 11.4, 22 12 C15.8 12.6, 12.6 15.8, 12 22 C11.4 15.8, 8.2 12.6, 2 12 C8.2 11.4, 11.4 8.2, 12 2 Z"
            className="fill-brand-purple/80"
          />
        </motion.svg>
      </motion.span>
    );
  }

  return (
    <motion.span
      whileHover="hovered"
      whileTap="hovered"
      onClick={() => setTapPulse((n) => n + 1)}
      className="relative inline-block cursor-pointer text-brand-purple"
    >
      <span className="relative z-10">{children}</span>

      {/* Notion-style hand-drawn organic highlight loop circling "infinite" (draws on load + replays on tap/hover) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 72"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -inset-x-[0.14em] -inset-y-[0.02em] h-[calc(100%+0.04em)] w-[calc(100%+0.28em)] overflow-visible"
      >
        <motion.path
          key={`infinite-loop-${tapPulse}`}
          d="M18 16 C72 5, 162 7, 188 28 C202 44, 174 63, 102 65 C34 67, 4 53, 8 34 C12 20, 42 14, 74 13"
          className="stroke-brand-purple/75"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0.12, opacity: 0.65 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.2, ease: EASE_OUT }}
          variants={{
            hovered: {
              pathLength: [0.3, 1],
              transition: { duration: 0.5, ease: EASE_OUT },
            },
          }}
        />
      </svg>
    </motion.span>
  );
}

function buildCornerFlightPath(sx: number, sy: number, landX: number): string {
  // Mid-flight 360° loop sits cleanly left of the button in open hero space, then levels out at y=-1
  // strictly outside the button edge (x = -28) so it glides onto the top edge from the side.
  const lx = Math.min(Math.round(sx * 0.45), -145);
  const ly = Math.max(Math.round(sy * 0.34), 48);

  return [
    `M ${sx} ${sy}`,
    `C ${Math.round(sx * 0.72)} ${Math.round(sy * 0.85)}, ${lx + 65} ${ly + 72}, ${lx + 28} ${ly + 14}`,
    `C ${lx + 52} ${ly - 18}, ${lx + 22} ${ly - 48}, ${lx - 12} ${ly - 42}`,
    `C ${lx - 46} ${ly - 36}, ${lx - 48} ${ly + 16}, ${lx + 10} ${ly + 24}`,
    `C ${lx + 65} ${Math.round(ly * 0.45)}, -95 -1, -28 -1`,
    `L ${landX} -1`,
  ].join(" ");
}

function PaperAirplaneSvg() {
  return (
    <svg
      viewBox="0 0 46 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block h-[24px] w-[46px]"
    >
      {/* True side-view folded paper glider with flat horizontal bottom keel at y=22 */}
      <path
        d="M3 5 L44 22 L10 16 Z"
        className="fill-card stroke-foreground"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M10 16 L44 22 L13 22 Z"
        className="fill-brand-purple-soft stroke-brand-purple"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M6 22 L44 22"
        className="stroke-foreground"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface HoverExhaustSmokeProps {
  level: number;
}

/**
 * Progressive vapor puffs streaming backward from the plane tail while the user
 * holds hover over a CTA button; density, size, and plume length build over time.
 */
function HoverExhaustSmoke({ level }: HoverExhaustSmokeProps) {
  if (level <= 0) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none absolute top-0 -left-14 h-8 w-16 overflow-visible"
    >
      {/* Level 1: light initial puff from tail */}
      <motion.circle
        cx="54"
        cy="20"
        r="2.6"
        className="fill-brand-purple/45"
        animate={{ cx: [56, 40, 32], cy: [21, 16, 12], r: [2.2, 3.6, 4.4], opacity: [0, 0.7, 0] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeOut" }}
      />

      {/* Level 2: denser secondary curl */}
      {level >= 2 && (
        <>
          <motion.circle
            cx="50"
            cy="20"
            r="3.2"
            className="fill-muted-foreground/45"
            animate={{
              cx: [54, 34, 22],
              cy: [20, 14, 9],
              r: [2.5, 4.6, 5.8],
              opacity: [0, 0.75, 0],
            }}
            transition={{ duration: 1.05, delay: 0.22, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.path
            d="M55 21 Q44 18 36 14"
            className="stroke-brand-purple/50"
            strokeWidth="1.6"
            strokeLinecap="round"
            animate={{ pathLength: [0.2, 1, 0.2], opacity: [0.2, 0.75, 0] }}
            transition={{ duration: 0.95, repeat: Infinity, ease: "easeOut" }}
          />
        </>
      )}

      {/* Level 3: thicker multi-cloud exhaust */}
      {level >= 3 && (
        <>
          <motion.circle
            cx="48"
            cy="21"
            r="4.2"
            className="fill-brand-purple/35"
            animate={{
              cx: [54, 28, 12],
              cy: [21, 15, 7],
              r: [3, 5.5, 7],
              opacity: [0, 0.82, 0],
            }}
            transition={{ duration: 1.15, delay: 0.12, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.circle
            cx="50"
            cy="18"
            r="3.4"
            className="fill-foreground/25"
            animate={{
              cx: [53, 30, 16],
              cy: [19, 12, 5],
              r: [2.4, 4.8, 6.2],
              opacity: [0, 0.65, 0],
            }}
            transition={{ duration: 1.1, delay: 0.45, repeat: Infinity, ease: "easeOut" }}
          />
        </>
      )}

      {/* Level 4: heavy sustained plume */}
      {level >= 4 && (
        <>
          <motion.circle
            cx="46"
            cy="20"
            r="5"
            className="fill-muted-foreground/40"
            animate={{
              cx: [54, 20, 2],
              cy: [21, 13, 3],
              r: [3.2, 6.4, 8.2],
              opacity: [0, 0.88, 0],
            }}
            transition={{ duration: 1.25, delay: 0.3, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.path
            d="M56 21 C42 20, 26 14, 8 6"
            className="stroke-brand-purple/45"
            strokeWidth="2.4"
            strokeLinecap="round"
            animate={{ pathLength: [0.15, 1], opacity: [0.15, 0.85, 0] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeOut" }}
          />
        </>
      )}
    </svg>
  );
}

interface FlightLayerProps {
  mirrored?: boolean;
  delay?: number;
  hoverLevel: number;
}

/**
 * Shared 1:1 coordinate flight layer anchored directly on top of a CTA button.
 * Dynamically measures hero bounds so planes visibly take off from bottom-left and bottom-right
 * screen corners, complete a 360° mid-flight loop clear of hero copy, land flush on top of each
 * button, retract takeoff smoke after landing, and emit denser exhaust smoke while hovered.
 */
function ButtonFlightLayer({ mirrored = false, delay = 0.1, hoverLevel }: FlightLayerProps) {
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const [flightPath, setFlightPath] = React.useState<string | null>(null);

  React.useEffect(() => {
    const el = anchorRef.current;
    if (!el) return;
    const section = el.closest("section");
    if (!section) return;

    const updatePath = () => {
      const btnRect = el.getBoundingClientRect();
      const secRect = section.getBoundingClientRect();
      const sx = mirrored
        ? Math.round(btnRect.right - secRect.right - 12)
        : Math.round(secRect.left - btnRect.left - 12);
      const sy = Math.round(secRect.bottom - btnRect.top - 12);
      const landX = Math.min(Math.round(btnRect.width * 0.36), 68);
      setFlightPath(buildCornerFlightPath(sx, sy, landX));
    };

    updatePath();
    const observer = new ResizeObserver(updatePath);
    observer.observe(section);
    return () => observer.disconnect();
  }, [mirrored]);

  const flightDuration = 2.55;
  const flightTransition = {
    duration: flightDuration,
    delay,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  return (
    <div
      ref={anchorRef}
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 z-20 hidden h-0 w-full overflow-visible sm:block ${
        mirrored ? "right-0 left-auto -scale-x-100" : ""
      }`}
    >
      {flightPath && (
        <>
          {/* Synchronized dashed takeoff smoke trail that dissolves cleanly after landing */}
          <svg
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="block h-px w-px overflow-visible"
          >
            <motion.path
              d={flightPath}
              className="stroke-brand-purple/60"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeDasharray="5 5"
              initial={{ pathLength: 0, pathOffset: 0, opacity: 0.85 }}
              animate={{ pathLength: 1, pathOffset: 1, opacity: 0 }}
              transition={{
                pathLength: flightTransition,
                pathOffset: {
                  duration: 0.95,
                  delay: delay + flightDuration + 0.08,
                  ease: "easeInOut",
                },
                opacity: {
                  duration: 0.95,
                  delay: delay + flightDuration + 0.08,
                  ease: "easeOut",
                },
              }}
            />
          </svg>

          {/* Side-view paper airplane + hover exhaust smoke emitter */}
          <motion.div
            className="absolute top-0 left-0 h-[24px] w-[46px]"
            style={{
              offsetPath: `path("${flightPath}")`,
              offsetRotate: "auto",
              offsetAnchor: "50% 92%",
              transformOrigin: "50% 92%",
            }}
            initial={{ offsetDistance: "0%" }}
            animate={{ offsetDistance: "100%" }}
            transition={{
              offsetDistance: flightTransition,
            }}
            variants={{
              hovered: {
                y: -2,
                rotate: -4,
                transition: { type: "spring", stiffness: 320, damping: 20 },
              },
            }}
          >
            <HoverExhaustSmoke level={hoverLevel} />
            <PaperAirplaneSvg />
          </motion.div>
        </>
      )}
    </div>
  );
}

function useHoverDensity() {
  const [hovered, setHovered] = React.useState(false);
  const [level, setLevel] = React.useState(0);

  React.useEffect(() => {
    if (!hovered) {
      return;
    }
    const id = window.setInterval(() => {
      setLevel((prev) => (prev < 4 ? prev + 1 : 4));
    }, 450);
    return () => window.clearInterval(id);
  }, [hovered]);

  const onMouseEnter = () => {
    setHovered(true);
    setLevel(1);
  };

  const onMouseLeave = () => {
    setHovered(false);
    setLevel(0);
  };

  return { level, onMouseEnter, onMouseLeave };
}

/**
 * Hero CTA button row with corner-to-button paper airplanes and progressive
 * exhaust smoke density as users hover each button.
 */
export function HeroCtaWithPlanes() {
  const leftHover = useHoverDensity();
  const rightHover = useHoverDensity();

  return (
    <div className="mt-2 flex w-full flex-col items-center justify-center gap-2.5 sm:mt-6 sm:w-auto sm:flex-row sm:gap-4">
      {/* Primary CTA: plane loops from bottom-left corner onto button top */}
      <motion.div
        whileHover="hovered"
        onMouseEnter={leftHover.onMouseEnter}
        onMouseLeave={leftHover.onMouseLeave}
        className="relative"
      >
        <ButtonFlightLayer delay={0.12} hoverLevel={leftHover.level} />
        <Button
          size="lg"
          nativeButton={false}
          render={<a href="#how-it-works" aria-label="Explore live workflow" />}
          className="relative z-10 h-11 gap-2.5 rounded-full bg-brand-purple px-6 text-sm font-medium text-brand-purple-foreground shadow-sm hover:bg-brand-purple/90 sm:text-base"
        >
          <PikaIcon icon={LayerThreeIcon} className="size-4 shrink-0" aria-hidden="true" />
          <span>Explore live workflow</span>
        </Button>
      </motion.div>

      {/* Secondary CTA: subtle bordered pill matching navbar and primary CTA geometry */}
      <motion.div
        whileHover="hovered"
        onMouseEnter={rightHover.onMouseEnter}
        onMouseLeave={rightHover.onMouseLeave}
        className="relative"
      >
        <ButtonFlightLayer mirrored delay={0.32} hoverLevel={rightHover.level} />
        <Button
          variant="outline"
          size="lg"
          nativeButton={false}
          render={<a href="#use-cases" aria-label="See who it is for" />}
          className="relative z-10 h-11 gap-2 rounded-full border-border/75 bg-surface/65 px-6 text-sm font-medium text-foreground/85 hover:bg-card hover:text-foreground sm:bg-card/85 sm:text-base"
        >
          <span>See who it&apos;s for</span>
          <PikaIcon icon={ArrowRightIcon} className="size-4 shrink-0" aria-hidden="true" />
        </Button>
      </motion.div>
    </div>
  );
}
