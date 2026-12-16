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
  DownloadBarDownIcon,
  EyeOnIcon,
  File02Icon,
  LayerThreeIcon,
  LayoutGridStackLeftIcon,
  LinkChainHorizontalIcon,
  PlusIcon,
  RefreshIcon,
  StarIcon,
  ThreeDotsMenuVerticalIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { VaultMultiLinkDialog } from "@/components/vault/vault-multi-link-dialog";
import {
  type DocumentStats,
  extractDocumentStats,
  parseMarkdownToDocument,
} from "@/lib/markdown-blocks";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import { DB_VIEW_LABELS, type DbViewType } from "@/lib/modus-db";
import { getBacklinksForFile } from "@/lib/modus-graph";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

const BlockNoteSurface = dynamic(
  () => import("@/components/vault/blocknote-surface").then((mod) => mod.BlockNoteSurface),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[26rem] flex-col gap-3 px-8 py-6">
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
                  className={`min-h-8 w-full cursor-pointer truncate rounded px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-10 ${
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
                className="min-h-7 cursor-pointer rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-brand-purple transition-colors hover:border-brand-purple/50 focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-9"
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
                className="flex min-h-8 w-full cursor-pointer items-center gap-1.5 rounded-md border border-border/70 bg-card/80 px-2 py-1 text-left text-xs text-foreground transition-colors hover:border-brand-purple/45 focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-10"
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

function splitFrontmatter(raw: string): { frontmatter: string; body: string } {
  const match = raw.match(/^(---\r?\n[\s\S]*?\r?\n---\r?\n?)/);
  if (!match) return { frontmatter: "", body: raw };
  const frontmatter = match[1];
  const body = raw.slice(frontmatter.length).replace(/^\r?\n/, "");
  return { frontmatter, body };
}

function combineFrontmatterAndBody(frontmatter: string, body: string): string {
  if (!frontmatter) return body;
  const cleanFm = frontmatter.endsWith("\n") ? frontmatter : `${frontmatter}\n`;
  return body ? `${cleanFm}\n${body}` : cleanFm;
}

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
  const initialSplit = React.useMemo(() => splitFrontmatter(file.content), [file.content]);
  const [frontmatter, setFrontmatter] = React.useState(initialSplit.frontmatter);
  const [bodyDraft, setBodyDraft] = React.useState(initialSplit.body);
  const [rawSource, setRawSource] = React.useState(file.content);
  const [externalRevision, setExternalRevision] = React.useState(0);
  const [viewMode, setViewMode] = React.useState<"blocks" | "split" | "source">("blocks");
  const [multiLinkOpen, setMultiLinkOpen] = React.useState(false);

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
    const nextSplit = splitFrontmatter(nextRaw);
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
    const full = combineFrontmatterAndBody(frontmatterRef.current, nextBody);
    setRawSource(full);
    onChangeMarkdownRef.current(full);
  }, []);

  const containerWidthClass = settings.editorWidth === "wide" ? "max-w-5xl" : "max-w-3xl";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Sticky Document Top Utility Toolbar */}
      <div className="sticky top-12 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md sm:px-6 md:top-0">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {onCloseFile && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Back to Home"
              title="Close file (Back to Home)"
              onClick={onCloseFile}
              className="hidden size-7 shrink-0 rounded-md text-muted-foreground hover:text-foreground md:inline-flex"
            >
              <PikaIcon icon={ArrowLeftIcon} className="size-3.5" aria-hidden="true" />
            </Button>
          )}
          <PikaIcon
            icon={File02Icon}
            className="size-3.5 shrink-0 text-brand-purple"
            aria-hidden="true"
          />
          {file.folder && (
            <span className="hidden truncate text-muted-foreground sm:inline">{file.folder} /</span>
          )}
          <h1
            id="workspace-content"
            tabIndex={-1}
            className="truncate text-xs font-medium text-foreground outline-none"
          >
            {file.title}
          </h1>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {saveState === "saved" && (
              <>
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  className="size-3 text-success"
                  aria-hidden="true"
                />
                <span>Saved</span>
              </>
            )}
            {saveState === "saving" && (
              <>
                <PikaIcon
                  icon={RefreshIcon}
                  className="size-3 animate-spin text-brand-purple"
                  aria-hidden="true"
                />
                <span>Saving...</span>
              </>
            )}
            {saveState === "dirty" && <span>Unsaved</span>}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1 text-destructive">
                <PikaIcon icon={AlertCircleIcon} className="size-3" aria-hidden="true" />
                <span>Save failed</span>
                {onRetrySave && (
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="ml-1 min-h-6 cursor-pointer rounded px-1 underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    Retry
                  </button>
                )}
              </span>
            )}
          </span>
          {settings.showWordCount && (
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <span aria-hidden="true">·</span>
              <span>{stats.blockCount} blocks</span>
              <span aria-hidden="true">·</span>
              <span>{stats.wordCount} words</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* View Mode Segmented Switch */}
          <fieldset className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-xs">
            <legend className="sr-only">Editor view mode</legend>
            {(
              [
                { id: "blocks", label: "Blocks", icon: EyeOnIcon },
                { id: "split", label: "Split", icon: File02Icon },
                { id: "source", label: ".md", icon: CodeIcon },
              ] as const
            ).map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-9 ${
                    active
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <PikaIcon icon={tab.icon} className="size-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </fieldset>

          {viewMode !== "source" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Insert block"
              onClick={() => openSlashMenuRef.current?.()}
              className="h-8 gap-1.5 border-border bg-surface/70 px-2.5 text-xs text-foreground hover:border-brand-purple/40 hover:bg-brand-purple-soft hover:text-brand-purple [@media(pointer:coarse)]:min-h-10"
            >
              <PikaIcon
                icon={PlusIcon}
                data-icon="inline-start"
                className="size-3.5"
                aria-hidden="true"
              />
              <span className="sr-only sm:not-sr-only">Insert</span>
              <kbd
                aria-hidden="true"
                className="rounded border border-border/80 bg-card px-1 py-0.5 font-mono text-[10px] text-muted-foreground"
              >
                /
              </kbd>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMultiLinkOpen(true)}
            title="Link multiple existing notes or canvases"
            className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              icon={LinkChainHorizontalIcon}
              data-icon="inline-start"
              className="size-3.5 text-brand-purple"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">Link</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenOrCreateCanvas(file)}
            title="Open or create an Excalidraw infinite canvas linked with this page"
            className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              icon={LayerThreeIcon}
              data-icon="inline-start"
              className="size-3.5 text-brand-purple"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">Canvas</span>
          </Button>

          {viewMode !== "source" && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title="Embed an inline Notion-style database inside this Markdown file"
                    className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
                  />
                }
              >
                <PikaIcon
                  icon={DatabaseIcon}
                  data-icon="inline-start"
                  className="size-3.5 text-brand-purple"
                  aria-hidden="true"
                />
                <span className="sr-only sm:not-sr-only">Database</span>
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

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={file.pinned}
            onClick={onTogglePin}
            className={`h-8 gap-1.5 text-xs [@media(pointer:coarse)]:min-h-10 ${
              file.pinned ? "bg-brand-purple-soft text-brand-purple" : "text-muted-foreground"
            }`}
          >
            <PikaIcon
              data-icon="inline-start"
              icon={StarIcon}
              className="size-3.5"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">{file.pinned ? "Favorited" : "Favorite"}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDownloadMarkdown}
            className="h-8 gap-1.5 text-xs text-muted-foreground [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              icon={DownloadBarDownIcon}
              data-icon="inline-start"
              className="size-3.5"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">Export</span>
          </Button>

          {settings.showOutline && viewMode !== "source" && (
            <Sheet>
              <SheetTrigger
                aria-label="Outline and linked notes"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple xl:hidden [@media(pointer:coarse)]:min-h-10"
              >
                <PikaIcon icon={LayoutGridStackLeftIcon} className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Outline</span>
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

      {/* Main Editor Canvas + Sticky Right Outline Sidebar (only editor column scrolls) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-8 sm:px-6 sm:py-10">
          <div className={`mx-auto w-full ${containerWidthClass}`}>
            {frontmatter && viewMode !== "source" && (
              <div className="mx-6 mb-4 flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-surface/65 px-3 py-2 font-mono text-xs text-muted-foreground sm:mx-11">
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-brand-purple">frontmatter</span> ·{" "}
                  {frontmatter
                    .replace(/^---|---$/g, "")
                    .trim()
                    .replace(/\r?\n/g, " · ")}
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode("source")}
                  className="min-h-6 shrink-0 cursor-pointer rounded px-1 font-sans text-xs font-medium text-brand-purple hover:underline focus-visible:outline-2 focus-visible:outline-brand-purple"
                >
                  Edit in .md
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
                  fontStyle={settings.fontStyle}
                  fontSize={settings.fontSize}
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
                <div className="mx-4 flex flex-col gap-2 rounded-xl border border-border bg-surface/65 p-4 sm:mx-0">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground">
                      Raw Markdown (.md)
                    </span>
                    <span>Two-way synced with BlockNote</span>
                  </div>
                  <textarea
                    value={rawSource}
                    aria-label="Raw Markdown source editor"
                    onChange={(e) => handleRawMarkdownChange(e.target.value)}
                    rows={22}
                    className="min-h-[26rem] w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand-purple sm:text-[13px]"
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
