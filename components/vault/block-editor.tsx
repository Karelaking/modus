"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  format,
  isSameYear,
  isToday,
  isValid,
  isYesterday,
  parseISO,
} from "date-fns";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChatIcon,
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
  UploadBarUpIcon,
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
import {
  PageCoverPickerPopover,
  PageIconPickerPopover,
  PageIconView,
  PagePropertiesPanel,
} from "@/components/vault/page-customization";
import { BlockTrackerRail } from "@/components/vault/block-tracker-rail";
import { CommentsPanel, type PendingInlineComment } from "@/components/vault/comments-panel";
import { VaultMultiLinkDialog } from "@/components/vault/vault-multi-link-dialog";
import {
  addCommentReply,
  addCommentThread,
  deleteCommentMessage,
  deleteCommentThread,
  type ModusCommentThread,
  parseComments,
  saveComments,
  toggleResolveThread,
  updateCommentMessage,
} from "@/lib/modus-comments";
import { getOutgoingLinksForFile } from "@/lib/modus-graph";
import { extractDocumentStats, parseMarkdownToDocument } from "@/lib/markdown-blocks";
import { stripVaultExtension } from "@/lib/modus-canvas";
import { DB_VIEW_LABELS, type DbViewType } from "@/lib/modus-db";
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

const NoteHistoryDialog = dynamic(
  () => import("@/components/vault/note-history-dialog").then((mod) => mod.NoteHistoryDialog),
  { ssr: false },
);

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
  /** Open the Move to folder picker once when a freshly created page mounts. */
  autoOpenMoveTo?: boolean;
  onDeletePage?: (file: VaultFileRecord) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
}

function formatLastEditedTimestamp(isoString: string): string {
  const date = parseISO(isoString);
  if (!isValid(date)) return "Recently";
  const timeStr = format(date, "h:mm a");
  if (isToday(date)) return `Today at ${timeStr}`;
  if (isYesterday(date)) return `Yesterday at ${timeStr}`;
  return `${format(date, isSameYear(date, new Date()) ? "MMM d" : "MMM d, yyyy")} at ${timeStr}`;
}

