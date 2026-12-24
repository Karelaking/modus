"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { convertToExcalidrawElements, Excalidraw } from "@excalidraw/excalidraw";
import type {
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";

import "@excalidraw/excalidraw/index.css";

import { makeModusLinkUrl, parseModusLinkTarget, type VaultCanvasScene } from "@/lib/modus-canvas";
import type { VaultFileRecord } from "@/lib/modus-vault";

export interface ExcalidrawSurfaceProps {
  initialScene: VaultCanvasScene;
  onSceneChange: (scene: VaultCanvasScene) => void;
  onOpenLinkedTarget: (target: string) => void;
  insertLinksRef?: React.MutableRefObject<((targets: VaultFileRecord[]) => void) | null>;
  /** Removes the full-page minimum height when embedded inside a resizable note block. */
  compact?: boolean;
}

function computeSceneFingerprint(
  elements: readonly { version?: number; versionNonce?: number }[],
  files: Record<string, unknown> | null | undefined,
  viewBackgroundColor: unknown,
  gridSize: unknown,
): string {
  let versionSum = 0;
  let nonceXor = 0;
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    versionSum += el.version ?? 0;
    nonceXor ^= el.versionNonce ?? 0;
  }
  const fileCount = files ? Object.keys(files).length : 0;
  const bgColor = typeof viewBackgroundColor === "string" ? viewBackgroundColor : "";
  const grid = typeof gridSize === "number" ? String(gridSize) : "";
  return `${elements.length}:${versionSum}:${nonceXor}:${fileCount}:${bgColor}:${grid}`;
}

/**
 * Client-only Excalidraw infinite canvas surface synchronized with Threadboard light/dark theme tokens
 * and bidirectional vault link interception.
 */
export const ExcalidrawSurface = React.memo(function ExcalidrawSurface({
  initialScene,
  onSceneChange,
  onOpenLinkedTarget,
  insertLinksRef,
  compact = false,
}: ExcalidrawSurfaceProps) {
  const { resolvedTheme } = useTheme();
  const [excalidrawAPI, setExcalidrawAPI] = React.useState<ExcalidrawImperativeAPI | null>(null);
  const sectionRef = React.useRef<HTMLElement | null>(null);
  const lastFingerprintRef = React.useRef<string>(
    computeSceneFingerprint(
      initialScene.elements as Array<{ version?: number; versionNonce?: number }>,
      initialScene.files,
      initialScene.appState?.viewBackgroundColor,
      initialScene.appState?.gridSize,
    ),
  );
  const onSceneChangeRef = React.useRef(onSceneChange);
  const onOpenLinkedTargetRef = React.useRef(onOpenLinkedTarget);
  React.useEffect(() => {
    onSceneChangeRef.current = onSceneChange;
    onOpenLinkedTargetRef.current = onOpenLinkedTarget;
  }, [onSceneChange, onOpenLinkedTarget]);

  const emitTimerRef = React.useRef<number | null>(null);
  const pendingSceneRef = React.useRef<VaultCanvasScene | null>(null);

  React.useEffect(() => {
    return () => {
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
        emitTimerRef.current = null;
      }
      if (pendingSceneRef.current) {
        onSceneChangeRef.current(pendingSceneRef.current);
        pendingSceneRef.current = null;
      }
    };
  }, []);

  const initialData = React.useMemo(
    () => ({
      elements: initialScene.elements as unknown as ExcalidrawInitialDataState["elements"],
      appState: {
        ...initialScene.appState,
        theme: (resolvedTheme === "dark" ? "dark" : "light") as "dark" | "light",
      },
      files: (initialScene.files ?? {}) as unknown as ExcalidrawInitialDataState["files"],
    }),
    // Only capture initialData once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Expose helper allowing toolbar multi-link picker to drop interactive linked cards onto the canvas
  React.useEffect(() => {
    if (!insertLinksRef || !excalidrawAPI) return;
    insertLinksRef.current = (targets: VaultFileRecord[]) => {
      if (targets.length === 0) return;
      const appState = excalidrawAPI.getAppState();
      const currentElements = excalidrawAPI.getSceneElements();
      const baseX = -appState.scrollX + 120;
      const baseY = -appState.scrollY + 120;

      const skeletons = targets.map((target, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        return {
          type: "rectangle" as const,
          x: baseX + col * 244,
          y: baseY + row * 96,
          width: 220,
          height: 68,
          strokeColor: "#7c3aed",
          backgroundColor: resolvedTheme === "dark" ? "#2e1065" : "#f3e8ff",
          fillStyle: "solid" as const,
          roundness: { type: 3 as const },
          link: makeModusLinkUrl(target.path),
          label: {
            text: `[[${target.title}]]`,
            fontSize: 16,
          },
        };
      });

      const created = convertToExcalidrawElements(skeletons);
      const nextElements = [...currentElements, ...created];
      excalidrawAPI.updateScene({ elements: nextElements });
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      excalidrawAPI.scrollToContent(created, {
        fitToContent: false,
        animate: !prefersReducedMotion,
      });
    };
    return () => {
      insertLinksRef.current = null;
    };
  }, [excalidrawAPI, insertLinksRef, resolvedTheme]);

  // Keep Excalidraw's cached bounding offsets accurate after nested container scrolls or resizes
  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el || !excalidrawAPI) return undefined;

    let rafId = 0;
    const scheduleRefresh = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        excalidrawAPI.refresh();
      });
    };

    const resizeObserver = new ResizeObserver(scheduleRefresh);
    resizeObserver.observe(el);

    const scrollParent = el.closest(".overflow-y-auto, [data-scroll-container]");
    if (scrollParent) {
      scrollParent.addEventListener("scroll", scheduleRefresh, { passive: true });
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (scrollParent) {
        scrollParent.removeEventListener("scroll", scheduleRefresh);
      }
    };
  }, [excalidrawAPI]);

  return (
    <section
      ref={sectionRef}
      aria-label="Infinite drawing canvas"
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      className={
        compact
          ? "modus-excalidraw h-full min-h-0 w-full"
          : "modus-excalidraw h-full min-h-[28rem] w-full"
      }
    >
      <Excalidraw
        excalidrawAPI={setExcalidrawAPI}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        initialData={initialData}
        detectScroll
        handleKeyboardGlobally={false}
        autoFocus={false}
        onChange={(elements, appState, files) => {
          const nextFingerprint = computeSceneFingerprint(
            elements,
            files as unknown as Record<string, unknown>,
            appState.viewBackgroundColor,
            appState.gridSize,
          );
          if (nextFingerprint === lastFingerprintRef.current) return;
          lastFingerprintRef.current = nextFingerprint;

          pendingSceneRef.current = {
            elements: elements as unknown as Array<Record<string, unknown>>,
            appState: {
              viewBackgroundColor: appState.viewBackgroundColor,
              gridSize: appState.gridSize,
            },
            files: (files ?? {}) as unknown as Record<string, unknown>,
          };
          if (emitTimerRef.current !== null) {
            window.clearTimeout(emitTimerRef.current);
          }
          emitTimerRef.current = window.setTimeout(() => {
            emitTimerRef.current = null;
            const pending = pendingSceneRef.current;
            if (pending) {
              pendingSceneRef.current = null;
              onSceneChangeRef.current(pending);
            }
          }, 150);
        }}
        onLinkOpen={(element, event) => {
          const rawLink = typeof element.link === "string" ? element.link : "";
          const vaultTarget = parseModusLinkTarget(rawLink);
          if (vaultTarget) {
            event.preventDefault();
            onOpenLinkedTargetRef.current(vaultTarget);
          }
        }}
      />
    </section>
  );
});
