"use client";

import * as React from "react";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import { ArrowRightIcon, FolderIcon, LayerThreeIcon } from "@pikaicons/core-free";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

function buildCornerFlightPath(sx: number, sy: number, landX: number): string {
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

function HoverExhaustSmoke({ level }: { level: number }) {
  if (level <= 0) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none absolute top-0 -left-14 h-8 w-16 overflow-visible"
    >
      <circle cx="54" cy="20" r="2.6" className="modus-smoke-puff fill-brand-purple/45" />
      {level >= 2 && (
        <circle
          cx="50"
          cy="20"
          r="3.2"
          style={{ animationDelay: "0.22s" }}
          className="modus-smoke-puff fill-muted-foreground/45"
        />
      )}
      {level >= 3 && (
        <circle
          cx="48"
          cy="21"
          r="4.2"
          style={{ animationDelay: "0.12s" }}
          className="modus-smoke-puff fill-brand-purple/35"
        />
      )}
      {level >= 4 && (
        <circle
          cx="46"
          cy="20"
          r="5"
          style={{ animationDelay: "0.3s" }}
          className="modus-smoke-puff fill-muted-foreground/40"
        />
      )}
    </svg>
  );
}

interface FlightLayerProps {
  mirrored?: boolean;
  delay?: number;
  hoverLevel: number;
  hovered: boolean;
}

function ButtonFlightLayer({
  mirrored = false,
  delay = 0.1,
  hoverLevel,
  hovered,
}: FlightLayerProps) {
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const [flightPath, setFlightPath] = React.useState<string | null>(null);
  const [trailDissolved, setTrailDissolved] = React.useState(false);

  React.useEffect(() => {
    const el = anchorRef.current;
    if (!el || typeof window === "undefined") return;
    if (!window.matchMedia("(min-width: 640px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const section = el.closest("section");
    if (!section) return;

    let rafId = 0;
    const updatePath = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const btnRect = el.getBoundingClientRect();
        const secRect = section.getBoundingClientRect();
        const sx = mirrored
          ? Math.round(btnRect.right - secRect.right - 12)
          : Math.round(secRect.left - btnRect.left - 12);
        const sy = Math.round(secRect.bottom - btnRect.top - 12);
        const landX = Math.min(Math.round(btnRect.width * 0.36), 68);
        const nextPath = buildCornerFlightPath(sx, sy, landX);
        setFlightPath((prev) => (prev === nextPath ? prev : nextPath));
      });
    };

    updatePath();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updatePath) : null;
    observer?.observe(section);

    const fadeTimer = window.setTimeout(
      () => {
        setTrailDissolved(true);
      },
      Math.round((delay + 2.65) * 1000),
    );

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.clearTimeout(fadeTimer);
    };
  }, [delay, mirrored]);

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
          <svg
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="block h-px w-px overflow-visible"
          >
            <path
              d={flightPath}
              className={`stroke-brand-purple/60 transition-opacity duration-700 ${
                trailDissolved ? "opacity-0" : "opacity-80"
              }`}
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeDasharray="5 5"
            />
          </svg>

          <div
            className="modus-plane-flight absolute top-0 left-0 h-[24px] w-[46px]"
            style={
              {
                "--plane-delay": `${delay}s`,
                offsetPath: `path("${flightPath}")`,
                offsetRotate: "auto",
                offsetAnchor: "50% 92%",
                transformOrigin: "50% 92%",
              } as React.CSSProperties
            }
          >
            <div
              className={`transition-[translate,rotate] duration-300 ease-out motion-reduce:transition-none ${
                hovered ? "-translate-y-0.5 -rotate-4" : ""
              }`}
            >
              <HoverExhaustSmoke level={hoverLevel} />
              <PaperAirplaneSvg />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function useHoverDensity() {
  const [hovered, setHovered] = React.useState(false);
  const [level, setLevel] = React.useState(0);

  React.useEffect(() => {
    if (!hovered) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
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

  return { hovered, level, onMouseEnter, onMouseLeave };
}

/**
 * Hero CTA button row with corner-to-button paper airplanes and progressive
 * exhaust smoke density as users hover each button.
 */
export function HeroCtaWithPlanes() {
  const leftHover = useHoverDensity();
  const rightHover = useHoverDensity();

  return (
    <div className="mt-2 flex w-full flex-col items-start gap-2.5 sm:mt-6 sm:w-auto sm:flex-row sm:items-center sm:justify-center sm:gap-4">
      <div
        onMouseEnter={leftHover.onMouseEnter}
        onMouseLeave={leftHover.onMouseLeave}
        className="relative"
      >
        <ButtonFlightLayer delay={0.12} hoverLevel={leftHover.level} hovered={leftHover.hovered} />
        <Link
          href="/home"
          aria-label="Open your local vault"
          className={cn(
            buttonVariants(),
            "relative z-10 h-11 gap-2.5 rounded-full bg-brand-purple px-6 text-sm font-medium text-brand-purple-foreground shadow-sm hover:bg-brand-purple/90 has-data-[icon=inline-start]:pl-6 sm:text-base",
          )}
        >
          <PikaIcon
            icon={FolderIcon}
            data-icon="inline-start"
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          <span>Open your local vault</span>
        </Link>
      </div>

      <div
        onMouseEnter={rightHover.onMouseEnter}
        onMouseLeave={rightHover.onMouseLeave}
        className="relative"
      >
        <ButtonFlightLayer
          mirrored
          delay={0.32}
          hoverLevel={rightHover.level}
          hovered={rightHover.hovered}
        />
        <a
          href="#how-it-works"
          aria-label="See how the workspace works"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "relative z-10 h-11 gap-2 rounded-full border-border/75 bg-surface/65 px-6 text-sm font-medium text-foreground/85 hover:bg-card hover:text-foreground has-data-[icon=inline-start]:pl-6 sm:bg-card/85 sm:text-base",
          )}
        >
          <PikaIcon
            icon={LayerThreeIcon}
            data-icon="inline-start"
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          <span>See how it works</span>
        </a>
      </div>
    </div>
  );
}

