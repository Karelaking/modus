import * as React from "react";
import "./landing-animations.css";

export { ClosingCtaButton, HeroCtaWithPlanes } from "@/components/notion-visuals-client";

/**
 * Wide, sleek Notion-inspired monochrome editorial SVG illustration:
 * spans the full viewport width with generous airy spacing between a front-facing
 * boy drafting notes at center, stacked & angled books, a rich steaming coffee mug,
 * floating Markdown/canvas cards, and swaying potted plants on the right—all resting
 * flat directly along the bottom screen horizon without any separate table.
 * Rendered as pure SSR HTML + CSS compositor animations (zero client JS hydration cost).
 */
export function HeroWorkspaceIllustration() {
  return (
    <div aria-hidden="true" className="relative w-full overflow-hidden select-none">
      <svg
        viewBox="-90 0 1460 248"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-[96px] w-full sm:h-[128px] md:h-auto"
      >
        {/* ================================================================
            1. Brain-Connected Smoke-Trail Loop Idea Lines + Floating Cards
            ================================================================ */}
        <path
          d="M612 36 C568 42, 530 46, 502 32 C482 22, 490 6, 506 8 C524 10, 524 34, 496 44 C458 58, 428 96, 396 109"
          className="modus-anim-dash stroke-brand-purple/65"
          strokeWidth="1.65"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />

        <g className="modus-anim-float">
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
        </g>

        <path
          d="M668 36 C712 42, 750 46, 778 32 C798 22, 790 6, 774 8 C756 10, 756 34, 784 42 C816 50, 850 48, 884 54"
          className="modus-anim-dash stroke-brand-purple/65"
          strokeWidth="1.65"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />

        <g
          className="modus-anim-float"
          style={{ animationDelay: "0.7s", animationDuration: "6.2s" }}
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
        </g>

        {/* ================================================================
            2. Center Front-Facing Boy Grounded on Bottom Horizon (y=247.2)
            ================================================================ */}
        <g>
          <path
            d="M582 247.2 L587 146 C589 124, 691 124, 693 146 L698 247.2"
            className="fill-surface stroke-foreground/85"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          <g>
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
            <path
              d="M575 247.2 C575 154, 588 106, 619 101 L661 101 C692 106, 705 154, 705 247.2 Z"
              className="fill-[var(--ink-figure)] stroke-foreground/90 dark:fill-[oklch(0.28_0.006_280)]"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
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

            <path
              d="M629 82 L628 108 C635 114, 645 114, 652 108 L651 82 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M619 101 C627 115, 653 115, 661 101 C652 106, 628 106, 619 101 Z"
              className="fill-[var(--paper-figure)] stroke-[var(--ink-figure)] dark:stroke-foreground/90"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />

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

              <path
                d="M623 51 Q629 49, 635 51 M645 51 Q651 49, 657 51"
                className="stroke-[var(--ink-figure)]"
                strokeWidth="1.45"
                strokeLinecap="round"
              />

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

              <g transform="translate(640, 62.2)">
                <g className="modus-anim-blink">
                  <circle cx="-11" cy="0" r="1.5" className="fill-[var(--ink-figure)]" />
                  <circle cx="11" cy="0" r="1.5" className="fill-[var(--ink-figure)]" />
                </g>
              </g>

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

          <path
            d="M446 196 C442 185, 452 175, 446 164 C442 154, 451 145, 447 135"
            className="modus-anim-steam stroke-muted-foreground/80"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M455 195 C462 182, 450 171, 457 158 C463 147, 453 138, 456 126"
            className="modus-anim-steam stroke-muted-foreground/85"
            style={{ animationDelay: "0.75s", animationDuration: "3.3s" }}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M465 197 C471 186, 461 177, 467 166 C472 156, 464 147, 466 138"
            className="modus-anim-steam stroke-muted-foreground/75"
            style={{ animationDelay: "1.45s", animationDuration: "3.1s" }}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M451 198 C447 188, 458 179, 453 168 C449 159, 455 151, 453 142"
            className="modus-anim-steam stroke-brand-purple/55"
            style={{ animationDelay: "2.05s", animationDuration: "2.6s" }}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>

        {/* ================================================================
            4. Open Notebook + Grounded Writing Arms & Hands at Center (cx=640)
            ================================================================ */}
        <g>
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
          <path
            d="M648 236 C658 234.5, 670 237, 682 235.5"
            pathLength={1}
            className="modus-anim-ink-line stroke-brand-purple"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          <g>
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

          <g>
            <path
              d="M691 128 C707 166, 711 203, 705 217"
              className="stroke-[var(--ink-figure)] dark:stroke-[oklch(0.28_0.006_280)]"
              strokeWidth="15"
              strokeLinecap="round"
            />
            <circle
              cx="705"
              cy="217"
              r="7.6"
              className="fill-[var(--ink-figure)] dark:fill-[oklch(0.28_0.006_280)]"
            />
            <g transform="translate(705, 217)">
              <g className="modus-anim-pen">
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
                  <path
                    d="M668 210 L650 235"
                    className="stroke-foreground"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="649.5" cy="235.5" r="2.2" className="fill-brand-purple" />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* ================================================================
            5. Right Wing: Book Stack #3 (x=806..956) & Potted Plants (x=1044..1228)
            ================================================================ */}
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

        <g>
          <ellipse cx="1106" cy="196" rx="23" ry="3.4" className="fill-[var(--ink-figure)]" />

          <g transform="translate(1106, 196)">
            <g className="modus-anim-sway">
              <g transform="translate(-1106, -196)">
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
            </g>
          </g>

          <g transform="translate(1106, 196)">
            <g className="modus-anim-sway-alt">
              <g transform="translate(-1106, -196)">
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
            </g>
          </g>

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
      </svg>
    </div>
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
      <svg
        aria-hidden="true"
        viewBox="0 0 220 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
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
        <rect
          x="104"
          y="46"
          width="2"
          height="10"
          rx="1"
          className="animate-pulse fill-brand-purple motion-reduce:animate-none"
        />
      </svg>
    );
  }

  if (step === "02") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 220 76"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
      >
        <g className="transition-transform duration-200 group-hover/step:-translate-y-0.5 motion-reduce:transition-none">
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
        </g>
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
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-18 w-full rounded-lg border border-border/80 bg-surface/60 p-2"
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

      <path
        d="M82 24 C112 24, 102 52, 132 52"
        className="stroke-brand-purple"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="132" cy="52" r="2.5" className="fill-brand-purple" />
    </svg>
  );
}