function formatRelativeEdited(isoString: string): string {
  const date = parseISO(isoString);
  if (!isValid(date)) return "Saved";
  const now = new Date();
  const diffSec = Math.max(0, differenceInSeconds(now, date));
  if (diffSec < 60) return "Edited just now";
  const diffMin = differenceInMinutes(now, date);
  if (diffMin < 60) return `Edited ${diffMin}m ago`;
  const diffHr = differenceInHours(now, date);
  if (diffHr < 24) return `Edited ${diffHr}h ago`;
  const diffDays = differenceInDays(now, date);
  if (diffDays < 30) return `Edited ${diffDays}d ago`;
  return `Edited ${format(date, "MMM d, yyyy")}`;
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
  autoOpenMoveTo = false,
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
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [iconPickerOpen, setIconPickerOpen] = React.useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = React.useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = React.useState(false);
  const [menuSearch, setMenuSearch] = React.useState("");
  const [linkCopyState, setLinkCopyState] = React.useState<"idle" | "copied" | "failed">("idle");
  const [contentsCopyState, setContentsCopyState] = React.useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const [copyAnnouncement, setCopyAnnouncement] = React.useState("");
  const copyTimersRef = React.useRef<{ link: number | null; contents: number | null }>({
    link: null,
    contents: null,
  });
  const lastCopyMessageRef = React.useRef("");
  const [propertiesOpen, setPropertiesOpen] = React.useState(false);
  const [repositionMode, setRepositionMode] = React.useState(false);
  const [dragPosition, setDragPosition] = React.useState<number | null>(null);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [coverUploadError, setCoverUploadError] = React.useState<string | null>(null);
  const [iconUploading, setIconUploading] = React.useState(false);
  const [iconUploadError, setIconUploadError] = React.useState<string | null>(null);
  const [movingFolder, setMovingFolder] = React.useState(false);
  const [moveMenuOpen, setMoveMenuOpen] = React.useState(false);
  const autoOpenMoveToAtRef = React.useRef(0);
  const [commentsOpen, setCommentsOpen] = React.useState(false);
  const [activeCommentId, setActiveCommentId] = React.useState<string | null>(null);
  const [pendingInlineComment, setPendingInlineComment] =
    React.useState<PendingInlineComment | null>(null);
  const unwrapCommentAnchorRef = React.useRef<((threadId: string) => void) | null>(null);
  const commentPulseTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (commentPulseTimerRef.current !== null) {
        window.clearTimeout(commentPulseTimerRef.current);
      }
    };
  }, []);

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
        setMoveMenuOpen(false);
      } finally {
        setMovingFolder(false);
      }
    },
    [file, movingFolder, onMoveToFolder],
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
    if (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content")) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [titleDraft, viewMode]);

  React.useEffect(() => {
    const timers = copyTimersRef.current;
    return () => {
      if (timers.link !== null) window.clearTimeout(timers.link);
      if (timers.contents !== null) window.clearTimeout(timers.contents);
    };
  }, []);

  const outgoingLinks = React.useMemo(
    () => getOutgoingLinksForFile(allFiles, file),
    [allFiles, file],
  );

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

  const pageStyle = React.useMemo(() => parsePageStyle(frontmatter), [frontmatter]);
  const pageProperties = React.useMemo(() => parsePageProperties(frontmatter), [frontmatter]);
  const commentThreads = React.useMemo(() => parseComments(frontmatter), [frontmatter]);
  const openCommentCount = React.useMemo(
    () => commentThreads.filter((t) => !t.resolved).length,
    [commentThreads],
  );
  const resolvedCommentIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const thread of commentThreads) {
      if (thread.resolved) ids.add(thread.id);
    }
    return ids;
  }, [commentThreads]);

  const applyCommentThreads = React.useCallback((nextThreads: ModusCommentThread[]) => {
    const nextRaw = saveComments(rawSourceRef.current, nextThreads);
    const split = splitMarkdownFrontmatter(nextRaw);
    setFrontmatter(split.frontmatter);
    frontmatterRef.current = split.frontmatter;
    setRawSource(nextRaw);
    rawSourceRef.current = nextRaw;
    onChangeMarkdownRef.current(nextRaw, filePathRef.current);
  }, []);

  const handleRequestAddComment = React.useCallback((input: PendingInlineComment) => {
    setPendingInlineComment(input);
    setActiveCommentId(null);
    setCommentsOpen(true);
  }, []);

  const handleSelectCommentThread = React.useCallback((threadId: string) => {
    setActiveCommentId(threadId);
    setCommentsOpen(true);
  }, []);

  const handleJumpToCommentThread = React.useCallback(
    (threadId: string) => {
      setActiveCommentId(threadId);
      if (viewMode === "source") {
        setViewMode("blocks");
      }
      const target = editorColumnRef.current?.querySelector(
        `[data-modus-comment-id="${threadId}"]`,
      );
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.dataset.pulse = "true";
        if (commentPulseTimerRef.current !== null) {
          window.clearTimeout(commentPulseTimerRef.current);
        }
        commentPulseTimerRef.current = window.setTimeout(() => {
          delete target.dataset.pulse;
        }, 950);
      }
    },
    [viewMode],
  );

  const handleCreateCommentThread = React.useCallback(
    (body: string, pending?: PendingInlineComment | null) => {
      const result = addCommentThread(commentThreads, {
        id: pending?.threadId,
        quote: pending?.quote,
        body,
      });
      if (!result) return;
      applyCommentThreads(result.threads);
      setActiveCommentId(result.created.id);
      setPendingInlineComment(null);
    },
    [applyCommentThreads, commentThreads],
  );

  const handleClearPendingInline = React.useCallback(() => {
    if (pendingInlineComment) {
      unwrapCommentAnchorRef.current?.(pendingInlineComment.threadId);
    }
    setPendingInlineComment(null);
  }, [pendingInlineComment]);

  const handleReplyComment = React.useCallback(
    (threadId: string, body: string) => {
      applyCommentThreads(addCommentReply(commentThreads, threadId, body));
    },
    [applyCommentThreads, commentThreads],
  );

  const handleEditCommentMessage = React.useCallback(
    (threadId: string, messageId: string, body: string) => {
      applyCommentThreads(updateCommentMessage(commentThreads, threadId, messageId, body));
    },
    [applyCommentThreads, commentThreads],
  );

  const handleDeleteCommentMessage = React.useCallback(
    (threadId: string, messageId: string) => {
      const result = deleteCommentMessage(commentThreads, threadId, messageId);
      applyCommentThreads(result.threads);
      if (result.removedThread) {
        unwrapCommentAnchorRef.current?.(threadId);
        if (activeCommentId === threadId) setActiveCommentId(null);
      }
    },
    [activeCommentId, applyCommentThreads, commentThreads],
  );

  const handleToggleResolveComment = React.useCallback(
    (threadId: string) => {
      applyCommentThreads(toggleResolveThread(commentThreads, threadId));
    },
    [applyCommentThreads, commentThreads],
  );

  const handleDeleteCommentThread = React.useCallback(
    (threadId: string) => {
      applyCommentThreads(deleteCommentThread(commentThreads, threadId));
      unwrapCommentAnchorRef.current?.(threadId);
      if (activeCommentId === threadId) setActiveCommentId(null);
    },
    [activeCommentId, applyCommentThreads, commentThreads],
  );
  const coverDisplay = React.useMemo(() => getCoverDisplay(pageStyle.cover), [pageStyle.cover]);
  const effectiveWidth: PageWidthPreference =
    pageStyle.pageWidth ?? (settings.editorWidth === "readable" ? "readable" : "wide");
  const effectiveFont: PageFontPreference = pageStyle.pageFont ?? settings.fontStyle;
  const effectiveFontSize = pageStyle.smallText ? "sm" : settings.fontSize;
  const containerWidthClass = effectiveWidth === "wide" ? "max-w-full" : "max-w-[720px]";
  const isPageLocked = pageStyle.locked;

  const autoOpenMoveToDoneRef = React.useRef(false);
  React.useEffect(() => {
    if (!autoOpenMoveTo || isPageLocked || autoOpenMoveToDoneRef.current) return;
    const timer = setTimeout(() => {
      autoOpenMoveToDoneRef.current = true;
      autoOpenMoveToAtRef.current = Date.now();
      setMoveMenuOpen(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [autoOpenMoveTo, isPageLocked, file.path]);

  const [prevAutoOpenMoveTo, setPrevAutoOpenMoveTo] = React.useState(autoOpenMoveTo);
  if (prevAutoOpenMoveTo !== autoOpenMoveTo) {
    setPrevAutoOpenMoveTo(autoOpenMoveTo);
    if (!autoOpenMoveTo && moveMenuOpen) {
      setMoveMenuOpen(false);
    }
  }

  // Vault hydration can shift editor focus right after a new page opens, which would dismiss
  // the auto-opened folder picker before the user sees it. Ignore focus/outside dismissals
  // during that brief handoff, but always honor explicit user dismissal or folder selection.
  const handleMoveMenuOpenChange = React.useCallback(
    (open: boolean, details?: { reason?: string }) => {
      if (
        !open &&
        Date.now() - autoOpenMoveToAtRef.current < 1500 &&
        (details?.reason === "focus-out" || details?.reason === "outside-press")
      ) {
        return;
      }
      setMoveMenuOpen(open);
    },
    [],
  );

  const editedLabel = React.useMemo(() => formatRelativeEdited(file.updatedAt), [file.updatedAt]);
  const lastEditedTimestamp = React.useMemo(
    () => formatLastEditedTimestamp(file.updatedAt),
    [file.updatedAt],
  );

  const reportCopy = React.useCallback((kind: "link" | "contents", ok: boolean) => {
    const setState = kind === "link" ? setLinkCopyState : setContentsCopyState;
    const existing = copyTimersRef.current[kind];
    if (existing !== null) window.clearTimeout(existing);
    setState(ok ? "copied" : "failed");
    let message = ok ? (kind === "link" ? "Link copied" : "Contents copied") : "Copy failed";
    if (message === lastCopyMessageRef.current) message += "\u00A0";
    lastCopyMessageRef.current = message;
    setCopyAnnouncement("");
    requestAnimationFrame(() => setCopyAnnouncement(message));
    copyTimersRef.current[kind] = window.setTimeout(() => {
      setState("idle");
      setCopyAnnouncement("");
      copyTimersRef.current[kind] = null;
    }, 2000);
  }, []);

  const handleCopyPageLink = React.useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      reportCopy("link", true);
    } catch {
      reportCopy("link", false);
    }
  }, [reportCopy]);

  const handleCopyPageContents = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rawSourceRef.current);
      reportCopy("contents", true);
    } catch {
      reportCopy("contents", false);
    }
  }, [reportCopy]);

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
      if (e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const target = e.target;
      const isFormControl =
        target instanceof HTMLElement && Boolean(target.closest("input, textarea, select"));

      if (e.altKey && (key === "l" || e.code === "KeyL")) {
        e.preventDefault();
        void handleCopyPageLink();
        return;
      }
      if (e.shiftKey && !e.altKey && (key === "p" || e.code === "KeyP") && onRenameMovePage) {
        e.preventDefault();
        onRenameMovePage(file);
        return;
      }
      if (
        !e.shiftKey &&
        !e.altKey &&
        (key === "d" || e.code === "KeyD") &&
        !isFormControl &&
        onDuplicatePage
      ) {
        e.preventDefault();
        onDuplicatePage(file);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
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
          {/* Left: back, page icon, title, Move to folder picker, and quiet Local/Locked tags */}
          <div className="flex min-w-0 items-center gap-1 text-[13px] md:gap-1.5">
            {onCloseFile && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                title="Close page (Back to Home)"
                onClick={onCloseFile}
                className="size-9 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:size-7"
              >
                <PikaIcon icon={ArrowLeftIcon} className="size-4" aria-hidden="true" />
              </Button>
            )}

            <div className="hidden min-w-0 items-center gap-1.5 md:flex">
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
            </div>

            {onMoveToFolder ? (
              <DropdownMenu open={moveMenuOpen} onOpenChange={handleMoveMenuOpenChange}>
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
                  align="start"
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
            ) : (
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

          {/* Right: quiet status, Copy Link, Favorite Star, and overflow ··· menu */}
          <div className="flex shrink-0 items-center justify-end gap-1" aria-label="Page tools">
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

            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleCopyPageLink()}
                title="Copy page link"
                className="h-7 gap-1.5 rounded-md px-2 text-[12px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:min-h-10"
              >
                <PikaIcon
                  icon={
                    linkCopyState === "copied"
                      ? CheckTickCircleIcon
                      : linkCopyState === "failed"
                        ? AlertCircleIcon
                        : CopyIcon
                  }
                  className={cn(
                    "size-3.5",
                    linkCopyState === "copied" && "text-success",
                    linkCopyState === "failed" && "text-destructive",
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">
                  {linkCopyState === "copied"
                    ? "Copied"
                    : linkCopyState === "failed"
                      ? "Copy failed"
                      : "Copy link"}
                </span>
                <span className="sr-only sm:hidden">
                  {linkCopyState === "copied"
                    ? "Copied"
                    : linkCopyState === "failed"
                      ? "Copy failed"
                      : "Copy link"}
                </span>
              </Button>
              <output aria-live="polite" className="sr-only">
                {copyAnnouncement}
              </output>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={commentsOpen}
                aria-label={
                  openCommentCount > 0
                    ? `${openCommentCount} open ${openCommentCount === 1 ? "comment" : "comments"}`
                    : "Comments"
                }
                title="Comments"
                onClick={() => setCommentsOpen((v) => !v)}
                className={cn(
                  "h-7 gap-1 rounded-md px-2 text-[12px] font-medium pointer-coarse:min-h-10",
                  commentsOpen
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <PikaIcon icon={ChatIcon} className="size-3.5" aria-hidden="true" />
                {openCommentCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums">{openCommentCount}</span>
                )}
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
                          icon={
                            linkCopyState === "copied"
                              ? CheckTickCircleIcon
                              : linkCopyState === "failed"
                                ? AlertCircleIcon
                                : LinkChainHorizontalIcon
                          }
                          className={cn(
                            "size-4 text-muted-foreground",
                            linkCopyState === "copied" && "text-success",
                            linkCopyState === "failed" && "text-destructive",
                          )}
                          aria-hidden="true"
                        />
                        <span>
                          {linkCopyState === "copied"
                            ? "Link copied"
                            : linkCopyState === "failed"
                              ? "Copy failed"
                              : "Copy link"}
                        </span>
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
                          icon={
                            contentsCopyState === "copied"
                              ? CheckTickCircleIcon
                              : contentsCopyState === "failed"
                                ? AlertCircleIcon
                                : ClipboardCheckIcon
                          }
                          className={cn(
                            "size-4 text-muted-foreground",
                            contentsCopyState === "copied" && "text-success",
                            contentsCopyState === "failed" && "text-destructive",
                          )}
                          aria-hidden="true"
                        />
                        <span>
                          {contentsCopyState === "copied"
                            ? "Contents copied"
                            : contentsCopyState === "failed"
                              ? "Copy failed"
                              : "Copy page contents"}
                        </span>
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

                  {matchesMenuSearch("comments", "discuss", "feedback", "annotation") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        setCommentsOpen((v) => !v);
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={ChatIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>{commentsOpen ? "Hide comments" : "Comments"}</span>
                      </span>
                      {openCommentCount > 0 && (
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {openCommentCount}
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

                  {matchesMenuSearch("history", "version", "snapshot", "restore", "backup") && (
                    <DropdownMenuItem
                      className="h-8 justify-between rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        setHistoryOpen(true);
                      }}
                    >
                      <span className="flex items-center gap-2.5">
                        <PikaIcon
                          icon={ClockIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Version history</span>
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
                          <DropdownMenuCheckboxItem
                            closeOnClick={false}
                            checked={pageStyle.smallText}
                            onCheckedChange={(checked) =>
                              applyPageStylePatch({ smallText: Boolean(checked) })
                            }
                            className="h-8 rounded-md px-1.5 pr-8 text-[13px]"
                          >
                            <span
                              aria-hidden="true"
                              className="inline-flex w-4 justify-center text-[11px] font-medium text-muted-foreground"
                            >
                              A↓
                            </span>
                            <span>Small text</span>
                          </DropdownMenuCheckboxItem>

                          <DropdownMenuCheckboxItem
                            closeOnClick={false}
                            checked={effectiveWidth === "wide"}
                            onCheckedChange={(checked) =>
                              applyPageStylePatch({ pageWidth: checked ? "wide" : "readable" })
                            }
                            className="h-8 rounded-md px-1.5 pr-8 text-[13px]"
                          >
                            <span
                              aria-hidden="true"
                              className="inline-flex w-4 justify-center text-[12px] text-muted-foreground"
                            >
                              ↔
                            </span>
                            <span>Full width</span>
                          </DropdownMenuCheckboxItem>

                          <DropdownMenuCheckboxItem
                            closeOnClick={false}
                            checked={propertiesOpen}
                            onCheckedChange={(checked) => setPropertiesOpen(Boolean(checked))}
                            className="h-8 rounded-md px-1.5 pr-8 text-[13px]"
                          >
                            <PikaIcon
                              icon={PaintBrushIcon}
                              className="size-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <span>Page properties</span>
                          </DropdownMenuCheckboxItem>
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

                  {/* Lock page toggle item */}
                  {matchesMenuSearch("lock", "read only", "unlock") && (
                    <DropdownMenuCheckboxItem
                      closeOnClick={false}
                      checked={isPageLocked}
                      onCheckedChange={(checked) =>
                        applyPageStylePatch({ locked: Boolean(checked) })
                      }
                      className="h-8 rounded-md px-2 pr-8 text-[13px]"
                    >
                      <PikaIcon
                        icon={isPageLocked ? LockCloseIcon : LockOpenIcon}
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>Lock page</span>
                    </DropdownMenuCheckboxItem>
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
                  <div className="flex flex-col gap-0.5 px-2 py-1 text-[11.5px] leading-snug text-muted-foreground">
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

      {/* Main Editor Canvas (with minimal floating block rail) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={scrollContainerRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {/* Full-bleed edge-to-edge cover banner (spans entire editor pane width) */}
            {viewMode !== "source" && coverDisplay && (
              <div
                className={cn(
                  "group/cover relative h-60 w-full shrink-0 overflow-hidden bg-surface sm:h-67 md:h-75",
                  repositionMode && coverDisplay.kind === "image" && "cursor-ns-resize touch-pan-x",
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
                    fetchPriority="high"
                    decoding="async"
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
                        aria-valuetext={`${effectiveCoverPosition}%`}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          dragPositionRef.current = next;
                          setDragPosition(next);
                          applyPageStylePatch({ coverPosition: next });
                        }}
                        className="min-h-6 w-24 cursor-pointer bg-transparent accent-white"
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
                      <PikaIcon
                        icon={DeleteDustbin01Icon}
                        className="size-3.5"
                        aria-hidden="true"
                      />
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
                        spellCheck
                        autoCorrect="on"
                        autoCapitalize="sentences"
                        onChange={(e) => handleTitleChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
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
                        className="h-auto min-h-[1.15em] w-full resize-none overflow-hidden bg-transparent font-heading text-[clamp(2.1rem,4vw,2.55rem)] leading-[1.15] font-bold tracking-tight text-foreground outline-none field-sizing-content placeholder:text-muted-foreground/38"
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
                      openSlashMenuRef={openSlashMenuRef}
                      insertLinksTextRef={insertLinksTextRef}
                      insertInlineDbRef={insertInlineDbRef}
                      activeCommentId={activeCommentId}
                      resolvedCommentIds={resolvedCommentIds}
                      onRequestAddComment={handleRequestAddComment}
                      onSelectCommentThread={handleSelectCommentThread}
                      unwrapCommentAnchorRef={unwrapCommentAnchorRef}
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
          {viewMode !== "source" && !commentsOpen && (
            <BlockTrackerRail
              scrollContainerRef={scrollContainerRef}
              editorRootRef={editorColumnRef}
              contentKey={file.path}
            />
          )}
        </div>

        <CommentsPanel
          open={commentsOpen}
          threads={commentThreads}
          activeThreadId={activeCommentId}
          pendingInline={pendingInlineComment}
          locked={isPageLocked}
          onClose={() => {
            if (pendingInlineComment) {
              unwrapCommentAnchorRef.current?.(pendingInlineComment.threadId);
              setPendingInlineComment(null);
            }
            setCommentsOpen(false);
          }}
          onClearPendingInline={handleClearPendingInline}
          onSelectThread={setActiveCommentId}
          onJumpToThread={handleJumpToCommentThread}
          onCreateThread={handleCreateCommentThread}
          onReply={handleReplyComment}
          onEditMessage={handleEditCommentMessage}
          onDeleteMessage={handleDeleteCommentMessage}
          onToggleResolve={handleToggleResolveComment}
          onDeleteThread={handleDeleteCommentThread}
        />
      </div>

      <VaultMultiLinkDialog
        open={multiLinkOpen}
        onOpenChange={setMultiLinkOpen}
        files={allFiles}
        currentFilePath={file.path}
        alreadyLinkedPaths={outgoingLinks.map((f) => f.path)}
        actionLabel="Insert Links"
        onConfirmLinks={handleConfirmMultiLinks}
      />

      {historyOpen && (
        <NoteHistoryDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          filePath={file.path}
          fileTitle={file.title}
          currentContent={rawSource}
          onRestoreContent={(restored) => {
            handleRawMarkdownChange(restored);
          }}
        />
      )}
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
