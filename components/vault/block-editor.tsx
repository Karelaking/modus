"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckTickCircleIcon,
  CodeIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  EyeOnIcon,
  File02Icon,
  FilterVerticalIcon,
  LayerThreeIcon,
  LayoutGridStackLeftIcon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
  PhotoImagePlusIcon,
  PlusIcon,
  RefreshIcon,
  StarIcon,
  ThreeDotsMenuVerticalIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  PageCoverPickerPopover,
  PageIconPickerPopover,
  PageIconView,
  PagePropertiesPanel,
} from "@/components/vault/page-customization";
import { VaultMultiLinkDialog } from "@/components/vault/vault-multi-link-dialog";
import {
  type DocumentStats,
  extractDocumentStats,
  parseMarkdownToDocument,
} from "@/lib/markdown-blocks";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import { DB_VIEW_LABELS, type DbViewType } from "@/lib/modus-db";
import { getBacklinksForFile } from "@/lib/modus-graph";
import {
  combineMarkdownFrontmatter,
  getCoverDisplay,
  parsePageProperties,
  parsePageStyle,
  type PageFontPreference,
  type PageStylePatch,
  type PageWidthPreference,
  setMarkdownProperty,
  splitMarkdownFrontmatter,
  updatePageStyle,
} from "@/lib/modus-page-style";
import { isModusAssetUrl } from "@/lib/modus-media";
import {
  resolveVaultAssetUrl,
  saveVaultAsset,
  type VaultEditorSettings,
  type VaultFileRecord,
} from "@/lib/modus-vault";
import { cn } from "cn";

const BlockNoteSurface = dynamic(
  () => import("@/components/vault/blocknote-surface").then((mod) => mod.BlockNoteSurface),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-104 flex-col gap-3 px-8 py-6">
        <div className="h-8 w-2/3 animate-pulse rounded-md bg-surface" />
        <div className="h-4 w-5/6 animate-pulse rounded-md bg-surface/75" />
        <div className="h-4 w-4/6 animate-pulse rounded-md bg-surface/65" />
        <div className="mt-2 h-24 w-full animate-pulse rounded-xl bg-surface/50" />
      </div>
    ),
  },
);

export interface BlockEditorProps {
  file: VaultFileRecord;
  allFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  saveState: "saved" | "saving" | "dirty" | "error";
  onRetrySave?: () => void;
  onChangeMarkdown: (nextMarkdown: string) => void;
  onTogglePin: () => void;
  onOpenWikiLink: (noteName: string) => void;
  onOpenOrCreateCanvas: (sourceFile: VaultFileRecord) => void;
  onDownloadMarkdown: () => void;
  onCloseFile?: () => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
}

