"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import type { ForceGraphMethods } from "react-force-graph-2d";
import { PikaIcon } from "@pikaicons/react";
import {
  File02Icon,
  LayerThreeIcon,
  MapIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildVaultGraph, type VaultGraphLink, type VaultGraphNode } from "@/lib/modus-graph";
import type { VaultFileRecord } from "@/lib/modus-vault";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[26rem] items-center justify-center bg-surface/35">
      <div className="h-44 w-44 animate-pulse rounded-full bg-surface" />
    </div>
  ),
});

interface VaultGraphMapProps {
  vaultName: string;
  files: VaultFileRecord[];
  activeNotePath: string | null;
  onOpenFile: (path: string) => void;
  onNewPage: () => void;
  onNewCanvas: () => void;
}

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

/**
 * Interactive per-vault Obsidian-style knowledge graph powered by `react-force-graph-2d`.
 * Strictly scoped to the active project vault's Markdown pages, Canvases, and `[[WikiLinks]]`.
 */
export function VaultGraphMap({
  vaultName,
  files,
  activeNotePath,
  onOpenFile,
  onNewPage,
  onNewCanvas,
}: VaultGraphMapProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const graphRef = React.useRef<ForceGraphMethods | undefined>(undefined);
  const [dimensions, setDimensions] = React.useState<{ width: number; height: number }>({
    width: 800,
    height: 520,
  });
  const [searchQuery, setSearchQuery] = React.useState("");
  const [kindFilter, setKindFilter] = React.useState<"all" | "note" | "canvas">("all");
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);
  const [nodeIndexOpen, setNodeIndexOpen] = React.useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = React.useState("");
  const [palette, setPalette] = React.useState({
    brandPurple: "#6b38d4",
    brandPurpleMuted: "#a78bfa",
    foreground: "#18181b",
    muted: "#71717a",
    highlightStroke: "#6b38d4",
    faintLink: "rgba(15,23,42,0.08)",
    normalLink: "rgba(15,23,42,0.2)",
    canvasLink: "rgba(124,58,237,0.38)",
  });

  React.useEffect(() => {
    const el = containerRef.current ?? document.documentElement;
    const styles = getComputedStyle(el);
    const readVar = (name: string, fallback: string) =>
      styles.getPropertyValue(name).trim() || fallback;
    setPalette({
      brandPurple: readVar("--brand-purple", isDark ? "#a78bfa" : "#6b38d4"),
      brandPurpleMuted: readVar("--brand-purple-muted", isDark ? "#c4b5fd" : "#7c3aed"),
      foreground: readVar("--foreground", isDark ? "#f4f4f5" : "#18181b"),
      muted: readVar("--muted-foreground", isDark ? "#a1a1aa" : "#52525b"),
      highlightStroke: isDark
        ? readVar("--foreground", "#ffffff")
        : readVar("--brand-purple", "#6b38d4"),
      faintLink: isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
      normalLink: isDark ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.2)",
      canvasLink: isDark ? "rgba(167,139,250,0.45)" : "rgba(124,58,237,0.38)",
    });
  }, [isDark]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = Math.max(300, Math.floor(entry.contentRect.width));
        const height = Math.max(320, Math.floor(entry.contentRect.height));
        setDimensions((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height },
        );
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rawGraph = React.useMemo(() => buildVaultGraph(files), [files]);

  const filteredGraph = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const visibleNodes = rawGraph.nodes.filter((node) => {
      if (kindFilter !== "all" && node.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        node.label.toLowerCase().includes(q) ||
        node.id.toLowerCase().includes(q) ||
        node.folder.toLowerCase().includes(q)
      );
    });
    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const visibleLinks = rawGraph.links.filter(
      (link) => visibleIds.has(link.source) && visibleIds.has(link.target),
    );
    return {
      nodes: visibleNodes.map((n) => ({ ...n })),
      links: visibleLinks.map((l) => ({ ...l })),
    };
  }, [rawGraph, searchQuery, kindFilter]);

  const neighborIds = React.useMemo(() => {
    const set = new Set<string>();
    if (!hoveredNodeId) return set;
    set.add(hoveredNodeId);
    for (const link of rawGraph.links) {
      if (link.source === hoveredNodeId) set.add(link.target);
      if (link.target === hoveredNodeId) set.add(link.source);
    }
    return set;
  }, [hoveredNodeId, rawGraph.links]);

  const noteCount = React.useMemo(
    () => rawGraph.nodes.filter((n) => n.kind === "note").length,
    [rawGraph.nodes],
  );
  const canvasCount = React.useMemo(
    () => rawGraph.nodes.filter((n) => n.kind === "canvas").length,
    [rawGraph.nodes],
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      graphRef.current?.zoomToFit(prefersReducedMotion ? 0 : 350, 56);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [vaultName, rawGraph.nodes.length, rawGraph.links.length, prefersReducedMotion]);

  const getEndpointId = React.useCallback((endpoint: unknown): string => {
    if (typeof endpoint === "string") return endpoint;
    if (endpoint && typeof endpoint === "object" && "id" in endpoint) {
      const rawId = (endpoint as { id: unknown }).id;
      return typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : "";
    }
    return "";
  }, []);

  const handleFitView = React.useCallback(() => {
    graphRef.current?.zoomToFit(prefersReducedMotion ? 0 : 350, 56);
    setStatusAnnouncement("Graph fitted to viewport.");
  }, [prefersReducedMotion]);

  const handleZoomBy = React.useCallback(
    (factor: number, label: string) => {
      const api = graphRef.current;
      if (!api) return;
      const curr = api.zoom();
      api.zoom(Math.max(0.2, Math.min(8, curr * factor)), prefersReducedMotion ? 0 : 180);
      setStatusAnnouncement(label);
    },
    [prefersReducedMotion],
  );

  const getNodeLabel = React.useCallback((node: unknown) => {
    const typed = node as VaultGraphNode;
    return `${typed.label} (${typed.kind === "canvas" ? "Canvas" : "Page"} · ${typed.degree} links)`;
  }, []);

  const getLinkColor = React.useCallback(
    (link: unknown) => {
      const typed = link as VaultGraphLink & { source: unknown; target: unknown };
      const s = getEndpointId(typed.source);
      const t = getEndpointId(typed.target);
      const highlighted = hoveredNodeId && (s === hoveredNodeId || t === hoveredNodeId);
      if (highlighted) return palette.brandPurple;
      if (hoveredNodeId) return palette.faintLink;
      return typed.kind === "canvas" ? palette.canvasLink : palette.normalLink;
    },
    [getEndpointId, hoveredNodeId, palette],
  );

  const getLinkWidth = React.useCallback(
    (link: unknown) => {
      const typed = link as { source: unknown; target: unknown };
      const s = getEndpointId(typed.source);
      const t = getEndpointId(typed.target);
      return hoveredNodeId && (s === hoveredNodeId || t === hoveredNodeId) ? 2.2 : 1.2;
    },
    [getEndpointId, hoveredNodeId],
  );

  const getLinkParticles = React.useCallback(
    (link: unknown) => {
      if (!hoveredNodeId || prefersReducedMotion) return 0;
      const typed = link as { source: unknown; target: unknown };
      const s = getEndpointId(typed.source);
      const t = getEndpointId(typed.target);
      return s === hoveredNodeId || t === hoveredNodeId ? 2 : 0;
    },
    [getEndpointId, hoveredNodeId, prefersReducedMotion],
  );

  const handleNodeHover = React.useCallback((node: unknown) => {
    const rawId = (node as { id?: unknown } | null)?.id;
    setHoveredNodeId(typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : null);
  }, []);

  const handleNodeClick = React.useCallback(
    (node: unknown) => {
      const rawId = (node as { id?: unknown } | null)?.id;
      const id = typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : "";
      if (id) onOpenFile(id);
    },
    [onOpenFile],
  );

  const drawNode = React.useCallback(
    (node: unknown, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const typed = node as VaultGraphNode & { x?: number; y?: number };
      const x = typed.x ?? 0;
      const y = typed.y ?? 0;
      const isCanvas = typed.kind === "canvas";
      const isActive = typed.id === activeNotePath;
      const isHighlighted = !hoveredNodeId || neighborIds.has(typed.id);
      const radius = Math.max(4.5, Math.min(9.5, 4.5 + typed.degree * 0.9));

      ctx.save();
      ctx.globalAlpha = isHighlighted ? 1 : 0.24;

      ctx.beginPath();
      if (isCanvas) {
        const d = radius * 1.25;
        ctx.moveTo(x, y - d);
        ctx.lineTo(x + d, y);
        ctx.lineTo(x, y + d);
        ctx.lineTo(x - d, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2, false);
      }

      ctx.fillStyle =
        isCanvas || isActive
          ? palette.brandPurple
          : typed.pinned
            ? palette.brandPurpleMuted
            : palette.foreground;
      ctx.fill();

      if (isActive || hoveredNodeId === typed.id) {
        ctx.lineWidth = 2 / globalScale;
        ctx.strokeStyle = palette.highlightStroke;
        ctx.stroke();
      }

      if (globalScale >= 0.72 || isActive || hoveredNodeId === typed.id) {
        const fontSize = Math.max(10, 12 / globalScale);
        ctx.font = `${isActive || hoveredNodeId === typed.id ? "600" : "500"} ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = palette.foreground;
        ctx.fillText(typed.label, x, y + radius + 4 / globalScale);
      }

      ctx.restore();
    },
    [activeNotePath, hoveredNodeId, neighborIds, palette],
  );

  const drawNodePointerArea = React.useCallback(
    (node: unknown, color: string, ctx: CanvasRenderingContext2D) => {
      const typed = node as VaultGraphNode & { x?: number; y?: number };
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(typed.x ?? 0, typed.y ?? 0, 11, 0, Math.PI * 2, false);
      ctx.fill();
    },
    [],
  );

  return (
    <div className="flex h-full min-h-[calc(100dvh-3rem)] flex-1 flex-col overflow-hidden bg-background md:min-h-dvh">
      {/* Project-Level Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
            <PikaIcon icon={MapIcon} className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1
                id="workspace-content"
                tabIndex={-1}
                className="truncate font-heading text-base font-semibold tracking-tight text-foreground outline-none"
              >
                {vaultName} Map
              </h1>
              <span className="hidden rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-muted-foreground ring-1 ring-border sm:inline">
                {noteCount} {noteCount === 1 ? "page" : "pages"} · {canvasCount}{" "}
                {canvasCount === 1 ? "canvas" : "canvases"} · {rawGraph.links.length}{" "}
                {rawGraph.links.length === 1 ? "link" : "links"}
              </span>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              Interactive project graph linking Markdown pages and Excalidraw canvases
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-44 sm:w-56">
            <PikaIcon
              icon={SearchIcon}
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter graph..."
              aria-label="Filter graph nodes"
              className="h-8 bg-surface/60 pl-8 text-xs"
            />
          </div>

          <fieldset className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-xs">
            <legend className="sr-only">Filter node types</legend>
            {(
              [
                { id: "all", label: "All" },
                { id: "note", label: "Pages" },
                { id: "canvas", label: "Canvas" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={kindFilter === tab.id}
                onClick={() => setKindFilter(tab.id)}
                className={`min-h-7 cursor-pointer rounded-md px-2 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-9 ${
                  kindFilter === tab.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </fieldset>

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={nodeIndexOpen}
            aria-controls="graph-node-index"
            onClick={() => setNodeIndexOpen((prev) => !prev)}
            className={`h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10 ${
              nodeIndexOpen ? "border-brand-purple/45 bg-brand-purple-soft text-brand-purple" : ""
            }`}
          >
            <span>Nodes ({filteredGraph.nodes.length})</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFitView}
            className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              data-icon="inline-start"
              icon={RefreshIcon}
              className="size-3.5"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">Fit</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onNewCanvas}
            className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              data-icon="inline-start"
              icon={LayerThreeIcon}
              className="size-3.5 text-brand-purple"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">New Canvas</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onNewPage}
            className="h-8 gap-1 rounded-full bg-brand-purple px-3 text-xs text-brand-purple-foreground hover:bg-brand-purple/90 [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              data-icon="inline-start"
              icon={PlusIcon}
              className="size-3.5"
              aria-hidden="true"
            />
            <span>New Page</span>
          </Button>
        </div>
      </div>

      <output className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </output>

      {/* Interactive 2D Force Graph Viewport */}
      <section
        ref={containerRef}
        aria-label={`${vaultName} interactive knowledge graph`}
        className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(circle_at_top,color-mix(in_oklab,var(--brand-purple)_8%,transparent),transparent_60%)]"
      >
        {filteredGraph.nodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <p className="text-sm font-medium text-foreground">No nodes match this filter</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Clear your search filter or create a new Markdown page or Excalidraw canvas to grow
              this project&apos;s knowledge map.
            </p>
          </div>
        ) : (
          <ForceGraph2D
            ref={graphRef}
            width={dimensions.width}
            height={dimensions.height}
            graphData={filteredGraph}
            nodeId="id"
            nodeLabel={getNodeLabel}
            backgroundColor="rgba(0,0,0,0)"
            linkColor={getLinkColor}
            linkWidth={getLinkWidth}
            linkDirectionalParticles={getLinkParticles}
            linkDirectionalParticleWidth={2.5}
            onNodeHover={handleNodeHover}
            onNodeClick={handleNodeClick}
            nodeCanvasObject={drawNode}
            nodePointerAreaPaint={drawNodePointerArea}
          />
        )}

        {/* Keyboard-Navigable Node & Connection Index Panel */}
        {nodeIndexOpen && (
          <aside
            id="graph-node-index"
            aria-label="Graph nodes index"
            className="absolute top-3 right-3 z-20 flex max-h-[calc(100%-4.5rem)] w-68 max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-border bg-card/95 shadow-lg backdrop-blur-md"
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-xs font-semibold text-foreground">
                Vault Nodes ({filteredGraph.nodes.length})
              </span>
              <button
                type="button"
                onClick={() => setNodeIndexOpen(false)}
                className="min-h-6 cursor-pointer rounded px-1.5 text-[11px] text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                Close
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto p-1.5">
              {filteredGraph.nodes.length === 0 ? (
                <li className="px-2 py-4 text-center text-xs text-muted-foreground">
                  No matching nodes
                </li>
              ) : (
                filteredGraph.nodes.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onFocus={() => setHoveredNodeId(node.id)}
                      onBlur={() => setHoveredNodeId(null)}
                      onClick={() => onOpenFile(node.id)}
                      className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-brand-purple-soft hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <PikaIcon
                          icon={node.kind === "canvas" ? LayerThreeIcon : File02Icon}
                          className={`size-3.5 shrink-0 ${
                            node.kind === "canvas" ? "text-brand-purple" : "text-muted-foreground"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-foreground">{node.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
                        {node.degree} {node.degree === 1 ? "link" : "links"}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </aside>
        )}

        {/* Compact Bottom Legend & Zoom Controls */}
        <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-border bg-card/90 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5">
              <PikaIcon icon={File02Icon} className="size-3 text-foreground" aria-hidden="true" />
              <span>Markdown Page</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PikaIcon
                icon={LayerThreeIcon}
                className="size-3 text-brand-purple"
                aria-hidden="true"
              />
              <span>Excalidraw Canvas</span>
            </span>
            <span className="hidden text-muted-foreground sm:inline">
              · Click any node to open · Drag to arrange
            </span>
          </div>

          <div
            role="toolbar"
            aria-label="Graph zoom controls"
            className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-border bg-card/90 p-1 backdrop-blur-md"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Zoom out"
              onClick={() => handleZoomBy(0.8, "Zoomed out.")}
              className="rounded-full font-mono text-xs [@media(pointer:coarse)]:size-8"
            >
              −
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Zoom in"
              onClick={() => handleZoomBy(1.25, "Zoomed in.")}
              className="rounded-full font-mono text-xs [@media(pointer:coarse)]:size-8"
            >
              +
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
