"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import { DeleteDustbin01Icon, PaintBrushIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  parseInlineExcalidrawJson,
  serializeInlineExcalidrawJson,
  type VaultCanvasScene,
} from "@/lib/modus-canvas";
import { cn } from "@/lib/utils";

const ExcalidrawSurface = dynamic(
  () => import("@/components/vault/excalidraw-surface").then((mod) => mod.ExcalidrawSurface),
  {
    ssr: false,
    loading: () => (
      <div className="flex size-full items-center justify-center bg-background text-xs text-muted-foreground">
        Loading drawing canvas…
      </div>
    ),
  },
);

const MIN_INLINE_HEIGHT = 220;
const MAX_INLINE_HEIGHT = 960;
const DEFAULT_INLINE_HEIGHT = 380;

function clampHeight(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return DEFAULT_INLINE_HEIGHT;
  return Math.round(Math.min(MAX_INLINE_HEIGHT, Math.max(MIN_INLINE_HEIGHT, raw)));
}

export interface ModusExcalidrawBlockViewProps {
  sceneJson: string;
  editable: boolean;
  onChange: (nextSceneJson: string) => void;
  onOpenLinkedTarget?: (target: string) => void;
  onOpenFullCanvas?: () => void;
  onRemove?: () => void;
}

/**
 * Inbuilt Excalidraw drawing block persisted inside portable Markdown (` ```modus-excalidraw `).
 * - Passes normal wheel scrolling straight through to the note so users never get scroll-trapped.
 * - Provides a smooth pointer & keyboard drag handle to resize height (persisted in Markdown).
 */