const OutlinePanelContent = React.memo(function OutlinePanelContent({
  stats,
  backlinks,
  onJumpToHeading,
  onOpenWikiLink,
}: {
  stats: DocumentStats;
  backlinks: VaultFileRecord[];
  onJumpToHeading: (index: number, text: string) => void;
  onOpenWikiLink: (target: string) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Document Outline
        </h2>
        {stats.headings.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Add headings (#, ##) to build an outline.
          </p>
        ) : (
          <ul className="mt-2.5 flex flex-col gap-1">
            {stats.headings.map((h, idx) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => onJumpToHeading(idx, h.text)}
                  className={`min-h-8 w-full cursor-pointer truncate rounded px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple pointer-coarse:min-h-10 ${
                    h.level === 2 ? "pl-4" : h.level === 3 ? "pl-6" : ""
                  }`}
                >
                  {h.text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Linked Pages &amp; Canvases
        </h2>
        {stats.wikiLinks.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Type <code className="font-mono text-foreground">[[</code> to autocomplete links.
          </p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {stats.wikiLinks.map((target) => (
              <button
                key={target}
                type="button"
                onClick={() => onOpenWikiLink(target)}
                className="min-h-7 cursor-pointer rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-brand-purple transition-colors hover:border-brand-purple/50 focus-visible:outline-2 focus-visible:outline-brand-purple pointer-coarse:min-h-9"
              >
                [[{target}]]
              </button>
            ))}
          </div>
        )}
      </div>

      {backlinks.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Backlinks ({backlinks.length})
          </h2>
          <div className="mt-2 flex flex-col gap-1">
            {backlinks.map((source) => (
              <button
                key={source.path}
                type="button"
                onClick={() => onOpenWikiLink(source.path)}
                className="flex min-h-8 w-full cursor-pointer items-center gap-1.5 rounded-md border border-border/70 bg-card/80 px-2 py-1 text-left text-xs text-foreground transition-colors hover:border-brand-purple/45 focus-visible:outline-2 focus-visible:outline-brand-purple pointer-coarse:min-h-10"
              >
                <PikaIcon
                  icon={isCanvasFilePath(source.path) ? LayerThreeIcon : File02Icon}
                  className="size-3 shrink-0 text-brand-purple"
                  aria-hidden="true"
                />
                <span className="truncate">{source.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-border/80 bg-card/75 p-3 text-xs leading-relaxed text-muted-foreground">
        <div className="flex items-center gap-1.5 font-medium text-foreground">
          <PikaIcon
            icon={ThreeDotsMenuVerticalIcon}
            className="size-3 text-brand-purple"
            aria-hidden="true"
          />
          <span>Block Controls</span>
        </div>
        <p className="mt-1">
          Drag <span className="font-mono text-foreground">⋮⋮</span> to reorder blocks, type{" "}
          <span className="font-mono text-foreground">/</span> to insert blocks, or select text to
          format.
        </p>
      </div>
    </div>
  );
});

function BlockEditorSession({
  file,
  allFiles,
  settings,
  saveState,
  onRetrySave,
  onChangeMarkdown,
  onTogglePin,
  onOpenWikiLink,
  onOpenOrCreateCanvas,
  onDownloadMarkdown,
  onCloseFile,
  onCreateStandaloneNote,
  onUpdateExternalFile,
}: BlockEditorProps) {
  const initialSplit = React.useMemo(() => splitMarkdownFrontmatter(file.content), [file.content]);
  const [frontmatter, setFrontmatter] = React.useState(initialSplit.frontmatter);
  const [bodyDraft, setBodyDraft] = React.useState(initialSplit.body);
  const [rawSource, setRawSource] = React.useState(file.content);
  const [externalRevision, setExternalRevision] = React.useState(0);
  const [viewMode, setViewMode] = React.useState<"blocks" | "split" | "source">("blocks");
  const [multiLinkOpen, setMultiLinkOpen] = React.useState(false);
  const [iconPickerOpen, setIconPickerOpen] = React.useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = React.useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = React.useState(false);
  const [propertiesOpen, setPropertiesOpen] = React.useState(false);
  const [repositionMode, setRepositionMode] = React.useState(false);
  const [dragPosition, setDragPosition] = React.useState<number | null>(null);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [coverUploadError, setCoverUploadError] = React.useState<string | null>(null);
  const [iconUploading, setIconUploading] = React.useState(false);
  const [iconUploadError, setIconUploadError] = React.useState<string | null>(null);

  const headingScrollRef = React.useRef<((headingIndex: number, text: string) => void) | null>(
    null,
  );
  const openSlashMenuRef = React.useRef<(() => void) | null>(null);
  const insertLinksTextRef = React.useRef<((targets: VaultFileRecord[]) => void) | null>(null);
  const insertInlineDbRef = React.useRef<((initialView?: DbViewType) => void) | null>(null);
  const frontmatterRef = React.useRef(frontmatter);
  const rawSourceRef = React.useRef(rawSource);
  const onChangeMarkdownRef = React.useRef(onChangeMarkdown);
  React.useEffect(() => {
    frontmatterRef.current = frontmatter;
    rawSourceRef.current = rawSource;
    onChangeMarkdownRef.current = onChangeMarkdown;
  }, [frontmatter, rawSource, onChangeMarkdown]);

  const deferredSource = React.useDeferredValue(rawSource);
  const stats = React.useMemo(() => {
    const parsed = parseMarkdownToDocument(deferredSource);
    return extractDocumentStats(parsed.blocks);
  }, [deferredSource]);

  const backlinks = React.useMemo(
    () => getBacklinksForFile(allFiles, file.path),
    [allFiles, file.path],
  );

  const handleJumpToHeading = React.useCallback((idx: number, text: string) => {
    headingScrollRef.current?.(idx, text);
  }, []);

  const handleRawMarkdownChange = React.useCallback((nextRaw: string) => {
    setRawSource(nextRaw);
    rawSourceRef.current = nextRaw;
    const nextSplit = splitMarkdownFrontmatter(nextRaw);
    setFrontmatter(nextSplit.frontmatter);
    setBodyDraft(nextSplit.body);
    setExternalRevision((n) => n + 1);
    onChangeMarkdownRef.current(nextRaw);
  }, []);

  const handleConfirmMultiLinks = React.useCallback(
    (selectedFiles: VaultFileRecord[]) => {
      if (selectedFiles.length === 0) return;
      if (viewMode === "source") {
        const additions = selectedFiles.map((f) => `- [[${f.title}]]`).join("\n");
        const nextRaw = `${rawSourceRef.current.trimEnd()}\n\n${additions}\n`;
        handleRawMarkdownChange(nextRaw);
        return;
      }
      insertLinksTextRef.current?.(selectedFiles);
    },
    [handleRawMarkdownChange, viewMode],
  );

  const handleBlockNoteBodyChange = React.useCallback((nextBody: string) => {
    setBodyDraft(nextBody);
    const full = combineMarkdownFrontmatter(frontmatterRef.current, nextBody);
    setRawSource(full);
    rawSourceRef.current = full;
    onChangeMarkdownRef.current(full);
  }, []);

  const pageStyle = React.useMemo(() => parsePageStyle(rawSource), [rawSource]);
  const pageProperties = React.useMemo(() => parsePageProperties(rawSource), [rawSource]);
  const coverDisplay = React.useMemo(() => getCoverDisplay(pageStyle.cover), [pageStyle.cover]);
  const effectiveWidth: PageWidthPreference =
    pageStyle.pageWidth ?? (settings.editorWidth === "wide" ? "wide" : "readable");
  const effectiveFont: PageFontPreference = pageStyle.pageFont ?? settings.fontStyle;
  const effectiveFontSize = pageStyle.smallText ? "sm" : settings.fontSize;
  const containerWidthClass = effectiveWidth === "wide" ? "max-w-5xl" : "max-w-3xl";

  const [resolvedCoverAsset, setResolvedCoverAsset] = React.useState<{
    source: string;
    url: string;
  } | null>(null);
  React.useEffect(() => {
    if (coverDisplay?.kind !== "image") return;
    let active = true;
    void Promise.resolve(
      isModusAssetUrl(coverDisplay.source)
        ? resolveVaultAssetUrl(coverDisplay.source)
        : coverDisplay.source,
    ).then((url) => {
      if (active) setResolvedCoverAsset({ source: coverDisplay.source, url });
    });
    return () => {
      active = false;
    };
  }, [coverDisplay]);
  const resolvedCoverUrl =
    coverDisplay?.kind === "image"
      ? isModusAssetUrl(coverDisplay.source)
        ? resolvedCoverAsset?.source === coverDisplay.source
          ? resolvedCoverAsset.url
          : null
        : coverDisplay.source
      : null;

  /** Updates frontmatter-driven page appearance without reloading the BlockNote document. */
  const applyFrontmatterOnly = React.useCallback((nextRaw: string) => {
    if (nextRaw === rawSourceRef.current) return;
    const nextSplit = splitMarkdownFrontmatter(nextRaw);
    setFrontmatter(nextSplit.frontmatter);
    frontmatterRef.current = nextSplit.frontmatter;
    setRawSource(nextRaw);
    rawSourceRef.current = nextRaw;
    onChangeMarkdownRef.current(nextRaw);
  }, []);

  const applyPageStylePatch = React.useCallback(
    (patch: PageStylePatch) => {
      applyFrontmatterOnly(updatePageStyle(rawSourceRef.current, patch));
    },
    [applyFrontmatterOnly],
  );

  const handleSetPageProperty = React.useCallback(
    (key: string, value: string | null) => {
      applyFrontmatterOnly(setMarkdownProperty(rawSourceRef.current, key, value));
    },
    [applyFrontmatterOnly],
  );

  const handleUploadCover = React.useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setCoverUploadError("Choose an image file (PNG, JPG, WebP, GIF, or AVIF).");
        return;
      }
      setCoverUploading(true);
      setCoverUploadError(null);
      try {
        const assetUrl = await saveVaultAsset(file);
        applyPageStylePatch({ cover: assetUrl, coverPosition: 50 });
        setRepositionMode(false);
        setCoverPickerOpen(false);
      } catch (err) {
        setCoverUploadError(err instanceof Error ? err.message : "Could not save the cover image.");
      } finally {
        setCoverUploading(false);
      }
    },
    [applyPageStylePatch],
  );

  const handleUploadIcon = React.useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setIconUploadError("Choose an image file (PNG, JPG, WebP, GIF, SVG, or AVIF).");
        return;
      }
      setIconUploading(true);
      setIconUploadError(null);
      try {
        const assetUrl = await saveVaultAsset(file);
        applyPageStylePatch({ icon: assetUrl });
        setIconPickerOpen(false);
      } catch (err) {
        setIconUploadError(err instanceof Error ? err.message : "Could not save the icon image.");
      } finally {
        setIconUploading(false);
      }
    },
    [applyPageStylePatch],
  );

  const dragStateRef = React.useRef<{
    startY: number;
    startPosition: number;
    height: number;
  } | null>(null);
  const dragPositionRef = React.useRef<number | null>(null);
  const effectiveCoverPosition = dragPosition ?? pageStyle.coverPosition;

  const handleCoverPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!repositionMode || coverDisplay?.kind !== "image") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      startY: event.clientY,
      startPosition: pageStyle.coverPosition,
      height: event.currentTarget.clientHeight || 220,
    };
  };

  const handleCoverPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const delta = ((event.clientY - drag.startY) / drag.height) * 100;
    const next = Math.min(100, Math.max(0, Math.round(drag.startPosition - delta)));
    dragPositionRef.current = next;
    setDragPosition(next);
  };

  const handleCoverPointerUp = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    if (dragPositionRef.current !== null) {
      applyPageStylePatch({ coverPosition: dragPositionRef.current });
    }
    dragPositionRef.current = null;
    setDragPosition(null);
  };

  const iconPickerTrigger = (
    <button
      type="button"
      aria-label={pageStyle.icon ? "Change page icon" : "Add page icon"}
      title={pageStyle.icon ? "Change icon" : "Add icon"}
      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-4 items-center justify-center leading-none"
      >
        {pageStyle.icon ? (
          <PageIconView
            icon={pageStyle.icon}
            className="text-sm"
            imageClassName="size-4 object-contain"
          />
        ) : (
          <span className="text-sm leading-none">😀</span>
        )}
      </span>
      <span>{pageStyle.icon ? "Change icon" : "Add icon"}</span>
    </button>
  );

  const coverPickerTrigger = (
    <button
      type="button"
      aria-label={pageStyle.cover ? "Change page cover" : "Add page cover"}
      title={pageStyle.cover ? "Change cover" : "Add cover"}
      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <PikaIcon icon={PhotoImagePlusIcon} className="size-3.5" aria-hidden="true" />
      <span>{pageStyle.cover ? "Change cover" : "Add cover"}</span>
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Document toolbar (bottom on mobile so cover/icon controls stay unobstructed) */}
      <div className="order-2 z-30 border-t border-border/80 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/85 md:order-0 md:border-t-0 md:border-b md:sticky md:top-0">
        <div className="flex min-h-12 items-center gap-2 px-2 pb-[env(safe-area-inset-bottom)] sm:px-3 md:justify-between md:gap-3 md:px-4 md:pb-0">
          <div className="hidden min-w-0 items-center gap-2 text-[13px] md:flex">
            {onCloseFile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                title="Close file (Back to Home)"
                onClick={onCloseFile}
                className="inline-flex size-9 shrink-0 rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                <PikaIcon icon={ArrowLeftIcon} className="size-5" aria-hidden="true" />
              </Button>
            )}

            <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-foreground/80">
                {pageStyle.icon ? (
                  <PageIconView
                    icon={pageStyle.icon}
                    className="text-[17px]"
                    imageClassName="size-5 object-contain"
                  />
                ) : (
                  <PikaIcon icon={File02Icon} className="size-5" aria-hidden="true" />
                )}
              </span>
              {file.folder && (
                <span className="hidden max-w-48 truncate text-muted-foreground sm:inline">
                  {file.folder}
                </span>
              )}
              {file.folder && (
                <span aria-hidden="true" className="hidden text-muted-foreground/60 sm:inline">
                  /
                </span>
              )}
              <h1
                id="workspace-content"
                tabIndex={-1}
                className="min-w-0 truncate font-medium text-foreground outline-none"
              >
                {file.title}
              </h1>
            </div>

            <span aria-hidden="true" className="hidden text-muted-foreground/40 sm:inline">
              •
            </span>
            <span
              className="hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex"
              aria-live="polite"
            >
              {saveState === "saved" && (
                <>
                  <PikaIcon
                    icon={CheckTickCircleIcon}
                    className="size-3.5 text-success"
                    aria-hidden="true"
                  />
                  <span>Saved</span>
                </>
              )}
              {saveState === "saving" && (
                <>
                  <PikaIcon
                    icon={RefreshIcon}
                    className="size-3.5 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Saving</span>
                </>
              )}
              {saveState === "dirty" && <span className="text-foreground/70">Unsaved</span>}
              {saveState === "error" && (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <PikaIcon icon={AlertCircleIcon} className="size-3.5" aria-hidden="true" />
                  <span>Save failed</span>
                  {onRetrySave && (
                    <button
                      type="button"
                      onClick={onRetrySave}
                      className="ml-0.5 cursor-pointer rounded px-1 font-medium underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                    >
                      Retry
                    </button>
                  )}
                </span>
              )}
            </span>

            {settings.showWordCount && (
              <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:inline-flex">
                <span aria-hidden="true" className="text-muted-foreground/40">
                  •
                </span>
                <span className="tabular-nums">{stats.wordCount} words</span>
              </span>
            )}
          </div>

          <div
            className="flex min-w-0 flex-1 items-center justify-start gap-1 overflow-x-auto overscroll-x-contain scrollbar-none md:justify-end [&::-webkit-scrollbar]:hidden"
            aria-label="Page tools"
          >
            <fieldset className="inline-flex shrink-0 items-center rounded-md p-0.5">
              <legend className="sr-only">Editor view mode</legend>
              {(
                [
                  { id: "blocks", label: "Blocks", icon: EyeOnIcon },
                  { id: "split", label: "Split", icon: File02Icon },
                  { id: "source", label: "Source", icon: CodeIcon },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={tab.label}
                    title={tab.label}
                    onClick={() => setViewMode(tab.id)}
                    className={cn(
                      "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple pointer-coarse:min-h-10",
                      active
                        ? "bg-surface text-foreground"
                        : "text-muted-foreground hover:bg-surface/70 hover:text-foreground",
                    )}
                  >
                    <PikaIcon icon={tab.icon} className="size-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </fieldset>

            <div aria-hidden="true" className="mx-1 hidden h-5 w-px shrink-0 bg-border sm:block" />

            {viewMode !== "source" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Insert block"
                title="Insert block (/)"
                onClick={() => openSlashMenuRef.current?.()}
                className="h-9 shrink-0 gap-1.5 px-2.5 text-[13px] text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10"
              >
                <PikaIcon
                  icon={PlusIcon}
                  data-icon="inline-start"
                  className="size-4"
                  aria-hidden="true"
                />
                <span className="hidden md:inline">Insert</span>
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setMultiLinkOpen(true)}
              title="Link notes or canvases"
              aria-label="Link notes or canvases"
              className="h-9 shrink-0 gap-1.5 px-2.5 text-[13px] text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10"
            >
              <PikaIcon
                icon={LinkChainHorizontalIcon}
                data-icon="inline-start"
                className="size-4"
                aria-hidden="true"
              />
              <span className="hidden md:inline">Link</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenOrCreateCanvas(file)}
              title="Open or create a canvas"
              aria-label="Open or create a canvas"
              className="h-9 shrink-0 gap-1.5 px-2.5 text-[13px] text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10"
            >
              <PikaIcon
                icon={LayerThreeIcon}
                data-icon="inline-start"
                className="size-4"
                aria-hidden="true"
              />
              <span className="hidden md:inline">Canvas</span>
            </Button>

            {viewMode !== "source" && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      title="Insert an inline database"
                      aria-label="Insert an inline database"
                      className="h-9 shrink-0 gap-1.5 px-2.5 text-[13px] text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10"
                    />
                  }
                >
                  <PikaIcon
                    icon={DatabaseIcon}
                    data-icon="inline-start"
                    className="size-4"
                    aria-hidden="true"
                  />
                  <span className="hidden md:inline">Database</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((viewType) => (
                    <DropdownMenuItem
                      key={viewType}
                      onClick={() => insertInlineDbRef.current?.(viewType)}
                    >
                      Insert {DB_VIEW_LABELS[viewType]} view
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <DropdownMenu open={styleMenuOpen} onOpenChange={setStyleMenuOpen}>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    title="Page style, cover, icon, and properties"
                    aria-label="Page style"
                    className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10"
                  />
                }
              >
                <PikaIcon
                  icon={PaintBrushIcon}
                  data-icon="inline-start"
                  className="size-3.5"
                  aria-hidden="true"
                />
                <span className="hidden md:inline">Style</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Page appearance</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => {
                    setStyleMenuOpen(false);
                    setCoverPickerOpen(true);
                  }}
                >
                  <PikaIcon icon={PhotoImagePlusIcon} className="size-3.5" aria-hidden="true" />
                  {pageStyle.cover ? "Change cover" : "Add cover"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setStyleMenuOpen(false);
                    setIconPickerOpen(true);
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-4 items-center justify-center leading-none"
                  >
                    {pageStyle.icon ? (
                      <PageIconView
                        icon={pageStyle.icon}
                        className="text-sm"
                        imageClassName="size-4 object-contain"
                      />
                    ) : (
                      <span className="text-sm leading-none">😀</span>
                    )}
                  </span>
                  {pageStyle.icon ? "Change icon" : "Add icon"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem
                  checked={propertiesOpen}
                  onCheckedChange={(checked) => {
                    setStyleMenuOpen(false);
                    setPropertiesOpen(Boolean(checked));
                  }}
                >
                  Page properties
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={effectiveWidth === "wide"}
                  onCheckedChange={(checked) =>
                    applyPageStylePatch({ pageWidth: checked ? "wide" : "readable" })
                  }
                >
                  Full width
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={pageStyle.smallText}
                  onCheckedChange={(checked) =>
                    applyPageStylePatch({ smallText: Boolean(checked) })
                  }
                >
                  Small text
                </DropdownMenuCheckboxItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Page font</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={effectiveFont}
                      onValueChange={(value) =>
                        applyPageStylePatch({ pageFont: value as PageFontPreference })
                      }
                    >
                      <DropdownMenuRadioItem value="sans">Default</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="serif">Serif</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="mono">Monospace</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                {(pageStyle.cover || pageStyle.icon) && <DropdownMenuSeparator />}
                {pageStyle.cover && (
                  <DropdownMenuItem onClick={() => applyPageStylePatch({ cover: null })}>
                    <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                    Remove cover
                  </DropdownMenuItem>
                )}
                {pageStyle.icon && (
                  <DropdownMenuItem onClick={() => applyPageStylePatch({ icon: null })}>
                    <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                    Remove icon
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <div aria-hidden="true" className="mx-1 hidden h-4 w-px bg-border sm:block" />

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-pressed={file.pinned}
              aria-label={file.pinned ? "Remove from favorites" : "Add to favorites"}
              title={file.pinned ? "Remove from favorites" : "Add to favorites"}
              onClick={onTogglePin}
              className={cn(
                "size-8 rounded-md pointer-coarse:min-h-10 pointer-coarse:min-w-10",
                file.pinned
                  ? "text-amber-500 hover:bg-amber-500/10 hover:text-amber-500"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              <PikaIcon icon={StarIcon} className="size-4" aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onDownloadMarkdown}
              aria-label="Export as Markdown"
              title="Export as Markdown"
              className="size-8 rounded-md text-muted-foreground hover:bg-surface hover:text-foreground pointer-coarse:min-h-10 pointer-coarse:min-w-10"
            >
              <PikaIcon icon={DownloadBarDownIcon} className="size-4" aria-hidden="true" />
            </Button>

            {settings.showOutline && viewMode !== "source" && (
              <Sheet>
                <SheetTrigger
                  aria-label="Outline and linked notes"
                  title="Outline and linked notes"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple xl:hidden pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                >
                  <PikaIcon icon={LayoutGridStackLeftIcon} className="size-4" aria-hidden="true" />
                </SheetTrigger>
                <SheetContent side="right" className="w-72 overflow-y-auto p-5">
                  <SheetHeader className="p-0 pb-4">
                    <SheetTitle className="text-sm font-semibold">Page Outline</SheetTitle>
                  </SheetHeader>
                  <OutlinePanelContent
                    stats={stats}
                    backlinks={backlinks}
                    onJumpToHeading={handleJumpToHeading}
                    onOpenWikiLink={onOpenWikiLink}
                  />
                </SheetContent>
              </Sheet>
            )}
          </div>
        </div>
      </div>

      {/* Main Editor Canvas + Sticky Right Outline Sidebar (only editor column scrolls) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto py-6 sm:py-8">
          <div className={cn("mx-auto w-full", containerWidthClass)}>
            {viewMode !== "source" && (
              <div
                className={cn(
                  "group/page-header relative",
                  (pageStyle.icon || coverDisplay) && "modus-page-decorated",
                )}
              >
                {coverDisplay && (
                  <div
                    className={cn(
                      "relative -mt-6 h-44 overflow-hidden border-b border-border/70 bg-surface sm:-mt-8 sm:h-56 md:h-64",
                      repositionMode &&
                        coverDisplay.kind === "image" &&
                        "cursor-ns-resize touch-none",
                    )}
                    style={
                      coverDisplay.kind === "image" ? undefined : { background: coverDisplay.css }
                    }
                    onPointerDown={handleCoverPointerDown}
                    onPointerMove={handleCoverPointerMove}
                    onPointerUp={handleCoverPointerUp}
                    onPointerCancel={handleCoverPointerUp}
                  >
                    {coverDisplay.kind === "image" && resolvedCoverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolvedCoverUrl}
                        alt=""
                        draggable={false}
                        className="pointer-events-none size-full object-cover"
                        style={{ objectPosition: `center ${effectiveCoverPosition}%` }}
                      />
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-black/35 to-transparent" />
                    <div className="absolute right-3 bottom-3 flex items-center gap-1.5 sm:right-6">
                      {repositionMode && coverDisplay.kind === "image" && (
                        <div className="flex items-center gap-2 rounded-lg border border-white/25 bg-black/55 px-2.5 py-1.5 text-[11px] text-white backdrop-blur-sm">
                          <label htmlFor="modus-inline-cover-position" className="sr-only">
                            Cover vertical position
                          </label>
                          <input
                            id="modus-inline-cover-position"
                            type="range"
                            min={0}
                            max={100}
                            value={effectiveCoverPosition}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              dragPositionRef.current = next;
                              setDragPosition(next);
                              applyPageStylePatch({ coverPosition: next });
                            }}
                            className="h-1.5 w-24 cursor-pointer accent-white"
                          />
                          <span className="font-mono">{effectiveCoverPosition}%</span>
                          <button
                            type="button"
                            onClick={() => setRepositionMode(false)}
                            className="min-h-6 cursor-pointer rounded px-1 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-white"
                          >
                            Done
                          </button>
                        </div>
                      )}
                      <div className="flex items-center gap-0.5 rounded-lg border border-white/25 bg-black/50 p-0.5 text-[11px] font-medium text-white shadow-sm backdrop-blur-sm transition-opacity focus-within:opacity-100 group-hover/page-header:opacity-100 [@media(hover:hover)]:opacity-0">
                        {coverDisplay.kind === "image" && (
                          <button
                            type="button"
                            onClick={() => setRepositionMode((v) => !v)}
                            title={repositionMode ? "Finish repositioning" : "Reposition cover"}
                            className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <PikaIcon
                              icon={FilterVerticalIcon}
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>{repositionMode ? "Done" : "Reposition"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCoverPickerOpen(true)}
                          className="inline-flex min-h-7 cursor-pointer items-center rounded-md px-2 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            applyPageStylePatch({ cover: null });
                            setRepositionMode(false);
                          }}
                          className="inline-flex min-h-7 cursor-pointer items-center rounded-md px-2 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-end justify-between gap-2 px-3 sm:px-4">
                  <div className={cn("min-w-0", coverDisplay ? "-mt-10" : "pt-1")}>
                    {pageStyle.icon ? (
                      <button
                        type="button"
                        onClick={() => setIconPickerOpen(true)}
                        aria-label="Change page icon"
                        title="Change icon"
                        className="relative inline-flex size-19 cursor-pointer items-center justify-center overflow-visible rounded-2xl border border-transparent bg-transparent text-[4.25rem] leading-none transition-[background-color,border-color,box-shadow] hover:bg-background/75 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-brand-purple"
                      >
                        <span className="relative z-1 flex size-full items-center justify-center">
                          <PageIconView
                            icon={pageStyle.icon}
                            className="text-[4.25rem] leading-none"
                            imageClassName="size-[4.5rem] rounded-2xl border border-border/70 bg-background/70 object-cover shadow-sm"
                          />
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIconPickerOpen(true)}
                        aria-label="Add page icon"
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground opacity-75 transition hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple group-hover/page-header:opacity-100"
                      >
                        <span aria-hidden="true" className="text-sm leading-none">
                          😀
                        </span>
                        <span>Add icon</span>
                      </button>
                    )}
                  </div>
                  <div className="mb-1 flex shrink-0 items-center gap-1 opacity-75 transition-opacity focus-within:opacity-100 group-hover/page-header:opacity-100">
                    <PageIconPickerPopover
                      icon={pageStyle.icon}
                      onSelect={(icon) => applyPageStylePatch({ icon })}
                      onRemove={() => applyPageStylePatch({ icon: null })}
                      onUpload={handleUploadIcon}
                      uploading={iconUploading}
                      uploadError={iconUploadError}
                      open={iconPickerOpen}
                      onOpenChange={(next) => {
                        setIconPickerOpen(next);
                        if (next) setIconUploadError(null);
                      }}
                      trigger={iconPickerTrigger}
                      align="end"
                    />
                    <PageCoverPickerPopover
                      cover={pageStyle.cover}
                      coverDisplay={coverDisplay}
                      coverPosition={pageStyle.coverPosition}
                      onSelect={(cover) => {
                        applyPageStylePatch({ cover });
                        setRepositionMode(false);
                      }}
                      onRemove={() => {
                        applyPageStylePatch({ cover: null });
                        setRepositionMode(false);
                      }}
                      onChangePosition={(position) =>
                        applyPageStylePatch({ coverPosition: position })
                      }
                      onUpload={handleUploadCover}
                      uploading={coverUploading}
                      uploadError={coverUploadError}
                      open={coverPickerOpen}
                      onOpenChange={setCoverPickerOpen}
                      trigger={coverPickerTrigger}
                      align="end"
                    />
                  </div>
                </div>

                {propertiesOpen && (
                  <PagePropertiesPanel
                    properties={pageProperties}
                    onSetProperty={handleSetPageProperty}
                    onClose={() => setPropertiesOpen(false)}
                  />
                )}
              </div>
            )}

            {frontmatter &&
              !propertiesOpen &&
              viewMode !== "source" &&
              pageProperties.length > 0 && (
                <div className="mx-3 mb-4 flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface/50 px-3 py-2 font-mono text-xs text-muted-foreground sm:mx-4">
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-foreground/80">Properties</span>
                    <span className="text-muted-foreground/70"> · </span>
                    {pageProperties.map((p) => `${p.key}: ${p.value || "…"}`).join(" · ")}
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode("source")}
                    className="min-h-6 shrink-0 cursor-pointer rounded px-1 font-sans text-xs font-medium text-foreground/80 underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    Edit source
                  </button>
                </div>
              )}

            <div
              className={
                viewMode === "split" ? "grid gap-6 lg:grid-cols-2 lg:items-start" : "block"
              }
            >
              {/* BlockNote Notion-Style Visual Editor */}
              {viewMode !== "source" && (
                <BlockNoteSurface
                  markdownBody={bodyDraft}
                  externalRevision={externalRevision}
                  fontStyle={effectiveFont}
                  fontSize={effectiveFontSize}
                  vaultFiles={allFiles}
                  currentFilePath={file.path}
                  settings={settings}
                  onOpenWikiLink={onOpenWikiLink}
                  onCreateStandaloneNote={onCreateStandaloneNote}
                  onUpdateExternalFile={onUpdateExternalFile}
                  onChangeBody={handleBlockNoteBodyChange}
                  scrollHandlerRef={headingScrollRef}
                  openSlashMenuRef={openSlashMenuRef}
                  insertLinksTextRef={insertLinksTextRef}
                  insertInlineDbRef={insertInlineDbRef}
                />
              )}

              {/* Live Markdown Source Editor (Split or Raw `.md` mode) */}
              {viewMode !== "blocks" && (
                <div className="flex flex-col gap-2 border-t border-border/70 bg-surface/35 px-3 py-3 sm:px-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Markdown source</span>
                    <span>Synced with blocks</span>
                  </div>
                  <textarea
                    value={rawSource}
                    aria-label="Raw Markdown source editor"
                    onChange={(e) => handleRawMarkdownChange(e.target.value)}
                    rows={22}
                    spellCheck={false}
                    className="min-h-104 w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-[13px] leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand-purple"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Optional Sticky Outline & Backlinks Side Panel */}
        {settings.showOutline && viewMode !== "source" && (
          <aside
            aria-label="Document outline and linked notes"
            className="hidden h-full w-60 shrink-0 overflow-y-auto border-l border-border bg-surface/35 p-4 xl:block"
          >
            <OutlinePanelContent
              stats={stats}
              backlinks={backlinks}
              onJumpToHeading={handleJumpToHeading}
              onOpenWikiLink={onOpenWikiLink}
            />
          </aside>
        )}
      </div>

      <VaultMultiLinkDialog
        open={multiLinkOpen}
        onOpenChange={setMultiLinkOpen}
        files={allFiles}
        currentFilePath={file.path}
        actionLabel="Insert Links"
        onConfirmLinks={handleConfirmMultiLinks}
      />
    </div>
  );
}

/**
 * Keyed by `file.path` so switching Markdown notes creates a clean BlockNote document session
 * without manual state resets inside effects.
 */
export function BlockEditor(props: BlockEditorProps) {
  return <BlockEditorSession key={props.file.path} {...props} />;
}
