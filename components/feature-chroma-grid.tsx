"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CodeIcon,
  DatabaseIcon,
  DownloadBarDownIcon,
  File02Icon,
  FolderIcon,
  GraphBarLineIcon,
  GridDashboard02Icon,
  InformationCircleIcon,
  LayerThreeIcon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
  RefreshIcon,
} from "@pikaicons/core-free";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import "./feature-chroma-grid.css";

export type FeatureIconKey =
  | "markdown"
  | "blocks"
  | "database"
  | "relations"
  | "canvas"
  | "chart"
  | "graph"
  | "citation"
  | "code"
  | "export"
  | "sync"
  | "folder";

export type FeatureItem = {
  icon: FeatureIconKey;
  title: string;
  description: string;
};

const FEATURE_ICONS: Record<FeatureIconKey, typeof File02Icon> = {
  markdown: File02Icon,
  blocks: GridDashboard02Icon,
  database: DatabaseIcon,
  relations: LayerThreeIcon,
  canvas: PaintBrushIcon,
  chart: GraphBarLineIcon,
  graph: LinkChainHorizontalIcon,
  citation: InformationCircleIcon,
  code: CodeIcon,
  export: DownloadBarDownIcon,
  sync: RefreshIcon,
  folder: FolderIcon,
};

const SPOT_RADIUS_PX = 220;
const SPOT_SOFTNESS = 0.72;
const SPOT_DAMPING = 0.36;
const SPOT_FADE_OUT = 0.5;

const buildFalloffStops = (softness: number) => {
  const core = Math.min(0.95, Math.max(0, 1 - softness));
  const stops: string[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const u = Math.min(1, Math.max(0, (t - core) / Math.max(0.0001, 1 - core)));
    const alpha = 1 - u * u * u * (u * (u * 6 - 15) + 10);
    stops.push(`rgba(0, 0, 0, ${alpha.toFixed(3)}) ${(t * 100).toFixed(1)}%`);
  }
  return stops.join(", ");
};

const SPOT_STOPS = buildFalloffStops(SPOT_SOFTNESS);

type FeatureChromaGridProps = {
  items: readonly FeatureItem[];
};

export function FeatureChromaGrid({ items }: FeatureChromaGridProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduceMotion) return undefined;

    const state = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0, primed: false };
    let raf = 0;
    let last = 0;

    const measure = () => {
      const box = root.getBoundingClientRect();
      root.querySelectorAll<HTMLElement>("[data-spot-tile]").forEach((tile) => {
        const rect = tile.getBoundingClientRect();
        tile.style.setProperty("--spot-ox", `${rect.left - box.left}px`);
        tile.style.setProperty("--spot-oy", `${rect.top - box.top}px`);
      });
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const follow = 1 - Math.exp(-dt / Math.max(0.01, SPOT_DAMPING * 0.32));
      state.x += (state.tx - state.x) * follow;
      state.y += (state.ty - state.y) * follow;
      const span = state.target > state.power ? 0.12 : Math.max(0.04, SPOT_FADE_OUT * 0.38);
      state.power += (state.target - state.power) * (1 - Math.exp(-dt / span));
      root.style.setProperty("--spot-x", `${state.x.toFixed(1)}px`);
      root.style.setProperty("--spot-y", `${state.y.toFixed(1)}px`);
      root.style.setProperty("--spot-power", state.power.toFixed(3));

      const settled =
        Math.abs(state.tx - state.x) < 0.2 &&
        Math.abs(state.ty - state.y) < 0.2 &&
        Math.abs(state.target - state.power) < 0.004;
      if (settled) {
        state.power = state.target;
        root.style.setProperty("--spot-power", state.power.toFixed(3));
        last = 0;
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const box = root.getBoundingClientRect();
      state.tx = event.clientX - box.left;
      state.ty = event.clientY - box.top;
      if (!state.primed || state.power < 0.02) {
        state.x = state.tx;
        state.y = state.ty;
        state.primed = true;
      }
      state.target = 1;
      wake();
    };

    const onLeave = () => {
      state.target = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(root);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointercancel", onLeave);
    measure();

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointercancel", onLeave);
    };
  }, []);

  const rootStyle = {
    "--spot-r": `${SPOT_RADIUS_PX}px`,
    "--spot-stops": SPOT_STOPS,
  } as React.CSSProperties;

  return (
    <div
      ref={rootRef}
      style={rootStyle}
      className="modus-spot-grid grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3"
    >
      {items.map((feature) => {
        const Icon = FEATURE_ICONS[feature.icon];
        return (
          <Card
            key={feature.title}
            data-spot-tile=""
            className="modus-spot-tile modus-feature-card group/feat rounded-none border-0 bg-card shadow-none ring-0 transition-colors duration-300 hover:bg-surface/75"
          >
            <span className="modus-spot-wash" aria-hidden="true" />
            <span className="modus-spot-border" aria-hidden="true" />
            <CardHeader className="relative z-10 gap-2.5 p-6 sm:p-7">
              <PikaIcon
                icon={Icon}
                className="size-5 text-brand-purple transition-[translate,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/feat:-translate-y-0.5 group-hover/feat:scale-110 motion-reduce:transition-none"
                aria-hidden="true"
              />
              <CardTitle className="transition-colors duration-300 group-hover/feat:text-brand-purple">
                {feature.title}
              </CardTitle>
              <CardDescription className="leading-relaxed text-pretty">
                {feature.description}
              </CardDescription>
            </CardHeader>
          </Card>
        );
      })}
    </div>
  );
}