interface HeroWordDoodleProps {
  variant: "plain" | "infinite";
  children: React.ReactNode;
}

/**
 * Notion-inspired SVG doodle highlights for key hero words:
 * rendered immediately in SSR HTML without delaying LCP text paint.
 */
export function HeroWordDoodle({ variant, children }: HeroWordDoodleProps) {
  if (variant === "plain") {
    return (
      <span className="group/doodle relative inline-block text-brand-purple">
        <span className="relative z-10">{children}</span>

        <svg
          aria-hidden="true"
          viewBox="0 0 140 16"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.18em] w-full overflow-visible"
        >
          <path
            d="M2 7 C38 2, 98 3, 138 6.5"
            pathLength={1}
            className="modus-doodle-draw stroke-brand-purple"
            strokeWidth="2.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M14 13 C50 9.5, 92 10, 126 12.5"
            pathLength={1}
            className="modus-doodle-draw stroke-brand-purple/55"
            strokeWidth="1.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="modus-anim-sparkle pointer-events-none absolute -top-[0.22em] -right-[0.24em] size-[0.3em]"
        >
          <path
            d="M12 2 C12.6 8.2, 15.8 11.4, 22 12 C15.8 12.6, 12.6 15.8, 12 22 C11.4 15.8, 8.2 12.6, 2 12 C8.2 11.4, 11.4 8.2, 12 2 Z"
            className="fill-brand-purple/80"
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
        viewBox="0 0 200 72"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -inset-x-[0.14em] -inset-y-[0.02em] h-[calc(100%+0.04em)] w-[calc(100%+0.28em)] overflow-visible"
      >
        <path
          d="M18 16 C72 5, 162 7, 188 28 C202 44, 174 63, 102 65 C34 67, 4 53, 8 34 C12 20, 42 14, 74 13"
          pathLength={1}
          className="modus-doodle-draw stroke-brand-purple/75"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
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
  if (variant === "loop") {
    return (
      <span className="group/doodle relative me-[0.14em] inline-block text-brand-purple">
        <span className="relative z-10">{children}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 160 56"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="pointer-events-none absolute -inset-x-[0.14em] -inset-y-[0.06em] h-[calc(100%+0.12em)] w-[calc(100%+0.28em)] overflow-visible"
        >
          <path
            d="M16 14 C62 4, 132 6, 150 22 C160 35, 138 50, 82 52 C28 53, 4 42, 8 27 C12 16, 36 11, 64 11"
            pathLength={1}
            className="modus-doodle-draw stroke-brand-purple/90 forced-colors:stroke-current"
            strokeWidth="2.1"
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
        viewBox="0 0 120 14"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute -bottom-[0.06em] left-0 h-[0.2em] w-full overflow-visible"
      >
        <path
          d="M2 7 C36 2.5, 84 3, 118 6.5"
          pathLength={1}
          className="modus-doodle-draw stroke-brand-purple forced-colors:stroke-current"
          strokeWidth="2.2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M14 12 C44 9.5, 78 9.5, 108 11.5"
          pathLength={1}
          className="modus-doodle-draw stroke-brand-purple/65 forced-colors:stroke-current"
          strokeWidth="1.55"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

/**
 * Monochrome + brand-purple editorial SVG illustration for Vault Onboarding:
 * depicts a local folder holding crisp .md sheets, a floating draggable Notion block
 * card with drag-grip dots, and a site-managed .modus/config.json sync loop.
 */
export function VaultOnboardingIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group relative w-full overflow-hidden rounded-lg border border-border bg-surface/65 px-2.5 pt-2.5 pb-2 select-none"
    >
      <svg
        viewBox="0 0 380 168"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mx-auto block h-24 w-full max-w-[17rem] sm:h-28"
      >
        <line
          x1="20"
          y1="146"
          x2="360"
          y2="146"
          className="stroke-border"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        <path
          d="M174 88 C208 48, 226 68, 244 82"
          className="modus-anim-dash stroke-brand-purple/65"
          strokeWidth="1.6"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />

        <path
          d="M180 116 C214 118, 224 114, 246 112"
          className="modus-anim-dash stroke-foreground/45"
          style={{ animationDuration: "3s" }}
          strokeWidth="1.45"
          strokeDasharray="3.5 3.5"
          strokeLinecap="round"
        />

        <g>
          <path
            d="M42 62 C42 56, 46 52, 52 52 H88 L98 62 H166 C172 62, 176 66, 176 72 V136 C176 142, 172 146, 166 146 H52 C46 146, 42 142, 42 136 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          <g className="modus-anim-float-gentle">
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
          </g>

          <g
            className="modus-anim-float"
            style={{ animationDelay: "0.4s", animationDuration: "4.2s" }}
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
          </g>

          <path
            d="M36 80 C36 74, 40 70, 46 70 H172 C178 70, 182 74, 182 80 L176 138 C175 143, 171 146, 166 146 H52 C47 146, 43 143, 42 138 Z"
            className="fill-card stroke-foreground/85"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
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
            Threadboard-Vault/
          </text>
        </g>

        <g
          className="modus-anim-float-gentle"
          style={{ animationDelay: "0.6s", animationDuration: "4.8s" }}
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
          <circle cx="249" cy="75" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="75" r="1.4" className="fill-brand-purple" />
          <circle cx="249" cy="81" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="81" r="1.4" className="fill-brand-purple" />
          <circle cx="249" cy="87" r="1.4" className="fill-brand-purple" />
          <circle cx="254" cy="87" r="1.4" className="fill-brand-purple" />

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
        </g>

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
      </svg>
    </div>
  );
}
