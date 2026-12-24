"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface TrackedBlock {
  index: number;
  type: string;
  level: number;
  checked: boolean;
  label: string;
  preview: string;
}

export interface BlockTrackerRailProps {
  /** Scrollable notes container element */
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  /** Editor column containing the BlockNote surface */
  editorRootRef: React.RefObject<HTMLDivElement | null>;
  /** Changes when switching files so active state resets cleanly */
  contentKey: string;
}

const BLOCK_TYPE_LABELS: Record<string, string> = {
  paragraph: "Text",
  heading: "Heading",
  checkListItem: "To-do",
  bulletListItem: "Bullet",
  numberedListItem: "Numbered",
  toggleListItem: "Toggle",
  codeBlock: "Code",
  modusCodeBlock: "Code",
  modusChart: "Chart",
  quote: "Quote",
  table: "Table",
  divider: "Divider",
  image: "Image",
  video: "Video",
  audio: "Audio",
  file: "File",
  modusDatabase: "Database",
  modusBookmark: "Bookmark",
  modusLinkCard: "Link card",
};

const RICH_BLOCK_TYPES = new Set([
  "codeBlock",
  "modusCodeBlock",
  "modusChart",
  "table",
  "image",
  "video",
  "audio",
  "file",
  "modusDatabase",
  "modusBookmark",
  "modusLinkCard",
]);

function readBlockMetadata(el: Element, index: number): TrackedBlock {
  const type = el.getAttribute("data-content-type") ?? "paragraph";
  const levelRaw = Number(el.getAttribute("data-level") ?? "0");
  const level = Number.isFinite(levelRaw) ? levelRaw : 0;
  const checked = el.getAttribute("data-checked") === "true";

  const baseLabel = BLOCK_TYPE_LABELS[type] ?? "Block";
  const label =
    type === "heading" && level >= 1 && level <= 6
      ? `Heading ${level}`
      : type === "checkListItem" && checked
        ? "Done"
        : baseLabel;

  let preview =
    el.querySelector(".bn-inline-content")?.textContent?.replace(/\s+/g, " ").trim() ?? "";

  if (!preview) {
    if (type === "codeBlock" || type === "modusCodeBlock") {
      preview = el.querySelector("code")?.textContent?.split("\n")[0]?.trim() ?? "Code block";
    } else if (type === "divider") {
      preview = "Divider";
    } else if (type === "table") {
      const rows = el.querySelectorAll("tr").length;
      preview = rows > 0 ? `Table (${rows} row${rows === 1 ? "" : "s"})` : "Table";
    } else if (type === "modusDatabase") {
      preview = "Inline database";
    } else if (type === "modusChart") {
      preview = el.querySelector('[data-slot="card-title"]')?.textContent?.trim() || "Chart";
    } else if (type === "modusBookmark") {
      preview = el.querySelector("p")?.textContent?.trim() || "Bookmark";
    } else if (type === "modusLinkCard") {
      preview = el.textContent?.replace(/\s+/g, " ").trim().slice(0, 64) || "Link card";
    } else if (RICH_BLOCK_TYPES.has(type)) {
      preview = baseLabel;
    }
  }

  return {
    index,
    type,
    level,
    checked,
    label,
    preview: preview.slice(0, 72),
  };
}

function getLineClass(block: TrackedBlock, isActive: boolean, isHovered: boolean): string {
  if (isActive) {
    return "w-7 h-[3px] bg-brand-purple";
  }
  if (isHovered) {
    return "w-7 h-[3px] bg-foreground";
  }
  if (block.type === "heading") {
    return block.level <= 1 ? "w-6 h-[3px] bg-foreground/75" : "w-5.5 h-[2.5px] bg-foreground/65";
  }
  if (block.type === "checkListItem") {
    return block.checked
      ? "w-4.5 h-[2.5px] bg-brand-purple/60"
      : "w-4.5 h-[2.5px] bg-muted-foreground/55";
  }
  if (RICH_BLOCK_TYPES.has(block.type)) {
    return "w-5 h-[2.5px] bg-brand-purple/50";
  }
  return "w-3.5 h-[2.5px] bg-muted-foreground/40";
}

