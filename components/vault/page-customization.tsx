"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  DeleteDustbin01Icon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  EMOJI_CATEGORIES,
  extractFirstEmojiGrapheme,
  isPureEmojiInput,
  RANDOM_EMOJI_POOL,
  readRecentEmojis,
  recordRecentEmoji,
  searchEmojiEntries,
  type EmojiEntry,
} from "@/lib/modus-emoji";
import { isModusAssetUrl } from "@/lib/modus-media";
import { isStaticAppTarget } from "@/lib/platform";
import {
  COVER_GRADIENT_PRESETS,
  COVER_SOLID_PRESETS,
  getPageIconDisplay,
  sanitizePageIcon,
  type CoverDisplay,
  type PageProperty,
} from "@/lib/modus-page-style";
import { resolveVaultAssetUrl } from "@/lib/modus-vault";

/** Resolves vault-backed icon images to a displayable object URL. */
function useResolvedIconSource(source: string): string | null {
  const [resolved, setResolved] = React.useState<{ key: string; url: string } | null>(null);
  const needsAsync = isModusAssetUrl(source);

  React.useEffect(() => {
    if (!needsAsync) return;
    let active = true;
    void resolveVaultAssetUrl(source).then((url) => {
      if (active) setResolved({ key: source, url });
    });
    return () => {
      active = false;
    };
  }, [needsAsync, source]);

  return needsAsync ? (resolved?.key === source ? resolved.url : null) : source;
}

