"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { PikaIcon } from "@pikaicons/react";
import { ArrowRightIcon, LayerThreeIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Wide, sleek Notion-inspired monochrome editorial SVG illustration:
 * spans the full viewport width with generous airy spacing between a front-facing
 * boy drafting notes at center, stacked & angled books, a rich steaming coffee mug,
 * floating Markdown/canvas cards, and swaying potted plants on the right—all resting
 * flat directly along the bottom screen horizon without any separate table.
 */
export function HeroWorkspaceIllustration() {
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      whileHover="hovered"
      className="relative w-full overflow-hidden select-none"
    >
      <motion.svg
        viewBox="-90 0 1460 248"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-[96px] w-full sm:h-[128px] md:h-auto"
      >
        {/* ================================================================
            1. Brain-Connected Smoke-Trail Loop Idea Lines + Floating Cards
            ================================================================ */}
        {/* Animated loop-de-loop idea trail radiating left from his brain/head to lowered .md card */}
        <motion.path
          d="M612 36 C568 42, 530 46, 502 32 C482 22, 490 6, 506 8 C524 10, 524 34, 496 44 C458 58, 428 96, 396 109"
          className="stroke-brand-purple/65"
          strokeWidth="1.65"
          strokeDasharray="5 5"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -20] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }}
        />

        <motion.g
          animate={{ y: [0, -3.5, 0] }}
          transition={{ duration: 5.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect
            x="246"
            y="76"
            width="148"
            height="68"
            rx="10"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="259"
            y="88"
            width="44"
            height="13"
            rx="4"
            className="fill-brand-purple-soft stroke-brand-purple/40"
            strokeWidth="1"
          />
          <rect x="265" y="93" width="32" height="3" rx="1.5" className="fill-brand-purple" />
          <path
            d="M259 112 H372 M259 122 H350 M259 132 H322"
            className="stroke-muted-foreground/60"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="378"
            cy="109"
            r="5"
            className="fill-brand-purple-soft stroke-brand-purple"
            strokeWidth="1.4"
          />
        </motion.g>

        {/* Animated loop-de-loop idea trail radiating right from his brain/head to Canvas card */}
        <motion.path
          d="M668 36 C712 42, 750 46, 778 32 C798 22, 790 6, 774 8 C756 10, 756 34, 784 42 C816 50, 850 48, 884 54"
          className="stroke-brand-purple/65"
          strokeWidth="1.65"
          strokeDasharray="5 5"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -20] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }}
        />

        <motion.g
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 6.2, delay: 0.7, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect
            x="886"
            y="22"
            width="144"
            height="66"
            rx="10"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="902"
            y="35"
            width="44"
            height="18"
            rx="4"
            className="fill-surface stroke-foreground/75"
            strokeWidth="1.3"
          />
          <rect
            x="909"
            y="42"
            width="24"
            height="3"
            rx="1.5"
            className="fill-muted-foreground/60"
          />
          <path
            d="M946 44 C959 44, 957 62, 971 62"
            className="stroke-brand-purple"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <rect
            x="971"
            y="53"
            width="42"
            height="20"
            rx="4"
            className="fill-brand-purple-soft stroke-brand-purple/75"
            strokeWidth="1.3"
          />
          <circle
            cx="902"
            cy="55"
            r="5"
            className="fill-brand-purple-soft stroke-brand-purple"
            strokeWidth="1.4"
          />
          <path
            d="M916 69 H958"
            className="stroke-muted-foreground/55"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </motion.g>

        {/* ================================================================
            2. Center Front-Facing Boy Grounded on Bottom Horizon (y=247.2)
            ================================================================ */}
        <g>
          {/* Minimalist chair backrest grounded straight down to y=247.2 */}
          <path
            d="M582 247.2 L587 146 C589 124, 691 124, 693 146 L698 247.2"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Solidly anchored torso & shoulders locked to y=247.2 so arms never detach */}
          <g>
            {/* Outer chalk silhouette outlines for both upper arms cleanly behind torso */}
            <path
              d="M589 128 C573 166, 569 203, 575 217"
              className="stroke-foreground/90"
              strokeWidth="18.5"
              strokeLinecap="round"
            />
            <path
              d="M691 128 C707 166, 711 203, 705 217"
              className="stroke-foreground/90"
              strokeWidth="18.5"
              strokeLinecap="round"
            />
            {/* Structured shoulders & sweater torso anchored flush to y=247.2 */}
            <path
              d="M575 247.2 C575 154, 588 106, 619 101 L661 101 C692 106, 705 154, 705 247.2 Z"
              className="fill-[var(--ink-figure)] stroke-foreground/90 dark:fill-[oklch(0.28_0.006_280)]"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Inner shoulder-arm seam lines for clear posture definition */}
            <path
              d="M600 138 C598 164, 598 192, 600 214"
              className="stroke-[var(--paper-figure)]/30 dark:stroke-foreground/30"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M680 138 C682 164, 682 192, 680 214"
              className="stroke-[var(--paper-figure)]/30 dark:stroke-foreground/30"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Neck joining head and shoulders seamlessly */}
            <path
              d="M629 82 L628 108 C635 114, 645 114, 652 108 L651 82 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Crisp collar cuff */}
            <path
              d="M619 101 C627 115, 653 115, 661 101 C652 106, 628 106, 619 101 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />

            {/* Front-facing boy head (centered cx=640) */}
            <g>
              <path
                d="M616 58 C609 58, 609 70, 617 71"
                className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                d="M664 58 C671 58, 671 70, 663 71"
                className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                d="M616 57 C616 34, 664 34, 664 57 C664 79, 653 92, 640 92 C627 92, 616 79, 616 57 Z"
                className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {/* Textured boy haircut with swept crest */}
              <path
                d="M614 57 C612 34, 622 21, 641 20 C660 20, 669 34, 666 57 C663 47, 657 42, 650 44 C644 36, 631 39, 623 48 C620 46, 616 50, 614 57 Z"
                className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M632 22 C638 14, 648 15, 652 22"
                className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
                strokeWidth="1.5"
                strokeLinecap="round"
              />

              {/* Eyebrows */}
              <path
                d="M623 51 Q629 49, 635 51 M645 51 Q651 49, 657 51"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.45"
                strokeLinecap="round"
              />

              {/* Round minimalist glasses */}
              <circle
                cx="629"
                cy="61"
                r="6.2"
                className="fill-none stroke-[var(--ink-figure)]"
                strokeWidth="1.55"
              />
              <circle
                cx="651"
                cy="61"
                r="6.2"
                className="fill-none stroke-[var(--ink-figure)]"
                strokeWidth="1.55"
              />
              <path
                d="M635.2 60.5 Q640 59, 644.8 60.5"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
              <line
                x1="622.8"
                y1="60"
                x2="616"
                y2="59"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.35"
              />
              <line
                x1="657.2"
                y1="60"
                x2="664"
                y2="59"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.35"
              />

              {/* Focused downward eyes with SVG-centered in-place blink */}
              <g transform="translate(640, 62.2)">
                <motion.g
                  animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
                  transition={{
                    duration: 4.6,
                    times: [0, 0.88, 0.92, 0.96, 1],
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <circle cx="-11" cy="0" r="1.5" className="fill-[var(--ink-figure)]" />
                  <circle cx="11" cy="0" r="1.5" className="fill-[var(--ink-figure)]" />
                </motion.g>
              </g>

              {/* Nose & calm focused expression */}
              <path
                d="M640 63 L639 70 C639 71.5, 641.5 71.5, 642 70.5"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
              <path
                d="M634 78 C638 80.5, 642 80.5, 646 78"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>

        {/* ================================================================
            3. Wide Airy Left Wing: Book Stack #1, Book Stack #2 & Steaming Mug
            ================================================================ */}
        {/* Cluster 1 (x=48..194): Far-left hardcover stack + leaning books */}
        <g>
          <rect
            x="48"
            y="231"
            width="102"
            height="16.2"
            rx="3"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="120"
            y="234"
            width="25"
            height="10"
            rx="1.5"
            className="fill-surface stroke-foreground/45"
            strokeWidth="1"
          />
          <rect
            x="56"
            y="216"
            width="86"
            height="15"
            rx="3"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect x="65" y="221.5" width="22" height="4" rx="2" className="fill-brand-purple" />
          <rect
            x="66"
            y="202"
            width="68"
            height="14"
            rx="3"
            className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.6"
          />
          <rect
            x="77"
            y="207.5"
            width="25"
            height="3"
            rx="1.5"
            className="fill-[var(--paper-figure)]/75"
          />
          <path
            d="M140 216 L146 216 L146 230 L143 227.5 L140 230 Z"
            className="fill-brand-purple"
          />

          {/* Leaning upright notebooks flat on y=247.2 */}
          <path
            d="M154 247.2 L163 190 L178 192.5 L169 247.2 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line
            x1="161"
            y1="205"
            x2="173"
            y2="207"
            className="stroke-brand-purple"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M170 247.2 L180 197 L194 200 L184 247.2 Z"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line
            x1="179"
            y1="210"
            x2="189"
            y2="212"
            className="stroke-foreground/60"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>

        {/* Cluster 2 (x=286..360): Mid-left reference books flat on y=247.2 */}
        <g>
          <rect
            x="286"
            y="233"
            width="74"
            height="14.2"
            rx="3"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="294"
            y="220"
            width="58"
            height="13"
            rx="2.8"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect x="302" y="225" width="18" height="3" rx="1.5" className="fill-brand-purple/85" />
          {/* Slim resting pen on top of book */}
          <line
            x1="306"
            y1="216.5"
            x2="342"
            y2="216.5"
            className="stroke-foreground/85"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="343" cy="216.5" r="1.8" className="fill-brand-purple" />
        </g>

        {/* Cluster 3 (x=428..484): Steaming Coffee Mug in generous open space */}
        <g>
          <rect
            x="430"
            y="242.3"
            width="50"
            height="4.9"
            rx="2.4"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.5"
          />
          <path
            d="M436 208 C424 208, 424 228, 436 228"
            className="stroke-foreground/90"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
          <path
            d="M436 202 H474 V234 C474 239.5, 466 242.3, 455 242.3 C444 242.3, 436 239.5, 436 234 V202 Z"
            className="fill-card stroke-foreground/90"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <ellipse
            cx="455"
            cy="202"
            rx="19"
            ry="4.5"
            className="fill-surface stroke-foreground/90"
            strokeWidth="1.6"
          />
          <ellipse cx="455" cy="202.4" rx="15" ry="2.7" className="fill-[var(--ink-figure)]" />

          {/* 4 lush curling aromatic coffee smoke wisps */}
          <motion.path
            d="M446 196 C442 185, 452 175, 446 164 C442 154, 451 145, 447 135"
            className="stroke-muted-foreground/80"
            strokeWidth="1.6"
            strokeLinecap="round"
            animate={{ y: [4, -8, -22], x: [0, 3, -2], opacity: [0, 0.88, 0] }}
            transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M455 195 C462 182, 450 171, 457 158 C463 147, 453 138, 456 126"
            className="stroke-muted-foreground/85"
            strokeWidth="1.75"
            strokeLinecap="round"
            animate={{ y: [4, -10, -26], x: [0, -2.5, 2.5], opacity: [0, 0.92, 0] }}
            transition={{ duration: 3.3, delay: 0.75, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M465 197 C471 186, 461 177, 467 166 C472 156, 464 147, 466 138"
            className="stroke-muted-foreground/75"
            strokeWidth="1.5"
            strokeLinecap="round"
            animate={{ y: [3, -8, -20], x: [0, 2.5, -1.5], opacity: [0, 0.82, 0] }}
            transition={{ duration: 3.1, delay: 1.45, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M451 198 C447 188, 458 179, 453 168 C449 159, 455 151, 453 142"
            className="stroke-brand-purple/55"
            strokeWidth="1.4"
            strokeLinecap="round"
            animate={{ y: [2, -9, -20], opacity: [0, 0.72, 0] }}
            transition={{ duration: 2.6, delay: 2.05, repeat: Infinity, ease: "easeInOut" }}
          />
        </g>

        {/* ================================================================
            4. Open Notebook + Grounded Writing Arms & Hands at Center (cx=640)
            ================================================================ */}
        <g>
          {/* Open front-perspective notebook flat on y=247.2 */}
          <path
            d="M578 247.2 L588 214 H692 L702 247.2 Z"
            className="fill-[var(--ink-figure)] stroke-foreground/90 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M582 244 L591 213 C608 211, 627 212, 640 216 L640 246 C624 243, 601 243, 582 244 Z"
            className="fill-card stroke-foreground/90"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M640 246 L640 216 C653 212, 672 211, 689 213 L698 244 C679 243, 656 243, 640 246 Z"
            className="fill-surface stroke-foreground/90"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M638.5 216 L641.5 216 L641.5 247.2 L640 244.8 L638.5 247.2 Z"
            className="fill-brand-purple"
          />
          <path
            d="M597 221 H630 M594 229 H632 M593 236 H626 M649 221 H684 M649 228 H686"
            className="stroke-muted-foreground/55"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <motion.path
            d="M648 236 C658 234.5, 670 237, 682 235.5"
            className="stroke-brand-purple"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1, 0] }}
            transition={{
              duration: 3.6,
              times: [0, 0.58, 0.86, 1],
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* His RIGHT arm & sculpted open hand (viewer's left) firmly holding the open book */}
          <g>
            {/* Outer forearm border only over open notebook so shoulder stays seamless */}
            <path
              d="M571 200 C571 210, 574 218, 578 222 C583 227, 593 229, 603 229"
              className="stroke-foreground/90"
              strokeWidth="18.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M589 128 C573 166, 569 203, 575 217 C579 226, 591 229, 603 229"
              className="stroke-[var(--ink-figure)] dark:stroke-[oklch(0.28_0.006_280)]"
              strokeWidth="15"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Crisp cuff */}
            <path
              d="M601 223 L607 235"
              className="stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M601 223 L607 235"
              className="stroke-[var(--paper-figure)]"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Sculpted open palm & fingers gripping the left book page */}
            <path
              d="M605 224 C612 220, 623 221, 627 226 C629 230, 625 235, 617 235 C610 235, 605 233, 604 229 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <path
              d="M617 225.5 L625 227 M616 229.5 L624 231"
              className="stroke-[var(--ink-figure)]"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <path
              d="M610 222.5 C613 218.5, 619 218.5, 621 222"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* His LEFT arm (viewer's right): stationary shoulder-to-elbow + SVG-centered writing hand & pen */}
          <g>
            <path
              d="M691 128 C707 166, 711 203, 705 217"
              className="stroke-[var(--ink-figure)] dark:stroke-[oklch(0.28_0.006_280)]"
              strokeWidth="15"
              strokeLinecap="round"
            />
            {/* Rounded elbow hinge cap locked at (705, 217) so rotation never opens a seam */}
            <circle
              cx="705"
              cy="217"
              r="7.6"
              className="fill-[var(--ink-figure)] dark:fill-[oklch(0.28_0.006_280)]"
            />
            <g transform="translate(705, 217)">
              <motion.g
                animate={{
                  rotate: [0, -2.8, 1.4, -2.2, 0],
                }}
                transition={{
                  duration: 3.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <g transform="translate(-705, -217)">
                  <path
                    d="M705 217 C700 226, 688 229, 676 229"
                    className="stroke-foreground/90"
                    strokeWidth="18.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M705 217 C700 226, 688 229, 676 229"
                    className="stroke-[var(--ink-figure)] dark:stroke-[oklch(0.28_0.006_280)]"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                  {/* Crisp angled shirt cuff */}
                  <path
                    d="M679 223 L673 235"
                    className="stroke-[var(--ink-figure)] dark:stroke-foreground/90"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M679 223 L673 235"
                    className="stroke-[var(--paper-figure)]"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  {/* Sculpted writing left hand gripping pen */}
                  <path
                    d="M675 224 C667 221, 657 223, 654 228 C653 232, 658 236, 666 235 C672 234, 676 231, 676 227 Z"
                    className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
                    strokeWidth="1.65"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M663 226.5 L656 228 M664 230.5 L657 232"
                    className="stroke-[var(--ink-figure)]"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                  />
                  {/* Sleek pen held cleanly onto the right page */}
                  <path
                    d="M668 210 L650 235"
                    className="stroke-foreground"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="649.5" cy="235.5" r="2.2" className="fill-brand-purple" />
                </g>
              </motion.g>
            </g>
          </g>
        </g>

        {/* ================================================================
            5. Right Wing: Book Stack #3 (x=806..956) & Potted Plants (x=1044..1228)
            ================================================================ */}
        {/* Cluster 5 (x=806..956): Mid-right stacked + angled leaning books */}
        <g>
          <rect
            x="806"
            y="231"
            width="102"
            height="16.2"
            rx="3"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect
            x="814"
            y="234"
            width="25"
            height="10"
            rx="1.5"
            className="fill-card stroke-foreground/45"
            strokeWidth="1"
          />
          <rect
            x="812"
            y="216"
            width="88"
            height="15"
            rx="3"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
          <rect x="864" y="221.5" width="24" height="3.8" rx="1.9" className="fill-brand-purple" />
          <rect
            x="822"
            y="202"
            width="70"
            height="14"
            rx="3"
            className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.6"
          />
          <rect
            x="833"
            y="207.5"
            width="28"
            height="3"
            rx="1.5"
            className="fill-[var(--paper-figure)]/75"
          />

          {/* Two upright angled leaning books flat on y=247.2 */}
          <path
            d="M910 247.2 L919 188 L935 190.5 L926 247.2 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line
            x1="917"
            y1="204"
            x2="930"
            y2="206"
            className="stroke-brand-purple"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M927 247.2 L937 195 L952 198 L942 247.2 Z"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line
            x1="935"
            y1="209"
            x2="946"
            y2="211"
            className="stroke-foreground/60"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>

        {/* Cluster 6a (x=1042..1172): Main Swaying Potted Plant (Vertex-Joined Stems & Leaves) */}
        <g>
          <ellipse cx="1106" cy="196" rx="23" ry="3.4" className="fill-[var(--ink-figure)]" />

          {/* Back taller foliage anchored cleanly at soil pivot (1106, 196) */}
          <g transform="translate(1106, 196)">
            <motion.g
              animate={{ rotate: [-1.1, 1.1, -1.1] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            >
              <g transform="translate(-1106, -196)">
                {/* Center upright stem (ends at 1106,140) -> leaf anchored directly at (1106,140) */}
                <path
                  d="M1106 196 C1105 174, 1107 154, 1106 140"
                  className="stroke-foreground/85"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M1106 140 C1089 124, 1090 96, 1106 82 C1122 96, 1123 124, 1106 140 Z"
                  className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M1106 140 L1106 92"
                  className="stroke-[var(--paper-figure)]/60"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />

                {/* Left tall stem (ends at 1076,152) -> leaf anchored directly at (1076,152) */}
                <path
                  d="M1102 196 C1093 177, 1084 162, 1076 152"
                  className="stroke-foreground/85"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M1076 152 C1056 150, 1042 134, 1041 115 C1059 115, 1075 130, 1076 152 Z"
                  className="fill-surface stroke-foreground/85"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M1076 152 L1049 123"
                  className="stroke-foreground/55"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />

                {/* Right tall stem (ends at 1136,152) -> leaf anchored directly at (1136,152) */}
                <path
                  d="M1110 196 C1119 177, 1128 162, 1136 152"
                  className="stroke-foreground/85"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M1136 152 C1137 130, 1153 115, 1171 115 C1170 134, 1156 150, 1136 152 Z"
                  className="fill-brand-purple-soft stroke-brand-purple/85"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M1136 152 L1163 123"
                  className="stroke-brand-purple/65"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>
            </motion.g>
          </g>

          {/* Front low foliage anchored cleanly at soil pivot (1106, 196) */}
          <g transform="translate(1106, 196)">
            <motion.g
              animate={{ rotate: [1, -1, 1] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
            >
              <g transform="translate(-1106, -196)">
                {/* Front left stem (ends at 1078,178) -> leaf anchored directly at (1078,178) */}
                <path
                  d="M1099 196 C1092 188, 1085 182, 1078 178"
                  className="stroke-foreground/85"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
                <path
                  d="M1078 178 C1060 180, 1048 170, 1046 157 C1062 157, 1075 166, 1078 178 Z"
                  className="fill-card stroke-foreground/85"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M1078 178 L1055 163"
                  className="stroke-foreground/50"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />

                {/* Front right stem (ends at 1134,178) -> leaf anchored directly at (1134,178) */}
                <path
                  d="M1113 196 C1120 188, 1127 182, 1134 178"
                  className="stroke-foreground/85"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
                <path
                  d="M1134 178 C1137 166, 1150 157, 1166 157 C1164 170, 1152 180, 1134 178 Z"
                  className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M1134 178 L1157 163"
                  className="stroke-[var(--paper-figure)]/55"
                  strokeWidth="1.15"
                  strokeLinecap="round"
                />
              </g>
            </motion.g>
          </g>

          {/* Ceramic planter pot resting completely flat on y=247.2 */}
          <path
            d="M1081 203 H1131 L1125 243 C1124 245.5, 1121 247.2, 1117 247.2 H1095 C1091 247.2, 1088 245.5, 1087 243 Z"
            className="fill-card stroke-foreground/90"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <rect
            x="1085"
            y="220"
            width="42"
            height="4.8"
            rx="2"
            className="fill-brand-purple-soft"
          />
          <rect
            x="1077"
            y="195"
            width="58"
            height="9.5"
            rx="3.5"
            className="fill-surface stroke-foreground/90"
            strokeWidth="1.7"
          />
        </g>

        {/* Cluster 6b (x=1182..1234): Small companion desk succulent on far right edge */}
        <g>
          <path
            d="M1208 214 C1208 202, 1202 192, 1196 196 C1191 199, 1195 210, 1202 214"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M1208 214 C1208 202, 1214 192, 1220 196 C1225 199, 1221 210, 1214 214"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M1208 214 C1201 200, 1202 184, 1208 178 C1214 184, 1215 200, 1208 214 Z"
            className="fill-[var(--ink-figure)] stroke-foreground/85 dark:fill-[oklch(0.28_0.006_280)]"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M1191 219 H1225 L1221 244 C1220.5 246, 1218.5 247.2, 1216 247.2 H1200 C1197.5 247.2, 1195.5 246, 1195 244 Z"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect
            x="1188"
            y="213"
            width="40"
            height="7"
            rx="3"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
          />
        </g>

        {/* ================================================================
            6. Full-Viewport Horizon Line (Device Bottom Table Surface y=247.2)
            ================================================================ */}
        <line
          x1="-90"
          y1="247.2"
          x2="1370"
          y2="247.2"
          className="stroke-foreground/85"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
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

/**
 * Calm hand-drawn purple ink doodle highlights for CTA keywords ("sketches" loop & "calm" underline).
 */
export function CtaUnderlineWord({
  variant = "underline",
  children,
}: {
  variant?: "underline" | "loop";
  children: React.ReactNode;
}) {
  const prefersReduced = useReducedMotion();

  if (variant === "loop") {
    return (
      <motion.span
        whileHover={prefersReduced ? undefined : "hovered"}
        className="relative me-[0.14em] inline-block text-brand-purple"
      >
        <span className="relative z-10">{children}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 160 56"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -inset-x-[0.14em] -inset-y-[0.06em] h-[calc(100%+0.12em)] w-[calc(100%+0.28em)] overflow-visible"
        >
          <motion.path
            d="M16 14 C62 4, 132 6, 150 22 C160 35, 138 50, 82 52 C28 53, 4 42, 8 27 C12 16, 36 11, 64 11"
            className="stroke-brand-purple/90 forced-colors:stroke-current"
            strokeWidth="2.1"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: prefersReduced ? 1 : 0.25 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.7 }}
            transition={{ duration: 0.75, ease: EASE_OUT }}
            variants={{
              hovered: { pathLength: [0.25, 1], transition: { duration: 0.7, ease: EASE_OUT } },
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
        viewBox="0 0 120 14"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.2em] w-full overflow-visible"
      >
        <motion.path
          d="M2 7 C36 2.5, 84 3, 118 6.5"
          className="stroke-brand-purple forced-colors:stroke-current"
          strokeWidth="2.2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: prefersReduced ? 1 : 0.2 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.7 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          variants={{
            hovered: { pathLength: [0.2, 1], transition: { duration: 0.6, ease: EASE_OUT } },
          }}
        />
        <motion.path
          d="M14 12 C44 9.5, 78 9.5, 108 11.5"
          className="stroke-brand-purple/65 forced-colors:stroke-current"
          strokeWidth="1.55"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: prefersReduced ? 1 : 0.2 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.7 }}
          transition={{ duration: 0.7, delay: 0.08, ease: EASE_OUT }}
          variants={{
            hovered: { pathLength: [0.2, 1], transition: { duration: 0.65, ease: EASE_OUT } },
          }}
        />
      </svg>
    </motion.span>
  );
}

/**
 * Closing CTA pill button whose circular white arrow badge rolls and rotates from right to left
 * on mouse hover / keyboard focus, then smoothly rotates back when unhovered or blurred.
 */
export function ClosingCtaButton() {
  const prefersReduced = useReducedMotion();
  const anchorRef = React.useRef<HTMLAnchorElement | null>(null);
  const labelRef = React.useRef<HTMLSpanElement | null>(null);
  const circleRef = React.useRef<HTMLSpanElement | null>(null);
  const [engaged, setEngaged] = React.useState(false);
  const [hasInteracted, setHasInteracted] = React.useState(false);
  const [layoutMetrics, setLayoutMetrics] = React.useState({
    text: 30,
    circle: -194,
    isRtl: false,
  });

  const measureShifts = React.useCallback(() => {
    const anchor = anchorRef.current;
    const label = labelRef.current;
    const circle = circleRef.current;
    if (!anchor || !label || !circle) return;

    const style = window.getComputedStyle(anchor);
    const isRtl = style.direction === "rtl";
    const padEnd = parseFloat(style.paddingInlineEnd) || parseFloat(style.paddingRight) || 6;

    if (isRtl) {
      const gap = label.offsetLeft - (circle.offsetLeft + circle.offsetWidth);
      const targetCircleX = anchor.clientWidth - padEnd - circle.offsetWidth;
      setLayoutMetrics({
        circle: targetCircleX - circle.offsetLeft,
        text: targetCircleX - gap - label.offsetWidth - label.offsetLeft,
        isRtl: true,
      });
    } else {
      const gap = circle.offsetLeft - (label.offsetLeft + label.offsetWidth);
      const targetCircleX = padEnd;
      setLayoutMetrics({
        circle: targetCircleX - circle.offsetLeft,
        text: targetCircleX + circle.offsetWidth + gap - label.offsetLeft,
        isRtl: false,
      });
    }
  }, []);

  React.useLayoutEffect(() => {
    measureShifts();
    const anchor = anchorRef.current;
    if (!anchor) return;

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureShifts) : null;
    observer?.observe(anchor);
    void document.fonts?.ready.then(measureShifts);

    return () => observer?.disconnect();
  }, [measureShifts]);

  const setActive = (next: boolean) => {
    if (prefersReduced) return;
    if (next) measureShifts();
    setHasInteracted(true);
    setEngaged(next);
  };

  const active = engaged && !prefersReduced;

  return (
    <Button
      size="lg"
      nativeButton={false}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setActive(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setActive(false);
      }}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      onClick={() => setEngaged(false)}
      render={<a ref={anchorRef} href="#how-it-works" aria-label="Try the interactive flow" />}
      className="relative h-auto min-h-12 max-w-full gap-3 overflow-hidden rounded-full bg-brand-purple py-1.5 ps-6 pe-1.5 text-sm font-medium whitespace-normal text-brand-purple-foreground shadow-[0_10px_28px_-10px_color-mix(in_oklab,var(--brand-purple)_65%,transparent)] transition-colors hover:bg-brand-purple/92 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:text-base sm:whitespace-nowrap"
    >
      <motion.span
        ref={labelRef}
        animate={
          prefersReduced
            ? { x: 0, opacity: 1 }
            : {
                x: active ? layoutMetrics.text : 0,
                opacity: hasInteracted ? (active ? [1, 0.2, 1] : [1, 0.2, 1]) : 1,
              }
        }
        transition={{
          x: { duration: 0.92, ease: EASE_OUT },
          opacity: { duration: 0.92, times: [0, 0.45, 1], ease: "easeInOut" },
        }}
        className="inline-block"
      >
        Try the interactive flow
      </motion.span>
      <motion.span
        ref={circleRef}
        aria-hidden="true"
        animate={
          prefersReduced
            ? { x: 0, rotate: 0 }
            : {
                x: active ? layoutMetrics.circle : 0,
                rotate: active ? (layoutMetrics.isRtl ? 360 : -360) : 0,
              }
        }
        transition={{ duration: 0.92, ease: EASE_OUT }}
        className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-purple shadow-xs forced-colors:border forced-colors:border-[ButtonText] dark:text-brand-purple-foreground"
      >
        <PikaIcon icon={ArrowRightIcon} className="size-4" />
      </motion.span>
    </Button>
  );
}

/**
 * Monochrome + brand-purple editorial SVG illustration for Vault Onboarding:
 * depicts a local folder holding crisp .md sheets, a floating draggable Notion block
 * card with drag-grip dots, and a site-managed .modus/config.json sync loop.
 */
export function VaultOnboardingIllustration() {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      whileHover="hovered"
      className="relative w-full overflow-hidden rounded-lg border border-border bg-surface/65 px-2.5 pt-2.5 pb-2 select-none"
    >
      <motion.svg
        viewBox="0 0 380 168"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mx-auto block h-24 w-full max-w-[17rem] sm:h-28"
      >
        {/* Subtle studio dotted desk horizon */}
        <line
          x1="20"
          y1="146"
          x2="360"
          y2="146"
          className="stroke-border"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Animated dashed sync curve from folder to floating Notion block card */}
        <motion.path
          d="M174 88 C208 48, 226 68, 244 82"
          className="stroke-brand-purple/65"
          strokeWidth="1.6"
          strokeDasharray="4 4"
          strokeLinecap="round"
          animate={prefersReduced ? undefined : { strokeDashoffset: [0, -16] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "linear" }}
        />

        {/* Animated dashed link curve from folder to lower Notion block card */}
        <motion.path
          d="M180 116 C214 118, 224 114, 246 112"
          className="stroke-foreground/45"
          strokeWidth="1.45"
          strokeDasharray="3.5 3.5"
          strokeLinecap="round"
          animate={prefersReduced ? undefined : { strokeDashoffset: [0, -14] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />

        {/* 1. Left Cluster: Local Folder + Fanned Markdown Sheets */}
        <g>
          {/* Folder back tab */}
          <path
            d="M42 62 C42 56, 46 52, 52 52 H88 L98 62 H166 C172 62, 176 66, 176 72 V136 C176 142, 172 146, 166 146 H52 C46 146, 42 142, 42 136 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Back .md note sheet peeking upward */}
          <motion.g
            animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <rect
              x="58"
              y="32"
              width="72"
              height="68"
              rx="6"
              transform="rotate(-4 58 32)"
              className="fill-surface stroke-foreground/75"
              strokeWidth="1.4"
            />
            <path
              d="M68 48 L112 45 M69 58 L104 55"
              className="stroke-muted-foreground/65"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </motion.g>

          {/* Front purple-tinted .md sheet peeking up with `#` + checklist */}
          <motion.g
            animate={prefersReduced ? undefined : { y: [0, -3.5, 0] }}
            transition={{ duration: 4.2, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
            variants={{
              hovered: { y: -5, transition: { duration: 0.3, ease: EASE_OUT } },
            }}
          >
            <rect
              x="86"
              y="24"
              width="78"
              height="74"
              rx="7"
              transform="rotate(3 86 24)"
              className="fill-card stroke-foreground/85"
              strokeWidth="1.55"
            />
            {/* Tiny .md pill tag */}
            <rect
              x="96"
              y="34"
              width="24"
              height="11"
              rx="3.5"
              className="fill-brand-purple-soft stroke-brand-purple/45"
              strokeWidth="1"
            />
            <rect x="101" y="38.2" width="14" height="2.6" rx="1.3" className="fill-brand-purple" />
            <path
              d="M96 54 H150 M96 63 H138"
              className="stroke-foreground/70"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect x="96" y="71" width="8" height="8" rx="2" className="fill-brand-purple" />
            <path
              d="M110 75 H146"
              className="stroke-muted-foreground/70"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </motion.g>

          {/* Folder front pocket */}
          <path
            d="M36 80 C36 74, 40 70, 46 70 H172 C178 70, 182 74, 182 80 L176 138 C175 143, 171 146, 166 146 H52 C47 146, 43 143, 42 138 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Subtle purple spine stripe on folder front */}
          <rect
            x="52"
            y="84"
            width="40"
            height="7"
            rx="3.5"
            className="fill-brand-purple-soft stroke-brand-purple/50"
            strokeWidth="1"
          />
          <path
            d="M52 103 H138 M52 113 H116"
            className="stroke-muted-foreground/45"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <text x="52" y="133" className="fill-muted-foreground font-mono text-[9.5px]">
            Modus-Vault/
          </text>
        </g>

        {/* 2. Floating Markdown Block Card (centered vertically on the right) */}
        <motion.g
          animate={prefersReduced ? undefined : { y: [0, 3, 0] }}
          transition={{ duration: 4.8, delay: 0.6, repeat: Infinity, ease: "easeInOut" }}
          variants={{
            hovered: { x: 3, transition: { duration: 0.3, ease: EASE_OUT } },
          }}
        >
          <rect
            x="236"
            y="54"
            width="124"
            height="68"
            rx="10"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.5"
          />
          {/* Six Notion drag-grip dots on left */}
          <circle cx="249" cy="75" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="75" r="1.4" className="fill-brand-purple" />
          <circle cx="249" cy="81" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="81" r="1.4" className="fill-brand-purple" />
          <circle cx="249" cy="87" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="87" r="1.4" className="fill-brand-purple" />

          {/* Checkbox + heading bar lines */}
          <rect x="264" y="72" width="12" height="12" rx="3.2" className="fill-brand-purple" />
          <path
            d="M266.8 78 L269 80.2 L273.2 75.5"
            className="stroke-brand-purple-foreground"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M282 78 H344 M264 96 H334 M264 106 H314"
            className="stroke-foreground/75"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </motion.g>

        {/* Minimalist hand-drawn doodle sparkles */}
        <path
          d="M204 28 V36 M200 32 H208"
          className="stroke-brand-purple"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="218" cy="70" r="2.2" className="fill-brand-purple/70" />
        <path
          d="M26 42 V48 M23 45 H29"
          className="stroke-foreground/55"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </motion.svg>
    </motion.div>
  );
}