export const ModusExcalidrawBlockView = React.memo(function ModusExcalidrawBlockView({
  sceneJson,
  editable,
  onChange,
  onOpenLinkedTarget,
  onOpenFullCanvas,
  onRemove,
}: ModusExcalidrawBlockViewProps) {
  const parsedScene = React.useMemo(() => parseInlineExcalidrawJson(sceneJson), [sceneJson]);
  const [active, setActive] = React.useState(false);
  const [canvasWheel, setCanvasWheel] = React.useState(false);
  const [height, setHeight] = React.useState<number>(() =>
    clampHeight(parsedScene.appState?.inlineHeight),
  );
  const [resizing, setResizing] = React.useState(false);

  const canvasWrapRef = React.useRef<HTMLDivElement | null>(null);
  const onChangeRef = React.useRef(onChange);
  const lastJsonRef = React.useRef(sceneJson);
  const heightRef = React.useRef(height);
  const sceneRef = React.useRef<VaultCanvasScene>(parsedScene);
  const canvasWheelRef = React.useRef(canvasWheel);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  React.useEffect(() => {
    heightRef.current = height;
  }, [height]);

  React.useEffect(() => {
    canvasWheelRef.current = canvasWheel;
  }, [canvasWheel]);

  React.useEffect(() => {
    sceneRef.current = parsedScene;
  }, [parsedScene]);

  // Capture-phase wheel guard: normal scrolling always scrolls the note; Ctrl/Meta+scroll zooms canvas
  React.useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el || !active) return undefined;

    const onWheelCapture = (event: WheelEvent) => {
      if (canvasWheelRef.current || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      // Stop Excalidraw from preventing default so the parent note scrolls natively
      event.stopPropagation();
    };

    el.addEventListener("wheel", onWheelCapture, { capture: true, passive: true });
    return () => {
      el.removeEventListener("wheel", onWheelCapture, { capture: true });
    };
  }, [active]);

  const activeCount = React.useMemo(
    () => parsedScene.elements.filter((el) => !el.isDeleted).length,
    [parsedScene.elements],
  );

  const persistHeight = React.useCallback((nextHeight: number) => {
    const clamped = clampHeight(nextHeight);
    const mergedScene: VaultCanvasScene = {
      ...sceneRef.current,
      appState: {
        ...sceneRef.current.appState,
        inlineHeight: clamped,
      },
    };
    sceneRef.current = mergedScene;
    const serialized = serializeInlineExcalidrawJson(mergedScene);
    if (serialized === lastJsonRef.current) return;
    lastJsonRef.current = serialized;
    onChangeRef.current(serialized);
  }, []);

  const handleSceneChange = React.useCallback((nextScene: VaultCanvasScene) => {
    const mergedScene: VaultCanvasScene = {
      ...nextScene,
      appState: {
        ...nextScene.appState,
        inlineHeight: heightRef.current,
      },
    };
    sceneRef.current = mergedScene;
    const serialized = serializeInlineExcalidrawJson(mergedScene);
    if (serialized === lastJsonRef.current) return;
    lastJsonRef.current = serialized;
    onChangeRef.current(serialized);
  }, []);

  const handleResizePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      event.preventDefault();
      event.stopPropagation();
      const target = event.currentTarget;
      const startY = event.clientY;
      const startHeight = heightRef.current;
      let latestHeight = startHeight;
      let rafId = 0;

      setResizing(true);
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }

      const onMove = (moveEv: PointerEvent) => {
        latestHeight = clampHeight(startHeight + (moveEv.clientY - startY));
        // Update height directly via rAF so Excalidraw doesn't re-render on every pixel
        if (rafId) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (canvasWrapRef.current) {
            canvasWrapRef.current.style.height = `${latestHeight}px`;
          }
        });
      };

      const onUp = () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (canvasWrapRef.current) {
          canvasWrapRef.current.style.height = `${latestHeight}px`;
        }
        setResizing(false);
        setHeight(latestHeight);
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", onUp);
        target.removeEventListener("pointercancel", onUp);
        persistHeight(latestHeight);
      };

      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", onUp);
      target.addEventListener("pointercancel", onUp);
    },
    [persistHeight],
  );

  const handleResizeKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 32 : -32;
      const next = clampHeight(heightRef.current + delta);
      setHeight(next);
      persistHeight(next);
    },
    [persistHeight],
  );

  const handleOpenLinkedTarget = React.useCallback(
    (target: string) => {
      onOpenLinkedTarget?.(target);
    },
    [onOpenLinkedTarget],
  );

  return (
    <div
      data-slot="excalidraw-block"
      contentEditable={false}
      onPointerDown={(e) => e.stopPropagation()}
      className="group/excalidraw my-3 w-full overflow-hidden rounded-xl border border-border bg-surface text-surface-foreground"
    >
      {/* Compact header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <PikaIcon
            icon={PaintBrushIcon}
            className="size-3.5 shrink-0 text-brand-purple"
            aria-hidden="true"
          />
          <span className="truncate text-xs font-semibold text-foreground">Excalidraw</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {activeCount === 0
              ? "Empty canvas"
              : `${activeCount} ${activeCount === 1 ? "element" : "elements"}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {active && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={canvasWheel}
              onClick={() => setCanvasWheel((prev) => !prev)}
              title={
                canvasWheel
                  ? "Wheel currently pans/zooms canvas (click to scroll note)"
                  : "Wheel currently scrolls note (hold Ctrl/⌘ to zoom, or click to pan canvas)"
              }
              className={cn(
                "h-7 px-2 text-[11px] font-medium",
                canvasWheel
                  ? "bg-brand-purple-soft text-brand-purple"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {canvasWheel ? "Wheel: Canvas" : "Wheel: Note"}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setActive((prev) => !prev)}
            className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            {active ? "Collapse" : editable ? "Draw" : "View"}
          </Button>
          {onOpenFullCanvas && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onOpenFullCanvas}
              title="Open standalone canvas page"
              className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              Full canvas ↗
            </Button>
          )}
          {editable && onRemove && (
            <button
              type="button"
              title="Remove Excalidraw block"
              aria-label="Remove Excalidraw block"
              onClick={onRemove}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Canvas stage or lightweight lazy placeholder */}
      {active ? (
        <div
          ref={canvasWrapRef}
          style={{ height: `${height}px` }}
          className={cn(
            "relative w-full overflow-hidden bg-background",
            canvasWheel ? "overscroll-contain" : "overscroll-auto",
            resizing && "pointer-events-none select-none",
          )}
        >
          <ExcalidrawSurface
            compact
            initialScene={parsedScene}
            onSceneChange={handleSceneChange}
            onOpenLinkedTarget={handleOpenLinkedTarget}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setActive(true)}
          aria-label={`Open Excalidraw drawing (${activeCount} elements)`}
          className="group/canvas relative flex h-44 w-full cursor-pointer flex-col items-center justify-center gap-2.5 overflow-hidden bg-background text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-inset"
        >
          <span
            aria-hidden="true"
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-55"
          />
          <span className="relative z-10 flex size-10 items-center justify-center rounded-lg border border-brand-purple/25 bg-card text-brand-purple transition-[translate,scale] duration-200 group-hover/canvas:-translate-y-0.5 group-hover/canvas:scale-105 motion-reduce:transition-none">
            <PikaIcon icon={PaintBrushIcon} className="size-4.5" aria-hidden="true" />
          </span>
          <span className="relative z-10 flex flex-col items-center gap-0.5">
            <span className="text-xs font-medium text-foreground">
              {activeCount > 0 ? "Inbuilt Excalidraw drawing" : "Blank Excalidraw canvas"}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {activeCount > 0
                ? `${activeCount} ${activeCount === 1 ? "element" : "elements"} · Click to open`
                : "Click to start sketching"}
            </span>
          </span>
        </button>
      )}

      {/* Smooth vertical resize handle (mouse, touch, and keyboard) */}
      {active && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="horizontal"
          aria-label="Resize Excalidraw canvas height"
          aria-valuemin={MIN_INLINE_HEIGHT}
          aria-valuemax={MAX_INLINE_HEIGHT}
          aria-valuenow={height}
          onPointerDown={handleResizePointerDown}
          onKeyDown={handleResizeKeyDown}
          className={cn(
            "group/resize flex h-3.5 w-full cursor-ns-resize touch-none items-center justify-center border-t border-border/60 bg-surface/60 outline-none transition-colors hover:bg-brand-purple-soft/60 focus-visible:bg-brand-purple-soft/80",
            resizing && "bg-brand-purple-soft/80",
          )}
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-border transition-colors group-hover/resize:bg-brand-purple/70 group-focus-visible/resize:bg-brand-purple"
          />
        </div>
      )}
    </div>
  );
});