function IconImage({ source, className }: { source: string; className?: string }) {
  const resolved = useResolvedIconSource(source);
  if (!resolved) {
    return (
      <span className={cn("animate-pulse rounded bg-surface", className)} aria-hidden="true" />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt=""
      aria-hidden="true"
      draggable={false}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}

/** Renders any supported page icon: an emoji/symbol glyph or a custom image. */
export function PageIconView({
  icon,
  className,
  imageClassName,
}: {
  icon: string | null;
  className?: string;
  imageClassName?: string;
}) {
  const display = React.useMemo(() => getPageIconDisplay(icon), [icon]);
  if (!display) return null;
  if (display.kind === "image") {
    return <IconImage source={display.source} className={imageClassName} />;
  }
  return (
    <span aria-hidden="true" className={cn("modus-page-icon-glyph", className)}>
      {display.value}
    </span>
  );
}

/** Renders a note's page icon when set, otherwise the standard file-type glyph. */
export function VaultPageGlyph({
  icon,
  fallback,
  className,
}: {
  icon?: string | null;
  fallback: React.ReactNode;
  className?: string;
}) {
  const display = React.useMemo(() => getPageIconDisplay(icon ?? null), [icon]);
  if (!display) return <>{fallback}</>;
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center leading-none", className)}
    >
      <PageIconView
        icon={icon ?? null}
        className="text-[1em]"
        imageClassName="size-[1.2em] object-contain"
      />
    </span>
  );
}

export interface PageIconPickerPopoverProps {
  icon: string | null;
  onSelect: (icon: string) => void;
  onRemove: () => void;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
  uploadError: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactElement;
  align?: "start" | "center" | "end";
}

export function PageIconPickerPopover({
  icon,
  onSelect,
  onRemove,
  onUpload,
  uploading,
  uploadError,
  open,
  onOpenChange,
  trigger,
  align = "start",
}: PageIconPickerPopoverProps) {
  const [activeTab, setActiveTab] = React.useState<"emoji" | "upload">("emoji");
  const [query, setQuery] = React.useState("");
  const [customIconError, setCustomIconError] = React.useState<string | null>(null);
  const [categoryId, setCategoryId] = React.useState<string>(EMOJI_CATEGORIES[0].id);
  const [recentEmojis, setRecentEmojis] = React.useState<string[]>(() => readRecentEmojis());
  const osShortcut = React.useSyncExternalStore(
    () => () => {},
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌃⌘Space" : "Win + ."),
    () => "Win + .",
  );
  const iconFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setRecentEmojis(readRecentEmojis());
      setCustomIconError(null);
    } else {
      setQuery("");
      setActiveTab("emoji");
    }
  }

  const selectIconAndRemember = React.useCallback(
    (value: string) => {
      const cleaned = sanitizePageIcon(value.trim());
      if (!cleaned) {
        setCustomIconError("Enter a valid emoji, symbol, or image URL.");
        return;
      }
      setCustomIconError(null);
      if (isPureEmojiInput(cleaned)) {
        setRecentEmojis(recordRecentEmoji(cleaned));
      }
      onSelect(cleaned);
      setQuery("");
      onOpenChange(false);
    },
    [onOpenChange, onSelect],
  );

  const searchResults: readonly EmojiEntry[] = React.useMemo(() => {
    if (!query.trim()) return [];
    return searchEmojiEntries(query).slice(0, 120);
  }, [query]);

  const handlePickRandom = () => {
    const pool = RANDOM_EMOJI_POOL;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) {
      selectIconAndRemember(next);
    }
  };

  const handleFilterChange = (raw: string) => {
    setCustomIconError(null);
    // When a user inserts ANY emoji directly from the native OS / mobile keyboard, apply it immediately.
    if (isPureEmojiInput(raw)) {
      const grapheme = extractFirstEmojiGrapheme(raw);
      if (grapheme) {
        selectIconAndRemember(grapheme);
        return;
      }
    }
    setQuery(raw);
  };

  const scrollToCategory = (id: string) => {
    setCategoryId(id);
    setQuery("");
    const el = scrollRef.current?.querySelector(`[data-emoji-cat="${id}"]`);
    if (el instanceof HTMLElement) {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({
        block: "start",
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        align={align}
        sideOffset={8}
        className="w-[min(25rem,calc(100vw-2rem))] gap-0 overflow-hidden rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-lg"
      >
        {/* Top Notion-style tab bar */}
        <div className="flex items-center justify-between border-b border-border px-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("emoji")}
              className={cn(
                "cursor-pointer border-b-2 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                activeTab === "emoji"
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Emoji
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={cn(
                "cursor-pointer border-b-2 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                activeTab === "upload"
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Upload
            </button>
          </div>
          {icon && (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
              aria-label="Remove page icon"
              className="cursor-pointer rounded px-1.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Remove
            </button>
          )}
        </div>

        {activeTab === "emoji" ? (
          <div className="flex flex-col">
            {/* Filter + Native OS emoji keyboard input + Random button */}
            <div className="flex items-center gap-1.5 px-3 pt-3 pb-2">
              <div className="relative min-w-0 flex-1">
                <PikaIcon
                  icon={SearchIcon}
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  ref={searchInputRef}
                  autoFocus
                  value={query}
                  onChange={(e) => handleFilterChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && query.trim()) {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      selectIconAndRemember(query);
                    }
                  }}
                  placeholder={`Filter or press ${osShortcut}…`}
                  aria-label="Filter emojis or insert any native system emoji"
                  className="h-8 bg-background/60 pl-8 text-[13px]"
                />
              </div>
              <button
                type="button"
                onClick={handlePickRandom}
                title="Pick a random emoji"
                aria-label="Pick a random emoji"
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-background/50 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                <PikaIcon icon={RefreshIcon} className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {customIconError && (
              <p className="px-3 pb-1.5 text-[11px] text-destructive">{customIconError}</p>
            )}

            {/* Scrollable native OS emoji grid */}
            <div ref={scrollRef} className="max-h-72 overflow-y-auto px-3 pb-2">
              {query.trim() ? (
                <div className="space-y-2 py-1">
                  <p className="text-[11px] font-medium text-muted-foreground">Search results</p>
                  {searchResults.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No match for “{query.trim()}”. Press{" "}
                      <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                        {osShortcut}
                      </kbd>{" "}
                      to insert any system emoji.
                    </p>
                  ) : (
                    <div className="grid grid-cols-9 gap-0.5">
                      {searchResults.map((entry) => (
                        <button
                          key={`${entry.char}-${entry.name}`}
                          type="button"
                          title={entry.name}
                          aria-label={entry.name}
                          onClick={() => selectIconAndRemember(entry.char)}
                          className={cn(
                            "modus-page-icon-glyph flex size-8 cursor-pointer items-center justify-center rounded-md text-[21px] transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-brand-purple",
                            icon === entry.char &&
                              "bg-brand-purple-soft ring-1 ring-brand-purple/40",
                          )}
                        >
                          {entry.char}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => selectIconAndRemember(query)}
                    className="w-full cursor-pointer rounded-md border border-border/80 py-1.5 text-[12px] font-medium text-foreground/85 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    Use “{query.trim()}” as page icon
                  </button>
                </div>
              ) : (
                <div className="space-y-3 py-1">
                  {recentEmojis.length > 0 && (
                    <section data-emoji-cat="recent">
                      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Recent</p>
                      <div className="grid grid-cols-9 gap-0.5">
                        {recentEmojis.map((char) => (
                          <button
                            key={`recent-${char}`}
                            type="button"
                            aria-label={`Use ${char}`}
                            onClick={() => selectIconAndRemember(char)}
                            className={cn(
                              "modus-page-icon-glyph flex size-8 cursor-pointer items-center justify-center rounded-md text-[21px] transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-brand-purple",
                              icon === char && "bg-brand-purple-soft ring-1 ring-brand-purple/40",
                            )}
                          >
                            {char}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {EMOJI_CATEGORIES.map((category) => (
                    <section key={category.id} data-emoji-cat={category.id}>
                      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                        {category.label}
                      </p>
                      <div className="grid grid-cols-9 gap-0.5">
                        {category.entries.map((entry) => (
                          <button
                            key={`${category.id}-${entry.char}`}
                            type="button"
                            title={entry.name}
                            aria-label={entry.name}
                            onClick={() => selectIconAndRemember(entry.char)}
                            className={cn(
                              "modus-page-icon-glyph flex size-8 cursor-pointer items-center justify-center rounded-md text-[21px] transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-brand-purple",
                              icon === entry.char &&
                                "bg-brand-purple-soft ring-1 ring-brand-purple/40",
                            )}
                          >
                            {entry.char}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom category rail + native keyboard hint */}
            <div className="flex items-center justify-between gap-1 border-t border-border bg-background/35 px-2 py-1.5">
              <div className="flex items-center gap-0.5 overflow-x-auto">
                {recentEmojis.length > 0 && (
                  <button
                    type="button"
                    title="Recent"
                    aria-label="Recent emojis"
                    onClick={() => scrollToCategory("recent")}
                    className={cn(
                      "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-sm transition-colors hover:bg-accent",
                      categoryId === "recent" && "bg-accent",
                    )}
                  >
                    🕒
                  </button>
                )}
                {EMOJI_CATEGORIES.map((category) => (
                  <button
                    key={`rail-${category.id}`}
                    type="button"
                    title={category.label}
                    aria-label={category.label}
                    onClick={() => scrollToCategory(category.id)}
                    className={cn(
                      "modus-page-icon-glyph flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-sm transition-colors hover:bg-accent",
                      categoryId === category.id && "bg-accent",
                    )}
                  >
                    {category.icon}
                  </button>
                ))}
              </div>
              <button
                type="button"
                title={`Focus input and press ${osShortcut} for every native system emoji`}
                onClick={() => searchInputRef.current?.focus()}
                className="shrink-0 cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {osShortcut}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 p-3">
            <div className="space-y-1.5">
              <p className="text-[12px] font-medium text-foreground">Upload custom icon</p>
              <p className="text-[11px] text-muted-foreground">
                PNG, JPG, WebP, GIF, AVIF, or SVG saved directly inside your local vault.
              </p>
              <input
                ref={iconFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
                className="sr-only"
                aria-label="Upload custom page icon"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void onUpload(file);
                }}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploading}
                onClick={() => iconFileInputRef.current?.click()}
                className="w-full gap-1.5 text-xs"
              >
                <PikaIcon icon={UploadBarUpIcon} className="size-3.5" aria-hidden="true" />
                {uploading ? "Uploading…" : "Choose image file"}
              </Button>
              {uploadError && (
                <p role="alert" className="text-[11px] text-destructive">
                  {uploadError}
                </p>
              )}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3">
              <p className="text-[12px] font-medium text-foreground">Paste image URL or emoji</p>
              <div className="flex items-center gap-1.5">
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setCustomIconError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && query.trim()) {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      selectIconAndRemember(query);
                    }
                  }}
                  placeholder="https://example.com/icon.png"
                  aria-label="Custom icon image URL or emoji"
                  className="h-8 min-w-0 flex-1 text-xs"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!query.trim()}
                  onClick={() => selectIconAndRemember(query)}
                  className="h-8 shrink-0 px-2.5 text-xs"
                >
                  Use
                </Button>
              </div>
              {customIconError && <p className="text-[11px] text-destructive">{customIconError}</p>}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export interface PageCoverPickerPopoverProps {
  cover: string | null;
  coverDisplay: CoverDisplay | null;
  coverPosition: number;
  onSelect: (cover: string) => void;
  onRemove: () => void;
  onChangePosition: (position: number) => void;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
  uploadError: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactElement;
  align?: "start" | "center" | "end";
}

interface BannerAsset {
  id: string;
  url: string;
  thumbUrl?: string;
  label: string;
  group: string;
}

let cachedBanners: BannerAsset[] | null = null;

export function PageCoverPickerPopover({
  cover,
  coverDisplay,
  coverPosition,
  onSelect,
  onRemove,
  onChangePosition,
  onUpload,
  uploading,
  uploadError,
  open,
  onOpenChange,
  trigger,
  align = "end",
}: PageCoverPickerPopoverProps) {
  const [activeTab, setActiveTab] = React.useState<"gallery" | "upload" | "link">("gallery");
  const [banners, setBanners] = React.useState<BannerAsset[]>(() => cachedBanners ?? []);
  const [bannersLoading, setBannersLoading] = React.useState(false);
  const [bannersError, setBannersError] = React.useState<string | null>(null);
  const [urlInput, setUrlInput] = React.useState("");
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadBanners = React.useCallback(async () => {
    setBannersLoading(cachedBanners === null);
    setBannersError(null);
    try {
      const endpoint = isStaticAppTarget() ? "/banners-manifest.json" : "/api/banners";
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { banners?: BannerAsset[] };
      const list = Array.isArray(data.banners) ? data.banners : [];
      cachedBanners = list;
      setBanners(list);
    } catch {
      if (!cachedBanners) {
        setBannersError("Could not load banners from /public/banners.");
      }
    } finally {
      setBannersLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      void loadBanners();
    });
    return () => cancelAnimationFrame(id);
  }, [loadBanners, open]);

  const groupedBanners = React.useMemo(() => {
    const groups = new Map<string, BannerAsset[]>();
    for (const banner of banners) {
      const key = banner.group || "Gallery";
      const list = groups.get(key);
      if (list) {
        list.push(banner);
      } else {
        groups.set(key, [banner]);
      }
    }
    return Array.from(groups.entries());
  }, [banners]);

  const applyUrl = () => {
    const candidate = urlInput.trim();
    const isValidRemote = /^https?:\/\/[^\s]+$/i.test(candidate);
    const isValidLocalBanner = /^\/banners\/[^\s\\?#]+$/i.test(candidate);
    if (!isValidRemote && !isValidLocalBanner) {
      setUrlError("Enter a valid http://, https://, or /banners/... image URL.");
      return;
    }
    setUrlError(null);
    onSelect(candidate);
    setUrlInput("");
    onOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        align={align}
        sideOffset={8}
        className="w-[min(28rem,calc(100vw-2rem))] gap-0 overflow-hidden rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-lg"
      >
        {/* Notion-style cover picker tab bar */}
        <div className="flex items-center justify-between border-b border-border px-3">
          <div className="flex items-center gap-4">
            {(
              [
                { id: "gallery", label: "Gallery" },
                { id: "upload", label: "Upload" },
                { id: "link", label: "Link" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "cursor-pointer border-b-2 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                  activeTab === tab.id
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {cover && (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
              aria-label="Remove page cover"
              className="cursor-pointer rounded px-1.5 py-1 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Remove
            </button>
          )}
        </div>

        {activeTab === "gallery" && (
          <div className="max-h-96 space-y-4 overflow-y-auto p-3">
            {/* Auto-discovered local banners from public/banners/ */}
            {bannersLoading ? (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-muted-foreground">Banners</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="h-14 animate-pulse rounded-md bg-surface" />
                  ))}
                </div>
              </div>
            ) : bannersError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface/50 px-3 py-2 text-xs text-muted-foreground">
                <span>{bannersError}</span>
                <button
                  type="button"
                  onClick={() => void loadBanners()}
                  className="cursor-pointer font-medium text-foreground underline underline-offset-2"
                >
                  Retry
                </button>
              </div>
            ) : groupedBanners.length > 0 ? (
              groupedBanners.map(([groupName, items]) => (
                <div
                  key={groupName}
                  className="space-y-2 [content-visibility:auto] [contain-intrinsic-size:auto_180px]"
                >
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {groupName === "Gallery" ? "Banners" : groupName}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {items.map((banner) => {
                      const active = cover === banner.url;
                      return (
                        <button
                          key={banner.id}
                          type="button"
                          title={banner.label}
                          aria-label={`Select ${banner.label} banner`}
                          aria-pressed={active}
                          onClick={() => {
                            onSelect(banner.url);
                            onOpenChange(false);
                          }}
                          className={cn(
                            "group/banner relative h-14 cursor-pointer overflow-hidden rounded-md border bg-surface transition-shadow focus-visible:outline-2 focus-visible:outline-brand-purple",
                            active
                              ? "border-brand-purple ring-2 ring-brand-purple/45"
                              : "border-border/70 hover:border-foreground/30",
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={banner.thumbUrl || banner.url}
                            alt={banner.label}
                            loading="lazy"
                            decoding="async"
                            width={180}
                            height={56}
                            className="size-full object-cover transition-transform duration-200 group-hover/banner:scale-[1.03]"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : null}

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground">Gradients</p>
              <div className="grid grid-cols-6 gap-1.5">
                {COVER_GRADIENT_PRESETS.map((preset) => {
                  const value = `gradient:${preset.id}`;
                  const active = cover === value;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={`${preset.label} gradient cover`}
                      aria-pressed={active}
                      onClick={() => {
                        onSelect(value);
                        onOpenChange(false);
                      }}
                      style={{ background: preset.css }}
                      className={`h-9 cursor-pointer rounded-md border transition-shadow focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        active
                          ? "border-brand-purple ring-2 ring-brand-purple/45"
                          : "border-border/70"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-muted-foreground">Solid colors</p>
              <div className="grid grid-cols-6 gap-1.5">
                {COVER_SOLID_PRESETS.map((preset) => {
                  const active = cover === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={`${preset.label} solid cover`}
                      aria-pressed={active}
                      onClick={() => {
                        onSelect(preset.id);
                        onOpenChange(false);
                      }}
                      style={{ background: preset.css }}
                      className={`h-9 cursor-pointer rounded-md border transition-shadow focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        active
                          ? "border-brand-purple ring-2 ring-brand-purple/45"
                          : "border-border/70"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {coverDisplay?.kind === "image" && (
              <div className="space-y-1.5 border-t border-border pt-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="modus-cover-position"
                    className="font-medium text-muted-foreground"
                  >
                    Vertical position
                  </label>
                  <span className="font-mono text-foreground">{coverPosition}%</span>
                </div>
                <input
                  id="modus-cover-position"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={coverPosition}
                  onChange={(e) => onChangePosition(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-brand-purple"
                />
              </div>
            )}
          </div>
        )}

        {activeTab === "upload" && (
          <div className="space-y-3 p-3">
            <p className="text-[12px] text-muted-foreground">
              Choose an image from your device. It will be optimized and stored in your local vault.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              className="sr-only"
              aria-label="Upload banner image"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void onUpload(file);
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-9 w-full justify-center gap-2 text-xs font-medium"
            >
              <PikaIcon icon={UploadBarUpIcon} className="size-4" aria-hidden="true" />
              {uploading ? "Uploading…" : "Choose an image"}
            </Button>
            {uploadError && (
              <p role="alert" className="text-xs text-destructive">
                {uploadError}
              </p>
            )}
          </div>
        )}

        {activeTab === "link" && (
          <div className="space-y-2.5 p-3">
            <label
              htmlFor="modus-cover-url"
              className="block text-[12px] font-medium text-foreground"
            >
              Paste an image link
            </label>
            <div className="flex gap-1.5">
              <Input
                id="modus-cover-url"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  setUrlError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    applyUrl();
                  }
                }}
                placeholder="https://example.com/banner.jpg"
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={applyUrl}
                className="h-8 shrink-0 px-3 text-xs"
              >
                Submit
              </Button>
            </div>
            {urlError && <p className="text-[11px] text-destructive">{urlError}</p>}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export interface PagePropertiesPanelProps {
  properties: PageProperty[];
  onSetProperty: (key: string, value: string | null) => void;
  onClose: () => void;
}

interface PropertyDraft {
  value: string;
}

export function PagePropertiesPanel({
  properties,
  onSetProperty,
  onClose,
}: PagePropertiesPanelProps) {
  const [drafts, setDrafts] = React.useState<Record<string, PropertyDraft>>({});
  const [newKey, setNewKey] = React.useState("");
  const [newValue, setNewValue] = React.useState("");

  const commitDraft = (key: string) => {
    const draft = drafts[key];
    if (!draft) return;
    const original = properties.find((p) => p.key === key)?.value ?? "";
    if (draft.value.trim() !== original) {
      onSetProperty(key, draft.value.trim() ? draft.value.trim() : null);
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleAddProperty = () => {
    const key = newKey.trim();
    if (!key) return;
    onSetProperty(key, newValue.trim() || "");
    setNewKey("");
    setNewValue("");
  };

  return (
    <section
      aria-label="Page properties"
      className="mx-4 mb-4 rounded-xl border border-border/85 bg-card/80 p-3.5 shadow-xs sm:mx-11"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Properties
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-6 cursor-pointer rounded px-1.5 text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          Hide
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        {properties.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No properties yet. Add tags, a status, or any custom frontmatter key.
          </p>
        )}
        {properties.map((prop) => {
          const draft = drafts[prop.key];
          const shownValue = draft ? draft.value : prop.value;
          return (
            <div key={prop.key} className="flex items-center gap-2 text-xs">
              <span
                className="w-32 shrink-0 truncate font-medium text-muted-foreground"
                title={prop.key}
              >
                {prop.key}
              </span>
              {prop.readOnly ? (
                <span className="min-w-0 flex-1 truncate rounded-md bg-surface/70 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                  multi-line value
                </span>
              ) : (
                <Input
                  value={shownValue}
                  aria-label={`Value for ${prop.key}`}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [prop.key]: { value: e.target.value },
                    }))
                  }
                  onBlur={() => commitDraft(prop.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      commitDraft(prop.key);
                      e.currentTarget.blur();
                    }
                  }}
                  className="h-8 min-w-0 flex-1 border-transparent bg-surface/65 text-xs hover:border-border focus-visible:border-brand-purple"
                />
              )}
              {!prop.readOnly && (
                <button
                  type="button"
                  title={`Remove ${prop.key}`}
                  aria-label={`Remove property ${prop.key}`}
                  onClick={() => onSetProperty(prop.key, null)}
                  className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-brand-purple"
                >
                  <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2 border-t border-border/80 pt-2.5 text-xs">
        <Input
          value={newKey}
          onChange={(e) => setNewKey(e.target.value.replace(/[^A-Za-z0-9_-]/g, ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              handleAddProperty();
            }
          }}
          placeholder="Property name"
          aria-label="New property name"
          className="h-8 w-32 shrink-0 text-xs"
        />
        <Input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              handleAddProperty();
            }
          }}
          placeholder="Value"
          aria-label="New property value"
          className="h-8 min-w-0 flex-1 text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!newKey.trim()}
          onClick={handleAddProperty}
          className="h-8 shrink-0 gap-1 px-2.5 text-xs"
        >
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
          Add
        </Button>
      </div>
    </section>
  );
}
