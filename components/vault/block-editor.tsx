"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckTickCircleIcon,
  ChevronDownIcon,
  ClipboardCheckIcon,
  ClockIcon,
  CodeIcon,
  CopyIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  EyeOnIcon,
  File02Icon,
  FolderIcon,
  LayerThreeIcon,
  LayoutGridStackLeftIcon,
  LinkChainHorizontalIcon,
  LockCloseIcon,
  LockOpenIcon,
  PaintBrushIcon,
  PhotoImagePlusIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  StarIcon,
  ThreeDotsMenuHorizontalIcon,
  ThreeDotsMenuVerticalIcon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  PageCoverPickerPopover,
  PageIconPickerPopover,
  PageIconView,
  PagePropertiesPanel,
} from "@/components/vault/page-customization";
import { BlockTrackerRail } from "@/components/vault/block-tracker-rail";
import { VaultMultiLinkDialog } from "@/components/vault/vault-multi-link-dialog";
import {
  type DocumentStats,
  extractDocumentStats,
  parseMarkdownToDocument,
} from "@/lib/markdown-blocks";
import { isCanvasFilePath, stripVaultExtension } from "@/lib/modus-canvas";
import { DB_VIEW_LABELS, type DbViewType } from "@/lib/modus-db";
import { getBacklinksForFile } from "@/lib/modus-graph";
import { getVisiblePageTitle, isPageIdFileName } from "@/lib/modus-routes";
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
  folders?: string[];
  settings: VaultEditorSettings;
  saveState: "saved" | "saving" | "dirty" | "error";
  onRetrySave?: () => void;
  onChangeMarkdown: (nextMarkdown: string, sourcePath?: string) => void;
  onTitleChange?: (nextTitle: string, sourcePath?: string) => void;
  onIconChange?: (nextIcon: string | null, sourcePath?: string) => void;
  onTogglePin: () => void;
  onOpenWikiLink: (noteName: string) => void;
  onOpenOrCreateCanvas: (sourceFile: VaultFileRecord) => void;
  onDownloadMarkdown: () => void;
  vaultName?: string;
  onCloseFile?: () => void;
  onImportMarkdown?: () => void;
  onDuplicatePage?: (file: VaultFileRecord) => void;
  onRenameMovePage?: (file: VaultFileRecord) => void;
  onMoveToFolder?: (file: VaultFileRecord, targetFolder: string) => Promise<void> | void;
  onDeletePage?: (file: VaultFileRecord) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
}

function formatLastEditedTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "Recently";
  const now = new Date();
  const timeStr = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) return `Today at ${timeStr}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Yesterday at ${timeStr}`;
  return `${date.toLocaleDateString([], { month: "short", day: "numeric", year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined })} at ${timeStr}`;
}