/**
 * Closing CTA pill button whose circular white arrow badge rolls and rotates from right to left
 * on mouse hover / keyboard focus, without forced layout reflows during initial page load.
 */
export function ClosingCtaButton() {
  const anchorRef = React.useRef<HTMLAnchorElement | null>(null);
  const labelRef = React.useRef<HTMLSpanElement | null>(null);
  const circleRef = React.useRef<HTMLSpanElement | null>(null);
  const [engaged, setEngaged] = React.useState(false);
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

  const setActive = (next: boolean) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    if (next) measureShifts();
    setEngaged(next);
  };

  return (
    <Link
      ref={anchorRef}
      href="/home"
      aria-label="Open your local vault"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setActive(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setActive(false);
      }}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      onClick={() => setEngaged(false)}
      className={cn(
        buttonVariants(),
        "relative h-auto min-h-12 max-w-full gap-3 overflow-hidden rounded-full bg-brand-purple py-1.5 ps-6 pe-1.5 text-sm font-medium whitespace-normal text-brand-purple-foreground shadow-[0_10px_28px_-10px_color-mix(in_oklab,var(--brand-purple)_65%,transparent)] transition-colors hover:bg-brand-purple/92 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:text-base sm:whitespace-nowrap",
      )}
    >
      <span
        ref={labelRef}
        style={{ transform: engaged ? `translateX(${layoutMetrics.text}px)` : "translateX(0px)" }}
        className="inline-block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      >
        Open your local vault
      </span>
      <span
        ref={circleRef}
        aria-hidden="true"
        style={{
          transform: engaged
            ? `translateX(${layoutMetrics.circle}px) rotate(${layoutMetrics.isRtl ? 360 : -360}deg)`
            : "translateX(0px) rotate(0deg)",
        }}
        className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-purple shadow-xs transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] dark:text-brand-purple-foreground"
      >
        <PikaIcon icon={ArrowRightIcon} className="size-4" />
      </span>
    </Link>
  );
}
