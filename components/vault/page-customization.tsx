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
  RANDOM_EMOJI_POOL,
  searchEmojiEntries,
  type EmojiEntry,
} from "@/lib/modus-emoji";
import { isModusAssetUrl } from "@/lib/modus-media";
import {
  COVER_GRADIENT_PRESETS,
  COVER_SOLID_PRESETS,
  getPageIconDisplay,
  sanitizePageIcon,
  type CoverDisplay,
  type PageProperty,
} from "@/lib/modus-page-style";
import { resolveVaultAssetUrl } from "@/lib/modus-vault";

const POPOVER_CLASS =
  "max-h-[min(86vh,40rem)] w-[min(23rem,calc(100vw-2rem))] gap-3 overflow-y-auto rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg";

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
  const [query, setQuery] = React.useState("");
  const [customIcon, setCustomIcon] = React.useState("");
  const [customIconError, setCustomIconError] = React.useState<string | null>(null);
  const [categoryId, setCategoryId] = React.useState<string>(EMOJI_CATEGORIES[0].id);
  const iconFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const results: readonly EmojiEntry[] = React.useMemo(() => {
    const found = searchEmojiEntries(query);
    if (query.trim()) return found.slice(0, 96);
    const category = EMOJI_CATEGORIES.find((c) => c.id === categoryId) ?? EMOJI_CATEGORIES[0];
    return category.entries;
  }, [query, categoryId]);

  const handlePickRandom = () => {
    const pool = RANDOM_EMOJI_POOL;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) {
      onSelect(next);
      onOpenChange(false);
    }
  };

  const applyCustomIcon = (value: string) => {
    const cleaned = sanitizePageIcon(value.trim());
    if (!cleaned) {
      setCustomIconError("Enter an emoji, symbol, short text, or a valid image URL.");
      return;
    }
    setCustomIconError(null);
    onSelect(cleaned);
    setCustomIcon("");
    onOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align={align} sideOffset={8} className={POPOVER_CLASS}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Page icon</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePickRandom}
              title="Pick a random emoji"
              aria-label="Pick a random emoji"
              className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={RefreshIcon} className="size-3.5" aria-hidden="true" />
              <span>Random</span>
            </button>
            {icon && (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onOpenChange(false);
                }}
                title="Remove icon"
                aria-label="Remove page icon"
                className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Free-form icons: any emoji, symbol, short text, or custom image URL. */}
        <div className="space-y-1.5 rounded-lg border border-border/80 bg-surface/45 p-2">
          <p className="text-[11px] font-medium text-muted-foreground">Your own icon</p>
          <div className="flex items-center gap-1.5">
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md text-xl leading-none">
              {customIcon.trim() ? (
                <PageIconView
                  icon={customIcon}
                  className="text-xl"
                  imageClassName="size-7 object-contain"
                />
              ) : (
                <span className="text-muted-foreground/60" aria-hidden="true">
                  ✦
                </span>
              )}
            </span>
            <Input
              value={customIcon}
              onChange={(e) => {
                setCustomIcon(e.target.value);
                setCustomIconError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCustomIcon(customIcon);
                }
              }}
              placeholder="Paste any emoji, symbol, or image URL"
              aria-label="Custom page icon"
              className="h-8 min-w-0 flex-1 text-xs"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!customIcon.trim()}
              onClick={() => applyCustomIcon(customIcon)}
              className="h-8 shrink-0 px-2.5 text-xs"
            >
              Use
            </Button>
          </div>
          {customIconError && <p className="text-[11px] text-destructive">{customIconError}</p>}
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] leading-tight text-muted-foreground">
              Paste from your emoji keyboard, or use a custom image.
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
            <button
              type="button"
              disabled={uploading}
              onClick={() => iconFileInputRef.current?.click()}
              className="inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-brand-purple transition-colors hover:bg-brand-purple-soft focus-visible:outline-2 focus-visible:outline-brand-purple disabled:cursor-default disabled:opacity-60"
            >
              <PikaIcon icon={UploadBarUpIcon} className="size-3" aria-hidden="true" />
              {uploading ? "Uploading…" : "Upload image"}
            </button>
          </div>
          {uploadError && (
            <p role="alert" className="text-[11px] text-destructive">
              {uploadError}
            </p>
          )}
        </div>

        <div className="relative">
          <PikaIcon
            icon={SearchIcon}
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emojis and symbols"
            aria-label="Search icons"
            className="h-8 pl-8 text-xs"
          />
        </div>

        {!query.trim() && (
          <div
            role="tablist"
            aria-label="Emoji categories"
            className="flex flex-wrap gap-1 border-b border-border pb-2"
          >
            {EMOJI_CATEGORIES.map((category) => {
              const active = category.id === categoryId;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={category.label}
                  onClick={() => setCategoryId(category.id)}
                  className={`inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md px-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                    active ? "bg-brand-purple-soft ring-1 ring-brand-purple/35" : "hover:bg-surface"
                  }`}
                >
                  <span aria-hidden="true">{category.icon}</span>
                  <span className="sr-only">{category.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="max-h-52 overflow-y-auto pr-0.5">
          <p className="mb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {query.trim()
              ? "Search results"
              : EMOJI_CATEGORIES.find((c) => c.id === categoryId)?.label}
          </p>
          {results.length === 0 ? (
            <div className="py-4 text-center">
              <p className="text-xs text-muted-foreground">No preset matches “{query.trim()}”.</p>
            </div>
          ) : (
            <div className="grid grid-cols-8 gap-1">
              {results.map((entry) => (
                <button
                  key={`${entry.char}-${entry.name}`}
                  type="button"
                  title={entry.name}
                  aria-label={entry.name}
                  onClick={() => {
                    onSelect(entry.char);
                    onOpenChange(false);
                  }}
                  className={`flex size-8 cursor-pointer items-center justify-center rounded-md text-lg leading-none transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple ${
                    icon === entry.char ? "bg-brand-purple-soft ring-1 ring-brand-purple/45" : ""
                  }`}
                >
                  <span aria-hidden="true">{entry.char}</span>
                </button>
              ))}
            </div>
          )}
          {query.trim() && (
            <button
              type="button"
              onClick={() => applyCustomIcon(query)}
              className="mt-2 w-full cursor-pointer rounded-md border border-border/70 py-1.5 text-[11px] font-medium text-brand-purple transition-colors hover:bg-brand-purple-soft focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Use “{query.trim()}” as the icon
            </button>
          )}
        </div>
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
  const [urlInput, setUrlInput] = React.useState("");
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const applyUrl = () => {
    const candidate = urlInput.trim();
    if (!/^https?:\/\/[^\s]+$/i.test(candidate)) {
      setUrlError("Enter a valid http:// or https:// image URL.");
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
      <PopoverContent align={align} sideOffset={8} className={POPOVER_CLASS}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Page cover</h2>
          {cover && (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
              className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
              Remove
            </button>
          )}
        </div>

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
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="h-9 w-full justify-center gap-2 border-border bg-surface/70 text-xs font-medium hover:border-brand-purple/45 hover:bg-brand-purple-soft hover:text-brand-purple"
        >
          <PikaIcon icon={UploadBarUpIcon} className="size-4" aria-hidden="true" />
          {uploading ? "Uploading…" : "Upload image from device"}
        </Button>
        {uploadError && (
          <p role="alert" className="text-xs text-destructive">
            {uploadError}
          </p>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="modus-cover-url"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Image URL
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
              Add
            </Button>
          </div>
          {urlError && <p className="text-[11px] text-destructive">{urlError}</p>}
        </div>

        <div className="space-y-1.5">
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
                    active ? "border-brand-purple ring-2 ring-brand-purple/45" : "border-border/70"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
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
                    active ? "border-brand-purple ring-2 ring-brand-purple/45" : "border-border/70"
                  }`}
                />
              );
            })}
          </div>
        </div>

        {coverDisplay?.kind === "image" && (
          <div className="space-y-1.5 border-t border-border pt-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="modus-cover-position" className="font-medium text-muted-foreground">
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
              className="h-2 w-full cursor-pointer accent-[var(--brand-purple)]"
            />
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