function formatRelativeEdited(isoString: string): string {
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return "Saved";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Edited just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Edited ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Edited ${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `Edited ${diffDays}d ago`;
  return `Edited ${new Date(ts).toLocaleDateString()}`;
}

function splitLeadingHeading(markdownBody: string): { title: string; body: string } {
  const match = markdownBody.match(/^[ \t]*#[ \t]+([^\r\n]*)(?:\r?\n\r?\n|\r?\n|$)/);
  if (!match) {
    return { title: "", body: markdownBody };
  }
  return {
    title: match[1] ?? "",
    body: markdownBody.slice(match[0].length),
  };
}

function combineLeadingHeading(title: string, body: string): string {
  const cleanTitle = title.replace(/\r?\n/g, " ");
  if (!cleanTitle.trim()) {
    return body;
  }
  if (!body.trim()) {
    return `# ${cleanTitle}\n`;
  }
  return `# ${cleanTitle}\n\n${body}`;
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
                <span className="truncate">{getVisiblePageTitle(source.title)}</span>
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
  folders = [],
  settings,
  saveState,
  onRetrySave,
  onChangeMarkdown,
  onTitleChange,
  onIconChange,
  onTogglePin,
  onOpenWikiLink,
  onOpenOrCreateCanvas,
  onDownloadMarkdown,
  vaultName,
  onCloseFile,
  onImportMarkdown,
  onDuplicatePage,
  onRenameMovePage,
  onMoveToFolder,
  onDeletePage,
  onCreateStandaloneNote,
  onUpdateExternalFile,
}: BlockEditorProps) {
  const initialSplit = React.useMemo(() => splitMarkdownFrontmatter(file.content), [file.content]);
  const initialHeadingSplit = React.useMemo(
    () => splitLeadingHeading(initialSplit.body),
    [initialSplit.body],
  );
  const [frontmatter, setFrontmatter] = React.useState(initialSplit.frontmatter);
  const [titleDraft, setTitleDraft] = React.useState(initialHeadingSplit.title);
  const [bodyDraft, setBodyDraft] = React.useState(initialHeadingSplit.body);
  const [rawSource, setRawSource] = React.useState(file.content);
  const [externalRevision, setExternalRevision] = React.useState(0);
  const [viewMode, setViewMode] = React.useState<"blocks" | "split" | "source">("blocks");
  const [multiLinkOpen, setMultiLinkOpen] = React.useState(false);
  const [iconPickerOpen, setIconPickerOpen] = React.useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = React.useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = React.useState(false);
  const [menuSearch, setMenuSearch] = React.useState("");
  const [outlineOpen, setOutlineOpen] = React.useState(false);
  const [showToc, setShowToc] = React.useState(settings.showOutline);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedContents, setCopiedContents] = React.useState(false);
  const [propertiesOpen, setPropertiesOpen] = React.useState(false);
  const [repositionMode, setRepositionMode] = React.useState(false);
  const [dragPosition, setDragPosition] = React.useState<number | null>(null);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [coverUploadError, setCoverUploadError] = React.useState<string | null>(null);
  const [iconUploading, setIconUploading] = React.useState(false);
  const [iconUploadError, setIconUploadError] = React.useState<string | null>(null);
  const [movingFolder, setMovingFolder] = React.useState(false);

  const availableFolders = React.useMemo(() => {
    const unique = new Set<string>();
    for (const raw of folders) {
      const clean = raw.trim().replace(/^\/+|\/+$/g, "");
      if (clean) unique.add(clean);
    }
    for (const entry of allFiles) {
      const clean = entry.folder.trim().replace(/^\/+|\/+$/g, "");
      if (clean) unique.add(clean);
    }
    if (file.folder) {
      unique.add(file.folder.trim().replace(/^\/+|\/+$/g, ""));
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [allFiles, file.folder, folders]);

  const currentFolderLabel = file.folder ? (file.folder.split("/").pop() ?? file.folder) : "Root";

  const handleSelectTargetFolder = React.useCallback(
    async (targetFolder: string) => {
      if (!onMoveToFolder || targetFolder === file.folder || movingFolder) return;
      setMovingFolder(true);
      try {
        await onMoveToFolder(file, targetFolder);
      } finally {
        setMovingFolder(false);
      }
    },
    [file, movingFolder, onMoveToFolder],
  );

  const headingScrollRef = React.useRef<((headingIndex: number, text: string) => void) | null>(
    null,
  );
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const editorColumnRef = React.useRef<HTMLDivElement | null>(null);
  const titleInputRef = React.useRef<HTMLTextAreaElement | null>(null);
  const openSlashMenuRef = React.useRef<(() => void) | null>(null);
  const insertLinksTextRef = React.useRef<((targets: VaultFileRecord[]) => void) | null>(null);
  const insertInlineDbRef = React.useRef<((initialView?: DbViewType) => void) | null>(null);
  const filePathRef = React.useRef(file.path);
  const frontmatterRef = React.useRef(frontmatter);
  const titleDraftRef = React.useRef(titleDraft);
  const bodyDraftRef = React.useRef(bodyDraft);
  const rawSourceRef = React.useRef(rawSource);
  const onChangeMarkdownRef = React.useRef(onChangeMarkdown);
  const onTitleChangeRef = React.useRef(onTitleChange);
  const onIconChangeRef = React.useRef(onIconChange);
  React.useEffect(() => {
    filePathRef.current = file.path;
    frontmatterRef.current = frontmatter;
    titleDraftRef.current = titleDraft;
    bodyDraftRef.current = bodyDraft;
    rawSourceRef.current = rawSource;
    onChangeMarkdownRef.current = onChangeMarkdown;
    onTitleChangeRef.current = onTitleChange;
    onIconChangeRef.current = onIconChange;
  }, [
    file.path,
    frontmatter,
    titleDraft,
    bodyDraft,
    rawSource,
    onChangeMarkdown,
    onTitleChange,
    onIconChange,
  ]);

  const deferredBody = React.useDeferredValue(bodyDraft);
  const stats = React.useMemo(() => {
    const parsed = parseMarkdownToDocument(deferredBody);
    return extractDocumentStats(parsed.blocks);
  }, [deferredBody]);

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
    const nextHeadingSplit = splitLeadingHeading(nextSplit.body);
    setFrontmatter(nextSplit.frontmatter);
    frontmatterRef.current = nextSplit.frontmatter;
    setTitleDraft(nextHeadingSplit.title);
    titleDraftRef.current = nextHeadingSplit.title;
    setBodyDraft(nextHeadingSplit.body);
    bodyDraftRef.current = nextHeadingSplit.body;
    setExternalRevision((n) => n + 1);
    onChangeMarkdownRef.current(nextRaw, filePathRef.current);
    onTitleChangeRef.current?.(nextHeadingSplit.title.trim(), filePathRef.current);
  }, []);

  const handleTitleChange = React.useCallback((nextTitle: string) => {
    const singleLine = nextTitle.replace(/\r?\n/g, " ");
    setTitleDraft(singleLine);
    titleDraftRef.current = singleLine;
    const combinedBody = combineLeadingHeading(singleLine, bodyDraftRef.current);
    const full = combineMarkdownFrontmatter(frontmatterRef.current, combinedBody);
    setRawSource(full);
    rawSourceRef.current = full;
    onChangeMarkdownRef.current(full, filePathRef.current);
    onTitleChangeRef.current?.(singleLine.trim(), filePathRef.current);
  }, []);

  React.useLayoutEffect(() => {
    const el = titleInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [titleDraft, viewMode]);

  const handleConfirmMultiLinks = React.useCallback(
    (selectedFiles: VaultFileRecord[]) => {
      if (selectedFiles.length === 0) return;
      if (viewMode === "source") {
        const additions = selectedFiles
          .map((f) => `- [[${getVisiblePageTitle(f.title)}]]`)
          .join("\n");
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
    bodyDraftRef.current = nextBody;
    const combinedBody = combineLeadingHeading(titleDraftRef.current, nextBody);
    const full = combineMarkdownFrontmatter(frontmatterRef.current, combinedBody);
    setRawSource(full);
    rawSourceRef.current = full;
    onChangeMarkdownRef.current(full, filePathRef.current);
  }, []);

  const normalizedMenuQuery = menuSearch.trim().toLowerCase();
  const matchesMenuSearch = (...terms: string[]) =>
    !normalizedMenuQuery || terms.some((t) => t.toLowerCase().includes(normalizedMenuQuery));

  const titlePlaceholder = React.useMemo(
    () => (isPageIdFileName(file.path) ? "New page" : stripVaultExtension(file.name) || "New page"),
    [file.name, file.path],
  );
  const breadcrumbTitle = titleDraft.trim() || file.title.trim() || "New page";
  const isBreadcrumbUntitled = !titleDraft.trim() && !file.title.trim();

  const pageStyle = React.useMemo(() => parsePageStyle(rawSource), [rawSource]);
  const pageProperties = React.useMemo(() => parsePageProperties(rawSource), [rawSource]);
  const coverDisplay = React.useMemo(() => getCoverDisplay(pageStyle.cover), [pageStyle.cover]);
  const effectiveWidth: PageWidthPreference =
    pageStyle.pageWidth ?? (settings.editorWidth === "wide" ? "wide" : "readable");
  const effectiveFont: PageFontPreference = pageStyle.pageFont ?? settings.fontStyle;
  const effectiveFontSize = pageStyle.smallText ? "sm" : settings.fontSize;
  const containerWidthClass = effectiveWidth === "wide" ? "max-w-5xl" : "max-w-[720px]";
  const isPageLocked = pageStyle.locked;
  const hasOutlineContent =
    stats.headings.length > 0 || stats.wikiLinks.length > 0 || backlinks.length > 0;
  const editedLabel = React.useMemo(() => formatRelativeEdited(file.updatedAt), [file.updatedAt]);
  const lastEditedTimestamp = React.useMemo(
    () => formatLastEditedTimestamp(file.updatedAt),
    [file.updatedAt],
  );

  const handleCopyPageLink = React.useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable (e.g. non-secure context)
    }
  }, []);

  const handleCopyPageContents = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rawSourceRef.current);
      setCopiedContents(true);
      window.setTimeout(() => setCopiedContents(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }, []);

  const handleUndoAction = React.useCallback(() => {
    const editable = editorColumnRef.current?.querySelector('.bn-editor [contenteditable="true"]');
    if (editable instanceof HTMLElement) {
      editable.focus();
    }
    try {
      document.execCommand("undo");
    } catch {
      // Fallback no-op when browser restricts execCommand
    }
  }, []);

  // Page action keyboard shortcuts (Ctrl+Alt+L copy link, Ctrl+D duplicate, Ctrl+Shift+P move)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (e.altKey && key === "l") {
        e.preventDefault();
        void handleCopyPageLink();
        return;
      }
      if (e.shiftKey && key === "p" && onRenameMovePage) {
        e.preventDefault();
        onRenameMovePage(file);
        return;
      }
      if (!e.shiftKey && !e.altKey && key === "d" && onDuplicatePage) {
        e.preventDefault();
        onDuplicatePage(file);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file, handleCopyPageLink, onDuplicatePage, onRenameMovePage]);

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
    onChangeMarkdownRef.current(nextRaw, filePathRef.current);
  }, []);

  const applyPageStylePatch = React.useCallback(
    (patch: PageStylePatch) => {
      const nextRaw = updatePageStyle(rawSourceRef.current, patch);
      applyFrontmatterOnly(nextRaw);
      if (patch.icon !== undefined) {
        onIconChangeRef.current?.(parsePageStyle(nextRaw).icon, filePathRef.current);
      }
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
    if (event.target instanceof Element && event.target.closest("button, input, label")) {
      return;
    }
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
      title={pageStyle.cover ? "Change cover" : "Add cover"}
      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <PikaIcon icon={PhotoImagePlusIcon} className="size-3.5" aria-hidden="true" />
      <span>{pageStyle.cover ? "Change cover" : "Add cover"}</span>
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      {/* Minimal 44px document bar (bottom on mobile so cover/icon controls stay unobstructed) */}
      <div className="order-2 z-30 border-t border-border/80 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/85 md:order-0 md:sticky md:top-0 md:border-t-0 md:border-b md:border-transparent">
        <div className="flex h-11 items-center justify-between gap-2 px-2 pb-[env(safe-area-inset-bottom)] sm:px-3 md:pb-0">
          {/* Left: subtle back, page icon, title, and quiet Local/folder tag */}
          <div className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
            {onCloseFile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                title="Close page (Back to Home)"
                onClick={onCloseFile}
                className="size-7 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <PikaIcon icon={ArrowLeftIcon} className="size-4" aria-hidden="true" />
              </Button>
            )}

            <div className="flex min-w-0 items-center gap-1.5">
              <span className="inline-flex size-5 shrink-0 items-center justify-center text-foreground/80">
                {pageStyle.icon ? (
                  <PageIconView
                    icon={pageStyle.icon}
                    className="text-[15px]"
                    imageClassName="size-4 rounded object-contain"
                  />
                ) : (
                  <PikaIcon
                    icon={File02Icon}
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </span>
              <h1
                id="workspace-content"
                tabIndex={-1}
                className={cn(
                  "min-w-0 max-w-60 truncate text-[13px] font-medium outline-none",
                  isBreadcrumbUntitled ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {breadcrumbTitle}
              </h1>
              {!onMoveToFolder && (
                <span
                  className="hidden shrink-0 items-center rounded-md px-1.5 py-0.5 text-[12px] text-muted-foreground lg:inline-flex"
                  title={file.folder ? `Folder: ${file.folder}` : "Stored locally on disk"}
                >
                  {file.folder ? file.folder : "Local"}
                </span>
              )}
              {isPageLocked && (
                <span
                  className="hidden shrink-0 items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-flex"
                  title="Page is locked"
                >
                  <PikaIcon icon={LockCloseIcon} className="size-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
          </div>

          {/* Right: quiet status, Copy Link, Favorite Star, and overflow ··· menu */}
          <div
            className="flex min-w-0 flex-1 items-center justify-between gap-1 md:flex-none md:justify-end"
            aria-label="Page tools"
          >
            <span
              className="hidden shrink-0 items-center gap-1.5 px-1.5 text-[12px] text-muted-foreground sm:inline-flex"
              aria-live="polite"
            >
              {saveState === "saved" && <span>{editedLabel}</span>}
              {saveState === "saving" && (
                <>
                  <PikaIcon
                    icon={RefreshIcon}
                    className="size-3 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Saving…</span>
                </>
              )}
              {saveState === "dirty" && <span>Unsaved</span>}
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

            {/* Mobile-only compact back + view toggles */}
            {onCloseFile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                onClick={onCloseFile}
                className="size-9 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
              >
                <PikaIcon icon={ArrowLeftIcon} className="size-4" aria-hidden="true" />
              </Button>
            )}

            <div className="flex items-center gap-0.5">
              {onMoveToFolder && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPageLocked || movingFolder}
                        aria-label={`${currentFolderLabel} — Move to folder`}
                        title={
                          file.folder
                            ? `Current folder: ${file.folder} (click to move)`
                            : "Move to folder (currently in Vault root)"
                        }
                        className="h-7 max-w-44 gap-1.5 rounded-md px-2 text-[12px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:min-h-10"
                      />
                    }
                  >
                    <PikaIcon icon={FolderIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden truncate sm:inline">{currentFolderLabel}</span>
                    <PikaIcon
                      icon={ChevronDownIcon}
                      className="hidden size-3 shrink-0 opacity-70 sm:inline"
                      aria-hidden="true"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={6}
                    className="max-h-72 w-60 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                  >
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                        Move to folder
                      </DropdownMenuLabel>
                      <DropdownMenuItem
                        className="h-8 justify-between rounded-md px-2 text-[13px]"
                        onClick={() => void handleSelectTargetFolder("")}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <PikaIcon
                            icon={FolderIcon}
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="truncate">Vault root</span>
                        </span>
                        {file.folder === "" && (
                          <PikaIcon
                            icon={CheckTickCircleIcon}
                            className="size-3.5 shrink-0 text-brand-purple"
                            aria-hidden="true"
                          />
                        )}
                      </DropdownMenuItem>
                      {availableFolders.length > 0 && (
                        <>
                          <DropdownMenuSeparator className="my-1" />
                          {availableFolders.map((folderPath) => {
                            const segments = folderPath.split("/");
                            const depth = Math.max(0, segments.length - 1);
                            const isCurrent = file.folder === folderPath;
                            return (
                              <DropdownMenuItem
                                key={folderPath}
                                className="h-8 justify-between rounded-md px-2 text-[13px]"
                                title={folderPath}
                                onClick={() => void handleSelectTargetFolder(folderPath)}
                              >
                                <span
                                  className="flex min-w-0 items-center gap-2"
                                  style={{ paddingLeft: `${Math.min(depth, 4) * 10}px` }}
                                >
                                  <PikaIcon
                                    icon={FolderIcon}
                                    className="size-3.5 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{segments[segments.length - 1]}</span>
                                </span>
                                {isCurrent && (
                                  <PikaIcon
                                    icon={CheckTickCircleIcon}
                                    className="size-3.5 shrink-0 text-brand-purple"
                                    aria-hidden="true"
                                  />
                                )}
                              </DropdownMenuItem>
                            );
                          })}
                        </>
                      )}
                    </DropdownMenuGroup>
                    {onRenameMovePage && (
                      <>
                        <DropdownMenuSeparator className="my-1" />
                        <DropdownMenuItem
                          className="h-8 gap-2 rounded-md px-2 text-[13px]"
                          onClick={() => onRenameMovePage(file)}
                        >
                          <PikaIcon
                            icon={PlusIcon}
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>New folder / rename…</span>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleCopyPageLink()}
                aria-label={copiedLink ? "Copied link" : "Copy link"}
                title="Copy page link"
                className="h-7 gap-1.5 rounded-md px-2 text-[12px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:min-h-10"
              >
                <PikaIcon
                  icon={copiedLink ? CheckTickCircleIcon : CopyIcon}
                  className={cn("size-3.5", copiedLink && "text-success")}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{copiedLink ? "Copied" : "Copy link"}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-pressed={file.pinned}
                aria-label={file.pinned ? "Remove from favorites" : "Add to favorites"}
                title={file.pinned ? "Remove from favorites" : "Add to favorites"}
                onClick={onTogglePin}
                className={cn(
                  "size-7 rounded-md pointer-coarse:min-h-10 pointer-coarse:min-w-10",
                  file.pinned
                    ? "text-amber-500 hover:bg-amber-500/10 hover:text-amber-500"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <PikaIcon icon={StarIcon} className="size-4" aria-hidden="true" />
              </Button>

              <DropdownMenu
                open={styleMenuOpen}
                onOpenChange={(next) => {
                  setStyleMenuOpen(next);
                  if (!next) setMenuSearch("");
                }}
              >
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="Page actions, appearance, and layout"
                      aria-label="Page actions"
                      className="size-7 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                    />
                  }
                >
                  <PikaIcon
                    icon={ThreeDotsMenuHorizontalIcon}
                    className="size-4"
                    aria-hidden="true"
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="w-68 gap-0 rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                >
                  {/* Top search input matching reference */}
                  <div
                    className="relative mb-1.5 px-0.5"
                    onKeyDown={(e) => {
                      if (e.key !== "Escape") {
                        e.stopPropagation();
                      }
                    }}
                  >
                    <PikaIcon
                      icon={SearchIcon}
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Search actions..."
                      aria-label="Search page actions"
                      className="h-8 w-full rounded-lg border border-border bg-background/60 pr-2.5 pl-8 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                    />
                  </div>

                  {/* Primary action list */}
                  {matchesMenuSearch("copy link", "url", "share") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        void handleCopyPageLink();
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={copiedLink ? CheckTickCircleIcon : LinkChainHorizontalIcon}
                          className={cn(
                            "size-4 text-muted-foreground",
                            copiedLink && "text-success",
                          )}
                          aria-hidden="true"
                        />
                        <span>{copiedLink ? "Link copied" : "Copy link"}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground/80">Ctrl+Alt+L</span>
                    </DropdownMenuItem>
                  )}

                  {matchesMenuSearch("copy page contents", "markdown", "copy text") && (
                    <DropdownMenuItem
                      className="h-8 rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        void handleCopyPageContents();
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={copiedContents ? CheckTickCircleIcon : ClipboardCheckIcon}
                          className={cn(
                            "size-4 text-muted-foreground",
                            copiedContents && "text-success",
                          )}
                          aria-hidden="true"
                        />
                        <span>{copiedContents ? "Contents copied" : "Copy page contents"}</span>
                      </span>
                    </DropdownMenuItem>
                  )}

                  {onDuplicatePage && matchesMenuSearch("duplicate", "clone", "copy page") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        onDuplicatePage(file);
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={CopyIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Duplicate</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground/80">Ctrl+D</span>
                    </DropdownMenuItem>
                  )}

                  {onRenameMovePage && matchesMenuSearch("move to", "rename", "folder") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        onRenameMovePage(file);
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={ArrowRightIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Move to</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground/80">Ctrl+⇧+P</span>
                    </DropdownMenuItem>
                  )}

                  {matchesMenuSearch("outline", "backlinks", "headings", "table of contents") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        setOutlineOpen(true);
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={LayoutGridStackLeftIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Outline &amp; backlinks</span>
                      </span>
                      {(stats.headings.length > 0 || backlinks.length > 0) && (
                        <span className="text-[11px] text-muted-foreground/80 tabular-nums">
                          {stats.headings.length + backlinks.length}
                        </span>
                      )}
                    </DropdownMenuItem>
                  )}

                  {matchesMenuSearch("view", "split", "source", "blocks", "markdown") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        setViewMode((m) =>
                          m === "blocks" ? "split" : m === "split" ? "source" : "blocks",
                        );
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={ClockIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Switch view mode</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground/80 capitalize">
                        {viewMode}
                      </span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator className="my-1.5" />

                  {/* Appearance & layout submenu (matches Image 2) */}
                  {matchesMenuSearch(
                    "appearance",
                    "layout",
                    "font",
                    "serif",
                    "mono",
                    "small text",
                    "full width",
                    "table of contents",
                    "cover",
                    "icon",
                    "properties",
                  ) && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="h-8 rounded-md px-2 text-[13px]">
                        <span className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="inline-flex w-4 justify-center text-[13px] font-medium text-muted-foreground"
                          >
                            Aa
                          </span>
                          <span>Appearance &amp; layout</span>
                        </span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent
                        sideOffset={6}
                        className="w-66 rounded-xl border border-border bg-popover p-2.5 shadow-lg"
                      >
                        <div className="mb-2 text-[12px] font-medium text-muted-foreground">
                          Font style
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 pb-2.5">
                          {(
                            [
                              { id: "sans", label: "Default", className: "font-sans" },
                              { id: "serif", label: "Serif", className: "font-serif" },
                              { id: "mono", label: "Mono", className: "font-mono" },
                            ] as const
                          ).map((fontOpt) => {
                            const active = effectiveFont === fontOpt.id;
                            return (
                              <button
                                key={fontOpt.id}
                                type="button"
                                onClick={() => applyPageStylePatch({ pageFont: fontOpt.id })}
                                className={cn(
                                  "flex cursor-pointer flex-col items-center justify-center rounded-lg py-2 transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                                  active
                                    ? "bg-brand-purple-soft text-brand-purple"
                                    : "text-foreground/85 hover:bg-accent",
                                )}
                              >
                                <span
                                  className={cn(
                                    "text-[22px] leading-tight font-medium",
                                    fontOpt.className,
                                  )}
                                >
                                  Ag
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 text-[11px]",
                                    active
                                      ? "font-medium text-brand-purple"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {fontOpt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <DropdownMenuSeparator className="my-1" />

                        <div className="mt-1.5 mb-1.5 px-1 text-[12px] font-medium text-muted-foreground">
                          Appearance
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div
                            role="menuitemcheckbox"
                            aria-checked={pageStyle.smallText}
                            tabIndex={0}
                            onClick={() => applyPageStylePatch({ smallText: !pageStyle.smallText })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                applyPageStylePatch({ smallText: !pageStyle.smallText });
                              }
                            }}
                            className="flex h-8 cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-accent"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="inline-flex w-4 justify-center text-[11px] font-medium text-muted-foreground"
                              >
                                A↓
                              </span>
                              <span>Small text</span>
                            </span>
                            <Switch
                              size="sm"
                              checked={pageStyle.smallText}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) =>
                                applyPageStylePatch({ smallText: Boolean(checked) })
                              }
                              aria-label="Small text"
                            />
                          </div>

                          <div
                            role="menuitemcheckbox"
                            aria-checked={effectiveWidth === "wide"}
                            tabIndex={0}
                            onClick={() =>
                              applyPageStylePatch({
                                pageWidth: effectiveWidth === "wide" ? "readable" : "wide",
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                applyPageStylePatch({
                                  pageWidth: effectiveWidth === "wide" ? "readable" : "wide",
                                });
                              }
                            }}
                            className="flex h-8 cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-accent"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="inline-flex w-4 justify-center text-[12px] text-muted-foreground"
                              >
                                ↔
                              </span>
                              <span>Full width</span>
                            </span>
                            <Switch
                              size="sm"
                              checked={effectiveWidth === "wide"}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) =>
                                applyPageStylePatch({ pageWidth: checked ? "wide" : "readable" })
                              }
                              aria-label="Full width"
                            />
                          </div>

                          <div
                            role="menuitemcheckbox"
                            aria-checked={showToc}
                            tabIndex={0}
                            onClick={() => setShowToc((prev) => !prev)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setShowToc((prev) => !prev);
                              }
                            }}
                            className="flex h-8 cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-accent"
                          >
                            <span className="flex items-center gap-2">
                              <PikaIcon
                                icon={LayoutGridStackLeftIcon}
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>Table of contents</span>
                            </span>
                            <Switch
                              size="sm"
                              checked={showToc}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => setShowToc(Boolean(checked))}
                              aria-label="Table of contents"
                            />
                          </div>

                          <div
                            role="menuitemcheckbox"
                            aria-checked={propertiesOpen}
                            tabIndex={0}
                            onClick={() => setPropertiesOpen((prev) => !prev)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setPropertiesOpen((prev) => !prev);
                              }
                            }}
                            className="flex h-8 cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-accent"
                          >
                            <span className="flex items-center gap-2">
                              <PikaIcon
                                icon={PaintBrushIcon}
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <span>Page properties</span>
                            </span>
                            <Switch
                              size="sm"
                              checked={propertiesOpen}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => setPropertiesOpen(Boolean(checked))}
                              aria-label="Page properties"
                            />
                          </div>
                        </div>

                        <DropdownMenuSeparator className="my-1.5" />

                        <DropdownMenuItem
                          className="h-8 rounded-md px-1.5 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            setCoverPickerOpen(true);
                          }}
                        >
                          <PikaIcon
                            icon={PhotoImagePlusIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>{pageStyle.cover ? "Change cover" : "Add cover"}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="h-8 rounded-md px-1.5 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            setIconPickerOpen(true);
                          }}
                        >
                          <PikaIcon
                            icon={PaintBrushIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>{pageStyle.icon ? "Change icon" : "Add icon"}</span>
                        </DropdownMenuItem>
                        {coverDisplay?.kind === "image" && (
                          <DropdownMenuItem
                            className="h-8 rounded-md px-1.5 text-[13px]"
                            onClick={() => {
                              setStyleMenuOpen(false);
                              setRepositionMode(true);
                            }}
                          >
                            <PikaIcon
                              icon={PhotoImagePlusIcon}
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>Reposition cover</span>
                          </DropdownMenuItem>
                        )}
                        {pageStyle.cover && (
                          <DropdownMenuItem
                            className="h-8 rounded-md px-1.5 text-[13px] text-destructive focus:text-destructive"
                            onClick={() => applyPageStylePatch({ cover: null })}
                          >
                            <PikaIcon
                              icon={DeleteDustbin01Icon}
                              className="size-4"
                              aria-hidden="true"
                            />
                            <span>Remove cover</span>
                          </DropdownMenuItem>
                        )}
                        {pageStyle.icon && (
                          <DropdownMenuItem
                            className="h-8 rounded-md px-1.5 text-[13px] text-destructive focus:text-destructive"
                            onClick={() => applyPageStylePatch({ icon: null })}
                          >
                            <PikaIcon
                              icon={DeleteDustbin01Icon}
                              className="size-4"
                              aria-hidden="true"
                            />
                            <span>Remove icon</span>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}

                  <DropdownMenuSeparator className="my-1.5" />

                  {/* Lock page toggle switch */}
                  {matchesMenuSearch("lock", "read only", "unlock") && (
                    <div
                      role="menuitemcheckbox"
                      aria-checked={isPageLocked}
                      tabIndex={0}
                      onClick={() => applyPageStylePatch({ locked: !isPageLocked })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          applyPageStylePatch({ locked: !isPageLocked });
                        }
                      }}
                      className="flex h-8 cursor-pointer items-center justify-between rounded-md px-2 text-[13px] hover:bg-accent"
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={isPageLocked ? LockCloseIcon : LockOpenIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Lock page</span>
                      </span>
                      <Switch
                        size="sm"
                        checked={isPageLocked}
                        onClick={(e) => e.stopPropagation()}
                        onCheckedChange={(checked) =>
                          applyPageStylePatch({ locked: Boolean(checked) })
                        }
                        aria-label="Lock page"
                      />
                    </div>
                  )}

                  {onDeletePage && matchesMenuSearch("delete", "trash", "remove") && (
                    <DropdownMenuItem
                      variant="destructive"
                      className="h-8 rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        onDeletePage(file);
                      }}
                    >
                      <PikaIcon icon={DeleteDustbin01Icon} className="size-4" aria-hidden="true" />
                      <span>Move to Trash</span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator className="my-1.5" />

                  {/* More submenu (matches Images 3 & 4, real Threadboard actions) */}
                  {matchesMenuSearch(
                    "more",
                    "undo",
                    "import",
                    "export",
                    "blocks",
                    "split",
                    "source",
                    "canvas",
                    "database",
                    "link",
                    "insert",
                  ) && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="h-8 rounded-md px-2 text-[13px]">
                        <span className="flex items-center gap-2.5">
                          <PikaIcon
                            icon={ThreeDotsMenuHorizontalIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>More</span>
                        </span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent
                        sideOffset={6}
                        className="w-59 rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                      >
                        <DropdownMenuItem
                          className="h-8 justify-between rounded-md px-2 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            handleUndoAction();
                          }}
                        >
                          <span className="flex items-center gap-2.5">
                            <PikaIcon
                              icon={ArrowLeftIcon}
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>Undo</span>
                          </span>
                          <span className="text-[11px] text-muted-foreground/80">Ctrl+Z</span>
                        </DropdownMenuItem>

                        {onImportMarkdown && (
                          <DropdownMenuItem
                            className="h-8 rounded-md px-2 text-[13px]"
                            onClick={() => {
                              setStyleMenuOpen(false);
                              onImportMarkdown();
                            }}
                          >
                            <PikaIcon
                              icon={DownloadBarDownIcon}
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>Import</span>
                          </DropdownMenuItem>
                        )}

                        <DropdownMenuItem
                          className="h-8 rounded-md px-2 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            onDownloadMarkdown();
                          }}
                        >
                          <PikaIcon
                            icon={UploadBarUpIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>Export</span>
                        </DropdownMenuItem>

                        <DropdownMenuSeparator className="my-1" />

                        <DropdownMenuGroup>
                          <DropdownMenuLabel className="px-2 py-1 text-[11px] text-muted-foreground">
                            View mode
                          </DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuRadioGroup
                          value={viewMode}
                          onValueChange={(value) =>
                            setViewMode(value as "blocks" | "split" | "source")
                          }
                        >
                          <DropdownMenuRadioItem value="blocks" className="h-8 text-[13px]">
                            <PikaIcon icon={EyeOnIcon} className="size-3.5" aria-hidden="true" />
                            <span>Blocks</span>
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="split" className="h-8 text-[13px]">
                            <PikaIcon icon={File02Icon} className="size-3.5" aria-hidden="true" />
                            <span>Split Markdown</span>
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="source" className="h-8 text-[13px]">
                            <PikaIcon icon={CodeIcon} className="size-3.5" aria-hidden="true" />
                            <span>Raw .md source</span>
                          </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>

                        <DropdownMenuSeparator className="my-1" />

                        {viewMode !== "source" && (
                          <DropdownMenuItem
                            className="h-8 rounded-md px-2 text-[13px]"
                            onClick={() => {
                              setStyleMenuOpen(false);
                              openSlashMenuRef.current?.();
                            }}
                          >
                            <PikaIcon
                              icon={PlusIcon}
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>Insert block (/)</span>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className="h-8 rounded-md px-2 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            setMultiLinkOpen(true);
                          }}
                        >
                          <PikaIcon
                            icon={LinkChainHorizontalIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>Link notes</span>
                        </DropdownMenuItem>
                        {viewMode !== "source" && (
                          <DropdownMenuSub>
                            <DropdownMenuSubTrigger className="h-8 rounded-md px-2 text-[13px]">
                              <span className="flex items-center gap-2.5">
                                <PikaIcon
                                  icon={DatabaseIcon}
                                  className="size-4 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span>Insert database</span>
                              </span>
                            </DropdownMenuSubTrigger>
                            <DropdownMenuSubContent className="w-44">
                              {(Object.keys(DB_VIEW_LABELS) as DbViewType[]).map((viewType) => (
                                <DropdownMenuItem
                                  key={viewType}
                                  onClick={() => {
                                    setStyleMenuOpen(false);
                                    insertInlineDbRef.current?.(viewType);
                                  }}
                                >
                                  {DB_VIEW_LABELS[viewType]} view
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuSubContent>
                          </DropdownMenuSub>
                        )}
                        <DropdownMenuItem
                          className="h-8 rounded-md px-2 text-[13px]"
                          onClick={() => {
                            setStyleMenuOpen(false);
                            onOpenOrCreateCanvas(file);
                          }}
                        >
                          <PikaIcon
                            icon={LayerThreeIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span>Open / create canvas</span>
                        </DropdownMenuItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}

                  <DropdownMenuSeparator className="my-1.5" />

                  {/* Footer metadata matching Image 1 */}
                  <div className="space-y-0.5 px-2 py-1 text-[11.5px] leading-snug text-muted-foreground">
                    <p className="font-medium text-muted-foreground">Last edited</p>
                    <p className="truncate text-foreground/75">{vaultName || "Local vault"}</p>
                    <p>{lastEditedTimestamp}</p>
                    {settings.showWordCount && (
                      <p className="tabular-nums">{stats.wordCount} words</p>
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {/* Main Editor Canvas (with minimal floating block rail) + Quiet Optional Outline Rail */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={scrollContainerRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {/* Full-bleed edge-to-edge cover banner (spans entire editor pane width) */}
          {viewMode !== "source" && coverDisplay && (
            <div
              className={cn(
                "group/cover relative h-60 w-full shrink-0 overflow-hidden bg-surface sm:h-67 md:h-75",
                repositionMode && coverDisplay.kind === "image" && "cursor-ns-resize touch-none",
              )}
              style={coverDisplay.kind === "image" ? undefined : { background: coverDisplay.css }}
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
              {repositionMode && coverDisplay.kind === "image" && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-3">
                  <span className="rounded-md bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                    Drag image to reposition
                  </span>
                </div>
              )}
              <div className="absolute top-3 right-3 flex items-center gap-1.5 sm:right-5">
                {repositionMode && coverDisplay.kind === "image" && (
                  <div className="flex items-center gap-2 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] text-white backdrop-blur-sm">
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
                <div
                  className={cn(
                    "flex items-center divide-x divide-white/15 overflow-hidden rounded-md border border-white/15 bg-black/65 text-[12px] font-medium text-white backdrop-blur-sm transition-opacity",
                    repositionMode
                      ? "opacity-100"
                      : "opacity-0 focus-within:opacity-100 group-hover/cover:opacity-100 [@media(hover:none)]:opacity-100",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setCoverPickerOpen(true)}
                    className="inline-flex min-h-7 cursor-pointer items-center px-2.5 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    Change
                  </button>
                  {coverDisplay.kind === "image" && (
                    <button
                      type="button"
                      onClick={() => setRepositionMode((v) => !v)}
                      title={repositionMode ? "Finish repositioning" : "Reposition cover"}
                      className="inline-flex min-h-7 cursor-pointer items-center gap-1 px-2.5 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <span>{repositionMode ? "Done" : "Reposition"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      applyPageStylePatch({ cover: null });
                      setRepositionMode(false);
                    }}
                    aria-label="Remove cover"
                    title="Remove cover"
                    className="inline-flex min-h-7 cursor-pointer items-center px-2 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            className={cn(
              "group/page-top mx-auto flex w-full flex-1 flex-col px-2 pb-10 sm:px-4",
              containerWidthClass,
              coverDisplay && viewMode !== "source" ? "pt-0" : "pt-10 sm:pt-14",
            )}
          >
            {viewMode !== "source" && (
              <div
                className={cn(
                  "relative",
                  (pageStyle.icon || coverDisplay) && "modus-page-decorated",
                )}
              >
                <div className="flex items-end justify-between gap-2 px-3 sm:px-4">
                  <div
                    className={cn("min-w-0", coverDisplay && pageStyle.icon ? "-mt-10" : "pt-3")}
                  >
                    {pageStyle.icon ? (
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
                        trigger={
                          <button
                            type="button"
                            aria-label="Change page icon"
                            title="Change icon"
                            className="relative inline-flex size-20 cursor-pointer items-center justify-center overflow-visible rounded-2xl border border-transparent bg-transparent text-[4.5rem] leading-none transition-colors hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-brand-purple"
                          >
                            <span className="relative z-1 flex size-full items-center justify-center">
                              <PageIconView
                                icon={pageStyle.icon}
                                className="text-[4.5rem] leading-none"
                                imageClassName="size-[4.75rem] rounded-2xl border border-border/70 bg-background object-cover"
                              />
                            </span>
                          </button>
                        }
                        align="start"
                      />
                    ) : (
                      <div className="flex items-center gap-1 opacity-65 transition-opacity focus-within:opacity-100 hover:opacity-100 group-hover/page-top:opacity-100">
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
                          align="start"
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
                          align="start"
                        />
                      </div>
                    )}
                  </div>
                  {pageStyle.icon && (
                    <div className="mb-1 flex shrink-0 items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 hover:opacity-100 group-hover/page-top:opacity-100">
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
                  )}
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
              ref={editorColumnRef}
              className={cn(
                "flex-1",
                viewMode === "split" ? "grid gap-6 lg:grid-cols-2 lg:items-start" : "block",
              )}
            >
              {/* BlockNote Notion-Style Visual Editor */}
              {viewMode !== "source" && (
                <div className="min-w-0">
                  <div className="px-3 pt-3 pb-1 sm:px-4">
                    <textarea
                      ref={titleInputRef}
                      rows={1}
                      value={titleDraft}
                      readOnly={isPageLocked}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          const editable = editorColumnRef.current?.querySelector(
                            '.bn-editor [contenteditable="true"]',
                          );
                          if (editable instanceof HTMLElement) {
                            editable.focus();
                          }
                        }
                      }}
                      placeholder={titlePlaceholder}
                      aria-label="Page title"
                      className="w-full resize-none overflow-hidden bg-transparent font-heading text-[clamp(2.1rem,4vw,2.55rem)] leading-[1.15] font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/38"
                    />
                  </div>
                  <BlockNoteSurface
                    markdownBody={bodyDraft}
                    editable={!isPageLocked}
                    externalRevision={externalRevision}
                    fontStyle={effectiveFont}
                    fontSize={effectiveFontSize}
                    vaultFiles={allFiles}
                    currentFilePath={file.path}
                    settings={settings}
                    onOpenWikiLink={onOpenWikiLink}
                    onCreateStandaloneNote={onCreateStandaloneNote}
                    onUpdateExternalFile={onUpdateExternalFile}
                    onOpenOrCreateCanvas={() => onOpenOrCreateCanvas(file)}
                    onImportMarkdown={onImportMarkdown}
                    onChangeBody={handleBlockNoteBodyChange}
                    scrollHandlerRef={headingScrollRef}
                    openSlashMenuRef={openSlashMenuRef}
                    insertLinksTextRef={insertLinksTextRef}
                    insertInlineDbRef={insertInlineDbRef}
                  />
                </div>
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
                    readOnly={isPageLocked}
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

          {/* Minimal floating right-edge block tracker rail */}
          {viewMode !== "source" && (
            <BlockTrackerRail
              scrollContainerRef={scrollContainerRef}
              editorRootRef={editorColumnRef}
              contentKey={file.path}
            />
          )}
        </div>

        {/* Sticky Outline & Backlinks Side Panel (shown on desktop only when content exists) */}
        {showToc && viewMode !== "source" && hasOutlineContent && (
          <aside
            aria-label="Document outline and linked notes"
            className="hidden h-full w-60 shrink-0 overflow-y-auto border-l border-border bg-sidebar/40 p-4 xl:block"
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

      <Sheet open={outlineOpen} onOpenChange={setOutlineOpen}>
        <SheetContent side="right" className="w-72 overflow-y-auto p-5">
          <SheetHeader className="p-0 pb-4">
            <SheetTitle className="text-sm font-semibold">Page Outline</SheetTitle>
          </SheetHeader>
          <OutlinePanelContent
            stats={stats}
            backlinks={backlinks}
            onJumpToHeading={(idx, text) => {
              setOutlineOpen(false);
              handleJumpToHeading(idx, text);
            }}
            onOpenWikiLink={(target) => {
              setOutlineOpen(false);
              onOpenWikiLink(target);
            }}
          />
        </SheetContent>
      </Sheet>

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
