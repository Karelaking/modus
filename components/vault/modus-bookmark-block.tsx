"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  DeleteDustbin01Icon,
  GlobeIcon,
  PencilEditIcon,
  RefreshIcon,
} from "@pikaicons/core-free";

import {
  fetchBookmarkPreview,
  getCachedBookmarkPreview,
  getHostname,
  type ModusBookmarkDoc,
  parseBookmarkJson,
  sanitizeHttpUrl,
  serializeBookmarkJson,
} from "@/lib/modus-bookmark";
import { cn } from "@/lib/utils";

export interface ModusBookmarkBlockViewProps {
  bookmarkJson: string;
  editable: boolean;
  onChange: (nextBookmarkJson: string) => void;
  onRemove?: () => void;
}

function scheduleIdleWork(task: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === "function") {
    const id = win.requestIdleCallback(task, { timeout: 1200 });
    return () => win.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(task, 0);
  return () => window.clearTimeout(timer);
}

/**
 * Non-blocking matte Web Bookmark card.
 * Defers metadata fetching via IntersectionObserver + requestIdleCallback so off-screen
 * bookmarks never block initial render, scroll, or typing, and persists resolved metadata
 * directly inside portable Markdown (` ```modus-bookmark `).
 */
export const ModusBookmarkBlockView = React.memo(function ModusBookmarkBlockView({
  bookmarkJson,
  editable,
  onChange,
  onRemove,
}: ModusBookmarkBlockViewProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const parsedDoc = React.useMemo(() => parseBookmarkJson(bookmarkJson), [bookmarkJson]);
  const [doc, setDoc] = React.useState<ModusBookmarkDoc>(parsedDoc);
  const [isVisible, setIsVisible] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [imageFailed, setImageFailed] = React.useState(false);
  const [faviconFailed, setFaviconFailed] = React.useState(false);

  const onChangeRef = React.useRef(onChange);
  const lastJsonRef = React.useRef(bookmarkJson);
  const fetchedForUrlRef = React.useRef<string>("");

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  React.useEffect(() => {
    if (bookmarkJson === lastJsonRef.current) return;
    lastJsonRef.current = bookmarkJson;
    setDoc(parsedDoc);
    setImageFailed(false);
    setFaviconFailed(false);
  }, [bookmarkJson, parsedDoc]);

  // Observe visibility so off-screen bookmarks never trigger network fetches on note load
  React.useEffect(() => {
    const el = hostRef.current;
    if (!el || isVisible) return;
    if (typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  const runPreviewFetch = React.useCallback(async (url: string, force = false) => {
    const safeUrl = sanitizeHttpUrl(url);
    if (!safeUrl) return;
    const controller = new AbortController();
    setLoading(true);
    try {
      const next = await fetchBookmarkPreview(safeUrl, { force, signal: controller.signal });
      const nextJson = serializeBookmarkJson(next);
      lastJsonRef.current = nextJson;
      fetchedForUrlRef.current = safeUrl;
      React.startTransition(() => {
        setDoc(next);
        setImageFailed(false);
        setFaviconFailed(false);
      });
      if (editable) {
        onChangeRef.current(nextJson);
      }
    } finally {
      React.startTransition(() => {
        setLoading(false);
      });
    }
  }, [editable]);

  // Automatically hydrate metadata once visible when the block has not been fetched yet
  React.useEffect(() => {
    if (!isVisible || !doc.url) return;
    if (doc.fetchedAt) return;
    if (fetchedForUrlRef.current === doc.url) return;

    const cached = getCachedBookmarkPreview(doc.url);
    if (cached) {
      const nextJson = serializeBookmarkJson(cached);
      lastJsonRef.current = nextJson;
      fetchedForUrlRef.current = doc.url;
      React.startTransition(() => {
        setDoc(cached);
        setImageFailed(false);
        setFaviconFailed(false);
      });
      if (editable && nextJson !== bookmarkJson) {
        onChangeRef.current(nextJson);
      }
      return;
    }

    fetchedForUrlRef.current = doc.url;
    const cancelIdle = scheduleIdleWork(() => {
      void runPreviewFetch(doc.url, false);
    });
    return cancelIdle;
  }, [bookmarkJson, doc.fetchedAt, doc.url, editable, isVisible, runPreviewFetch]);

  const handleEditUrl = React.useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = typeof window !== "undefined" ? window.prompt("Bookmark URL", doc.url) : null;
      if (!raw) return;
      const safe = sanitizeHttpUrl(raw);
      if (!safe || safe === doc.url) return;
      const resetDoc: ModusBookmarkDoc = {
        url: safe,
        title: getHostname(safe),
        description: "",
        siteName: getHostname(safe),
        image: "",
        favicon: "",
      };
      const nextJson = serializeBookmarkJson(resetDoc);
      lastJsonRef.current = nextJson;
      fetchedForUrlRef.current = "";
      setDoc(resetDoc);
      setImageFailed(false);
      setFaviconFailed(false);
      onChangeRef.current(nextJson);
      void runPreviewFetch(safe, true);
    },
    [doc.url, runPreviewFetch],
  );

  const safeHref = sanitizeHttpUrl(doc.url);
  const displayDomain = doc.siteName || (safeHref ? getHostname(safeHref) : "Link");
  const showImage = Boolean(doc.image && !imageFailed);
  const showFavicon = Boolean(doc.favicon && !faviconFailed);

  return (
    <div
      ref={hostRef}
      data-slot="bookmark-card"
      contentEditable={false}
      className="group/bookmark relative my-2.5 w-full overflow-hidden rounded-xl border border-border bg-surface text-surface-foreground transition-colors hover:border-foreground/25"
    >
      <a
        href={safeHref || "#"}
        target={safeHref ? "_blank" : undefined}
        rel={safeHref ? "noopener noreferrer" : undefined}
        onClick={(e) => {
          if (!safeHref) e.preventDefault();
        }}
        className="flex min-h-24 w-full items-stretch text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 focus-visible:ring-inset"
      >
        {/* Left text column (fixed min-h prevents CLS while metadata loads) */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 px-3.5 py-3">
          <div className="min-w-0 space-y-1">
            {loading && !doc.fetchedAt ? (
              <>
                <div className="h-4 w-2/3 animate-pulse rounded bg-foreground/10" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-foreground/8" />
              </>
            ) : (
              <>
                <p className="truncate text-[13.5px] leading-snug font-medium text-foreground">
                  {doc.title || displayDomain}
                </p>
                {doc.description ? (
                  <p className="line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
                    {doc.description}
                  </p>
                ) : (
                  <p className="truncate font-mono text-[11px] text-muted-foreground/75">
                    {safeHref}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            {showFavicon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={doc.favicon}
                alt=""
                width={14}
                height={14}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFaviconFailed(true)}
                className="size-3.5 shrink-0 rounded-[3px] object-contain"
              />
            ) : (
              <PikaIcon icon={GlobeIcon} className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
            )}
            <span className="truncate">{displayDomain}</span>
          </div>
        </div>

        {/* Right preview thumbnail */}
        {showImage && (
          <div className="relative hidden w-36 shrink-0 overflow-hidden border-l border-border/60 bg-muted/40 sm:block sm:w-44">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={doc.image}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="size-full object-cover"
            />
          </div>
        )}
      </a>

      {/* Quiet hover/focus actions */}
      {editable && (
        <div
          className={cn(
            "absolute top-2 right-2 flex items-center gap-0.5 rounded-lg border border-border/80 bg-popover/90 p-0.5 text-muted-foreground opacity-0 shadow-xs backdrop-blur-sm transition-opacity focus-within:opacity-100 group-hover/bookmark:opacity-100 [@media(hover:none)]:opacity-100",
          )}
        >
          <button
            type="button"
            title="Refresh link preview"
            aria-label="Refresh link preview"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void runPreviewFetch(doc.url, true);
            }}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground/30"
          >
            <PikaIcon
              icon={RefreshIcon}
              className={cn("size-3.5", loading && "animate-spin")}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            title="Edit bookmark URL"
            aria-label="Edit bookmark URL"
            onClick={handleEditUrl}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground/30"
          >
            <PikaIcon icon={PencilEditIcon} className="size-3.5" aria-hidden="true" />
          </button>
          {onRemove && (
            <button
              type="button"
              title="Remove bookmark"
              aria-label="Remove bookmark"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRemove();
              }}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-foreground/30"
            >
              <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});