function sameBlockList(a: TrackedBlock[], b: TrackedBlock[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.type !== y.type ||
      x.level !== y.level ||
      x.checked !== y.checked ||
      x.preview !== y.preview
    ) {
      return false;
    }
  }
  return true;
}

export const BlockTrackerRail = React.memo(function BlockTrackerRail({
  scrollContainerRef,
  editorRootRef,
  contentKey,
}: BlockTrackerRailProps) {
  const [blocks, setBlocks] = React.useState<TrackedBlock[]>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [hoveredState, setHoveredState] = React.useState<{
    index: number;
    topPx: number;
  } | null>(null);

  const elementsRef = React.useRef<Element[]>([]);
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const navListRef = React.useRef<HTMLUListElement | null>(null);
  const highlightTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHighlightedRef = React.useRef<Element | null>(null);

  const computeActiveBlock = React.useCallback(() => {
    const scroller = scrollContainerRef.current;
    const els = elementsRef.current;
    if (!scroller || els.length === 0) return;

    const containerRect = scroller.getBoundingClientRect();
    if (scroller.scrollTop <= 8) {
      setActiveIndex(0);
      return;
    }
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    if (maxScroll > 0 && scroller.scrollTop >= maxScroll - 8) {
      setActiveIndex(els.length - 1);
      return;
    }

    const focalY = containerRect.top + containerRect.height * 0.3;
    // Binary search ordered block nodes so layout reads stay O(log N) instead of O(N).
    let low = 0;
    let high = els.length - 1;
    let bestIdx = 0;
    let bestDist = Infinity;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const rect = els[mid].getBoundingClientRect();
      if (rect.top <= focalY && rect.bottom >= focalY) {
        bestIdx = mid;
        break;
      }
      const dist = Math.abs(rect.top - focalY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = mid;
      }
      if (rect.bottom < focalY) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    setActiveIndex(bestIdx);
  }, [scrollContainerRef]);

  const scanBlocks = React.useCallback(() => {
    const root = editorRootRef.current;
    if (!root) {
      elementsRef.current = [];
      setBlocks((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const found = Array.from(
      root.querySelectorAll(".bn-editor .bn-block-content[data-content-type]"),
    );
    elementsRef.current = found;
    const next = found.map((el, i) => readBlockMetadata(el, i + 1));

    setBlocks((prev) => (sameBlockList(prev, next) ? prev : next));
    setActiveIndex((prev) => (next.length === 0 ? 0 : Math.min(prev, next.length - 1)));
    computeActiveBlock();
  }, [computeActiveBlock, editorRootRef]);

  React.useEffect(() => {
    setHoveredState(null);
    setActiveIndex(0);
    const raf = requestAnimationFrame(scanBlocks);
    return () => cancelAnimationFrame(raf);
  }, [contentKey, scanBlocks]);

  React.useEffect(() => {
    const root = editorRootRef.current;
    if (!root) return;

    let rafId: number | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleScan = () => {
      if (debounceTimer !== null) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          scanBlocks();
        });
      }, 250);
    };

    const initialRaf = requestAnimationFrame(scanBlocks);

    const observer = new MutationObserver((mutations) => {
      const onlyInsideCanvas = mutations.every((m) => {
        const target = m.target instanceof Element ? m.target : m.target.parentElement;
        return Boolean(target?.closest('[data-slot="excalidraw-block"]'));
      });
      if (onlyInsideCanvas) return;
      scheduleScan();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-content-type", "data-level", "data-checked"],
    });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(initialRaf);
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [editorRootRef, scanBlocks]);

  React.useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) return;

    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        computeActiveBlock();
      });
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [computeActiveBlock, scrollContainerRef]);

  React.useEffect(() => {
    const activeBtn = navListRef.current?.querySelector<HTMLElement>('[aria-current="location"]');
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, blocks.length]);

  React.useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
      lastHighlightedRef.current?.classList.remove("modus-block-jump-highlight");
    };
  }, []);

  const jumpToBlock = React.useCallback((index: number) => {
    const target = elementsRef.current[index];
    if (!(target instanceof HTMLElement)) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "center",
    });
    setActiveIndex(index);

    if (!prefersReducedMotion) {
      lastHighlightedRef.current?.classList.remove("modus-block-jump-highlight");
      if (highlightTimerRef.current !== null) clearTimeout(highlightTimerRef.current);
      target.classList.add("modus-block-jump-highlight");
      lastHighlightedRef.current = target;
      highlightTimerRef.current = setTimeout(() => {
        target.classList.remove("modus-block-jump-highlight");
        if (lastHighlightedRef.current === target) lastHighlightedRef.current = null;
        highlightTimerRef.current = null;
      }, 1250);
    }
  }, []);

  const updateHovered = React.useCallback((idx: number, target: HTMLElement) => {
    const railRect = railRef.current?.getBoundingClientRect();
    const btnRect = target.getBoundingClientRect();
    const topPx = railRect
      ? Math.max(
          0,
          Math.min(railRect.height - 50, btnRect.top - railRect.top + btnRect.height / 2 - 24),
        )
      : 0;
    setHoveredState({ index: idx, topPx });
  }, []);

  const total = blocks.length;
  const hoveredBlock = hoveredState !== null ? blocks[hoveredState.index] : null;
  const isDense = total > 30;
  const isUltraDense = total > 70;

  if (total === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-y-0 right-4 z-20 hidden items-center sm:flex">
      <div
        ref={railRef}
        onMouseLeave={() => setHoveredState(null)}
        className="pointer-events-auto relative flex max-h-[60vh] flex-col items-end py-2 select-none"
      >
        <nav
          aria-label={`Block navigator (${total} ${total === 1 ? "block" : "blocks"})`}
          className="flex min-h-0 flex-col items-end overflow-y-auto px-1 scrollbar-none [&::-webkit-scrollbar]:hidden"
        >
          <ul
            ref={navListRef}
            className={cn(
              "flex flex-col items-end",
              isUltraDense ? "gap-1" : isDense ? "gap-1.5" : "gap-2",
            )}
          >
            {blocks.map((block, idx) => {
              const isActive = idx === activeIndex;
              const isHovered = hoveredState?.index === idx;
              return (
                <li key={`${idx}-${block.type}`}>
                  <button
                    type="button"
                    aria-current={isActive ? "location" : undefined}
                    aria-label={`${block.label}${block.preview ? ` — ${block.preview}` : ""}`}
                    onClick={() => jumpToBlock(idx)}
                    onMouseEnter={(e) => updateHovered(idx, e.currentTarget)}
                    onFocus={(e) => updateHovered(idx, e.currentTarget)}
                    onBlur={() => setHoveredState(null)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        jumpToBlock(Math.min(total - 1, idx + 1));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        jumpToBlock(Math.max(0, idx - 1));
                      } else if (e.key === "Home") {
                        e.preventDefault();
                        jumpToBlock(0);
                      } else if (e.key === "End") {
                        e.preventDefault();
                        jumpToBlock(total - 1);
                      }
                    }}
                    className={cn(
                      "flex w-8 cursor-pointer items-center justify-end rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-brand-purple",
                      isUltraDense ? "py-0.5" : "py-1",
                    )}
                  >
                    <span
                      className={cn(
                        "block rounded-full transition-all duration-150",
                        getLineClass(block, isActive, isHovered),
                      )}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Preview tooltip beside hovered/focused line */}
        {hoveredBlock && hoveredState && (
          <div
            role="tooltip"
            style={{ top: `${hoveredState.topPx}px` }}
            className="pointer-events-none absolute right-[calc(100%+10px)] z-30 w-52 rounded-xl border border-border bg-popover/95 px-3 py-2 text-left text-popover-foreground shadow-lg backdrop-blur-sm"
          >
            <p className="text-[11px] font-medium text-brand-purple">{hoveredBlock.label}</p>
            <p
              className={cn(
                "mt-0.5 truncate text-[12px] leading-snug",
                hoveredBlock.preview ? "text-foreground" : "italic text-muted-foreground",
              )}
            >
              {hoveredBlock.preview || "Empty block"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
});
