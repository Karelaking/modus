"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  DeleteDustbin01Icon,
  GlobeIcon,
  MapIcon,
  PaintBrushIcon,
  PencilEditIcon,
  RefreshIcon,
} from "@pikaicons/core-free";

import {
  buildGoogleMapsEmbedUrl,
  buildYouTubeEmbedUrl,
  fetchBookmarkPreview,
  formatCoordinates,
  formatYouTubeTimestamp,
  getCachedBookmarkPreview,
  getHostname,
  isExcalidrawExternalUrl,
  type ModusBookmarkDoc,
  parseBookmarkJson,
  parseGoogleMapsUrl,
  parseYouTubeUrl,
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
 * Non-blocking matte Web Bookmark, YouTube, and Google Maps embed block.
 * Defers metadata fetching via IntersectionObserver + requestIdleCallback and keeps heavy
 * iframes behind lightweight click-to-load facades so notes stay fast and responsive.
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
  const [ytPlaying, setYtPlaying] = React.useState(false);
  const [mapActive, setMapActive] = React.useState(false);
  const [excalidrawActive, setExcalidrawActive] = React.useState(false);
  const [embedHeight, setEmbedHeight] = React.useState<number>(() => parsedDoc.embedHeight ?? 380);
  const [resizingEmbed, setResizingEmbed] = React.useState(false);
  const embedHeightRef = React.useRef(embedHeight);
  const excalidrawFrameWrapRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    embedHeightRef.current = embedHeight;
  }, [embedHeight]);

  const onChangeRef = React.useRef(onChange);
  const lastJsonRef = React.useRef(bookmarkJson);
  const fetchedForUrlRef = React.useRef<string>("");
  const fetchAbortRef = React.useRef<AbortController | null>(null);
  const resizeCleanupRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  React.useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  const [prevBookmarkJson, setPrevBookmarkJson] = React.useState(bookmarkJson);
  if (bookmarkJson !== prevBookmarkJson) {
    setPrevBookmarkJson(bookmarkJson);
    if (bookmarkJson !== lastJsonRef.current) {
      lastJsonRef.current = bookmarkJson;
      setDoc(parsedDoc);
      setImageFailed(false);
      setFaviconFailed(false);
      setYtPlaying(false);
      setMapActive(false);
      setExcalidrawActive(false);
      setEmbedHeight(parsedDoc.embedHeight ?? 380);
    }
  }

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

  const runPreviewFetch = React.useCallback(
    async (url: string, force = false) => {
      const safeUrl = sanitizeHttpUrl(url);
      if (!safeUrl) return;
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      setLoading(true);
      try {
        const next = await fetchBookmarkPreview(safeUrl, { force, signal: controller.signal });
        if (controller.signal.aborted) return;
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
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        if (!controller.signal.aborted) {
          React.startTransition(() => {
            setLoading(false);
          });
        }
      }
    },
    [editable],
  );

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
      setYtPlaying(false);
      setMapActive(false);
      setExcalidrawActive(false);
      onChangeRef.current(nextJson);
      void runPreviewFetch(safe, true);
    },
    [doc.url, runPreviewFetch],
  );

  const safeHref = sanitizeHttpUrl(doc.url);
  const youtube = React.useMemo(() => parseYouTubeUrl(safeHref), [safeHref]);
  const maps = React.useMemo(() => parseGoogleMapsUrl(safeHref), [safeHref]);
  const isExcalidrawLink = React.useMemo(() => isExcalidrawExternalUrl(safeHref), [safeHref]);
  const displayDomain = youtube
    ? "YouTube"
    : maps
      ? "Google Maps"
      : isExcalidrawLink
        ? "Excalidraw"
        : doc.siteName || (safeHref ? getHostname(safeHref) : "Link");
  const showImage = Boolean(doc.image && !imageFailed);
  const showFavicon = Boolean(doc.favicon && !faviconFailed);

  const persistEmbedHeight = React.useCallback(
    (nextHeight: number) => {
      const clamped = Math.round(Math.min(900, Math.max(200, nextHeight)));
      const updatedDoc: ModusBookmarkDoc = { ...doc, embedHeight: clamped };
      const nextJson = serializeBookmarkJson(updatedDoc);
      if (nextJson === lastJsonRef.current) return;
      lastJsonRef.current = nextJson;
      setDoc(updatedDoc);
      if (editable) onChangeRef.current(nextJson);
    },
    [doc, editable],
  );

  const handleEmbedResizeDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      event.preventDefault();
      event.stopPropagation();
      const target = event.currentTarget;
      const startY = event.clientY;
      const startHeight = embedHeightRef.current;
      let latest = startHeight;
      let rafId = 0;
      setResizingEmbed(true);
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic event errors
      }
      const onMove = (ev: PointerEvent) => {
        latest = Math.round(Math.min(900, Math.max(200, startHeight + (ev.clientY - startY))));
        if (rafId) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (excalidrawFrameWrapRef.current) {
            excalidrawFrameWrapRef.current.style.height = `${latest}px`;
          }
        });
      };
      const cleanup = () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", onUp);
        target.removeEventListener("pointercancel", onUp);
        if (resizeCleanupRef.current === cleanup) {
          resizeCleanupRef.current = null;
        }
      };
      const onUp = () => {
        cleanup();
        if (excalidrawFrameWrapRef.current) {
          excalidrawFrameWrapRef.current.style.height = `${latest}px`;
        }
        setResizingEmbed(false);
        setEmbedHeight(latest);
        persistEmbedHeight(latest);
      };
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = cleanup;
      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", onUp);
      target.addEventListener("pointercancel", onUp);
    },
    [persistEmbedHeight],
  );

  const handleEmbedResizeKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const next = Math.round(
        Math.min(
          900,
          Math.max(200, embedHeightRef.current + (event.key === "ArrowDown" ? 32 : -32)),
        ),
      );
      setEmbedHeight(next);
      persistEmbedHeight(next);
    },
    [persistEmbedHeight],
  );

  const actionControls = editable && (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-lg border border-border/80 bg-popover/90 p-0.5 text-muted-foreground opacity-0 shadow-xs backdrop-blur-sm transition-opacity focus-within:opacity-100 group-hover/bookmark:opacity-100 [@media(hover:none)]:opacity-100",
        !youtube && !maps && !isExcalidrawLink && "absolute top-2 right-2",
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
  );

  if (youtube) {
    const thumbnailSrc = !imageFailed && doc.image ? doc.image : youtube.thumbnailUrl;
    const videoTitle =
      doc.title && doc.title.toLowerCase() !== "youtube" ? doc.title : "YouTube video";

    return (
      <div
        ref={hostRef}
        data-slot="youtube-embed"
        contentEditable={false}
        className="group/bookmark relative my-3 w-full overflow-hidden rounded-xl border border-border bg-surface text-surface-foreground"
      >
        {/* 16:9 click-to-play facade or live YouTube iframe */}
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {ytPlaying ? (
            <iframe
              src={buildYouTubeEmbedUrl(youtube, true)}
              title={videoTitle}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 size-full border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => setYtPlaying(true)}
              aria-label={`Play YouTube video: ${videoTitle}`}
              className="group/play relative block size-full cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-inset"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailSrc}
                alt={videoTitle}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!imageFailed && doc.image) setImageFailed(true);
                }}
                className="size-full object-cover transition-[scale] duration-300 ease-out group-hover/play:scale-[1.02] motion-reduce:transition-none"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent transition-colors group-hover/play:from-black/35"
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 flex h-12 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-black/75 text-white shadow-lg backdrop-blur-xs transition-[scale,background-color] duration-200 group-hover/play:scale-105 group-hover/play:bg-[#ff0000] motion-reduce:transition-none"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 size-6">
                  <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
                </svg>
              </span>
              {youtube.startSeconds > 0 && (
                <span className="absolute right-3 bottom-3 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                  Starts at {formatYouTubeTimestamp(youtube.startSeconds)}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Calm metadata bar underneath */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3.5 py-2.5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-[13.5px] leading-snug font-medium text-foreground">
              {videoTitle}
            </p>
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
              {showFavicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={doc.favicon}
                  alt=""
                  width={13}
                  height={13}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFaviconFailed(true)}
                  className="size-3.5 shrink-0 rounded-[3px] object-contain"
                />
              ) : (
                <PikaIcon
                  icon={GlobeIcon}
                  className="size-3.5 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              )}
              <span className="truncate">
                {doc.description ? `${doc.description} · YouTube` : "YouTube"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {ytPlaying && (
              <button
                type="button"
                onClick={() => setYtPlaying(false)}
                className="inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                Close player
              </button>
            )}
            <a
              href={youtube.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-md border border-border/80 bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-brand-purple/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Open ↗
            </a>
            {actionControls}
          </div>
        </div>
      </div>
    );
  }

  if (maps) {
    const embedUrl = buildGoogleMapsEmbedUrl(maps);
    const coords = formatCoordinates(maps.lat, maps.lng);
    const rawTitle = doc.title?.trim() ?? "";
    const mapTitle =
      rawTitle &&
      rawTitle.toLowerCase() !== "google maps" &&
      rawTitle.toLowerCase() !== "google maps location" &&
      rawTitle.toLowerCase() !== "bookmark"
        ? rawTitle
        : maps.label;
    const hasCustomThumb = Boolean(
      doc.image && !imageFailed && !/\/images\/branding\/|google\.com\/logos\//i.test(doc.image),
    );
    const subtitle =
      coords || (doc.description && doc.description !== mapTitle ? doc.description : "");

    return (
      <div
        ref={hostRef}
        data-slot="google-maps-embed"
        contentEditable={false}
        className="group/bookmark relative my-3 w-full overflow-hidden rounded-xl border border-border bg-surface text-surface-foreground"
      >
        {/* Map stage: calm cartographic preview facade until clicked */}
        <div className="relative h-56 w-full overflow-hidden bg-background sm:h-64">
          {mapActive && embedUrl ? (
            <iframe
              src={embedUrl}
              title={`Map: ${mapTitle}`}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 size-full border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                if (embedUrl) {
                  setMapActive(true);
                } else {
                  void runPreviewFetch(doc.url, true);
                }
              }}
              aria-label={
                embedUrl
                  ? `Open interactive map for ${mapTitle}`
                  : `Resolve map link for ${mapTitle}`
              }
              className="group/map relative flex size-full cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-inset"
            >
              {hasCustomThumb ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={doc.image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="absolute inset-0 size-full object-cover transition-[scale] duration-300 ease-out group-hover/map:scale-[1.02] motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-black/10"
                  />
                </>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="notion-grid-corner pointer-events-none absolute inset-0 opacity-60"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_50%,color-mix(in_oklab,var(--brand-purple)_8%,transparent),transparent_72%)]"
                  />
                </>
              )}

              <span
                className={cn(
                  "relative z-10 flex size-11 items-center justify-center rounded-xl border shadow-sm transition-[translate,scale] duration-200 group-hover/map:-translate-y-0.5 group-hover/map:scale-105 motion-reduce:transition-none",
                  hasCustomThumb
                    ? "border-white/25 bg-black/65 text-white backdrop-blur-xs"
                    : "border-brand-purple/25 bg-card text-brand-purple",
                )}
              >
                <PikaIcon icon={MapIcon} className="size-5" aria-hidden="true" />
              </span>

              <span className="relative z-10 flex flex-col items-center gap-1 px-6">
                <span
                  className={cn(
                    "max-w-md truncate text-sm font-semibold",
                    hasCustomThumb ? "text-white drop-shadow-xs" : "text-foreground",
                  )}
                >
                  {mapTitle}
                </span>
                <span
                  className={cn(
                    "font-mono text-[11px]",
                    hasCustomThumb ? "text-white/85" : "text-muted-foreground",
                  )}
                >
                  {embedUrl
                    ? loading
                      ? "Loading preview…"
                      : "Click to explore interactive map"
                    : loading
                      ? "Resolving short link…"
                      : "Click to resolve map link"}
                </span>
              </span>
            </button>
          )}
        </div>

        {/* Clean footer strip matching YouTube embed aesthetic */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3.5 py-2.5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-[13.5px] leading-snug font-medium text-foreground">
              {mapTitle}
            </p>
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
              <PikaIcon
                icon={MapIcon}
                className="size-3.5 shrink-0 text-brand-purple"
                aria-hidden="true"
              />
              <span className="truncate">
                {subtitle ? `${subtitle} · Google Maps` : "Google Maps"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {mapActive && (
              <button
                type="button"
                onClick={() => setMapActive(false)}
                className="inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                Hide map
              </button>
            )}
            <a
              href={maps.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-md border border-border/80 bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-brand-purple/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Open ↗
            </a>
            {actionControls}
          </div>
        </div>
      </div>
    );
  }

  if (isExcalidrawLink) {
    const boardTitle =
      doc.title && doc.title.toLowerCase() !== "excalidraw" ? doc.title : "Excalidraw board";

    return (
      <div
        ref={hostRef}
        data-slot="excalidraw-link-embed"
        contentEditable={false}
        className="group/bookmark relative my-3 w-full overflow-hidden rounded-xl border border-border bg-surface text-surface-foreground"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <PikaIcon
              icon={PaintBrushIcon}
              className="size-3.5 shrink-0 text-brand-purple"
              aria-hidden="true"
            />
            <span className="truncate text-xs font-semibold text-foreground">{boardTitle}</span>
            <span className="font-mono text-[11px] text-muted-foreground">Excalidraw</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExcalidrawActive((prev) => !prev)}
              className="inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              {excalidrawActive ? "Collapse" : "Preview embed"}
            </button>
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center rounded-md border border-border/80 bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-brand-purple/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Open ↗
            </a>
            {actionControls}
          </div>
        </div>

        {excalidrawActive ? (
          <>
            <div
              ref={excalidrawFrameWrapRef}
              style={{ height: `${embedHeight}px` }}
              className={cn(
                "relative w-full overflow-hidden bg-background",
                resizingEmbed && "pointer-events-none select-none",
              )}
            >
              <iframe
                src={safeHref}
                title={boardTitle}
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="absolute inset-0 size-full border-0"
              />
            </div>
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="horizontal"
              aria-label="Resize external Excalidraw preview height"
              aria-valuemin={200}
              aria-valuemax={900}
              aria-valuenow={embedHeight}
              onPointerDown={handleEmbedResizeDown}
              onKeyDown={handleEmbedResizeKeyDown}
              className={cn(
                "group/resize flex h-3.5 w-full cursor-ns-resize touch-none items-center justify-center border-t border-border/60 bg-surface/60 outline-none transition-colors hover:bg-brand-purple-soft/60 focus-visible:bg-brand-purple-soft/80",
                resizingEmbed && "bg-brand-purple-soft/80",
              )}
            >
              <span
                aria-hidden="true"
                className="h-1 w-10 rounded-full bg-border transition-colors group-hover/resize:bg-brand-purple/70 group-focus-visible/resize:bg-brand-purple"
              />
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setExcalidrawActive(true)}
            aria-label={`Preview external Excalidraw board: ${boardTitle}`}
            className="group/exlink relative flex h-44 w-full cursor-pointer flex-col items-center justify-center gap-2.5 overflow-hidden bg-background text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-inset"
          >
            <span
              aria-hidden="true"
              className="notion-grid-corner pointer-events-none absolute inset-0 opacity-55"
            />
            <span className="relative z-10 flex size-10 items-center justify-center rounded-lg border border-brand-purple/25 bg-card text-brand-purple transition-[translate,scale] duration-200 group-hover/exlink:-translate-y-0.5 group-hover/exlink:scale-105 motion-reduce:transition-none">
              <PikaIcon icon={PaintBrushIcon} className="size-4.5" aria-hidden="true" />
            </span>
            <span className="relative z-10 flex flex-col items-center gap-0.5 px-6">
              <span className="max-w-md truncate text-xs font-medium text-foreground">
                {boardTitle}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">
                External link · Click to preview or Open ↗
              </span>
            </span>
          </button>
        )}
      </div>
    );
  }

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
              <PikaIcon
                icon={GlobeIcon}
                className="size-3.5 shrink-0 opacity-70"
                aria-hidden="true"
              />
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

      {actionControls}
    </div>
  );
});
