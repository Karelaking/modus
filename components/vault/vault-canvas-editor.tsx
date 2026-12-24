"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckTickCircleIcon,
  DownloadBarDownIcon,
  File02Icon,
  LayerThreeIcon,
  LinkChainHorizontalIcon,
  MapIcon,
  RefreshIcon,
  StarIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { VaultMultiLinkDialog } from "@/components/vault/vault-multi-link-dialog";
import {
  isCanvasFilePath,
  parseCanvasMarkdown,
  serializeCanvasMarkdown,
  type VaultCanvasScene,
} from "@/lib/modus-canvas";
import { getBacklinksForFile, getOutgoingLinksForFile } from "@/lib/modus-graph";
import type { VaultFileRecord } from "@/lib/modus-vault";

const ExcalidrawSurface = dynamic(
  () => import("@/components/vault/excalidraw-surface").then((mod) => mod.ExcalidrawSurface),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[28rem] flex-col items-center justify-center gap-3 bg-surface/40 p-8 text-center">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-surface" />
        <div className="h-64 w-full max-w-2xl animate-pulse rounded-2xl bg-surface/70" />
      </div>
    ),
  },
);

export interface VaultCanvasEditorProps {
  file: VaultFileRecord;
  allFiles: VaultFileRecord[];
  saveState: "saved" | "saving" | "dirty" | "error";
  onRetrySave?: () => void;
  onChangeMarkdown: (nextMarkdown: string) => void;
  onTogglePin: () => void;
  onOpenWikiLink: (targetName: string) => void;
  onOpenGraphMap: () => void;
  onDownloadMarkdown: () => void;
  onCloseFile?: () => void;
}

/**
 * Excalidraw Infinite Canvas workspace backed by portable `.excalidraw.md` vault files
 * with bidirectional Vault Note/Canvas linking and live link cards.
 */
function VaultCanvasEditorSession({
  file,
  allFiles,
  saveState,
  onRetrySave,
  onChangeMarkdown,
  onTogglePin,
  onOpenWikiLink,
  onOpenGraphMap,
  onDownloadMarkdown,
  onCloseFile,
}: VaultCanvasEditorProps) {
  const [linkDialogOpen, setLinkDialogOpen] = React.useState(false);
  const insertLinksRef = React.useRef<((targets: VaultFileRecord[]) => void) | null>(null);
  const fileTitleRef = React.useRef(file.title);

  React.useEffect(() => {
    fileTitleRef.current = file.title;
  }, [file.title]);

  const [initialScene] = React.useState(() => parseCanvasMarkdown(file.content));
  const outgoingLinks = React.useMemo(
    () => getOutgoingLinksForFile(allFiles, file),
    [allFiles, file],
  );
  const backlinks = React.useMemo(
    () => getBacklinksForFile(allFiles, file.path),
    [allFiles, file.path],
  );

  const handleSceneChange = React.useCallback(
    (scene: VaultCanvasScene) => {
      const nextMd = serializeCanvasMarkdown(fileTitleRef.current, scene);
      onChangeMarkdown(nextMd);
    },
    [onChangeMarkdown],
  );

  const handleConfirmMultiLinks = React.useCallback((selectedFiles: VaultFileRecord[]) => {
    insertLinksRef.current?.(selectedFiles);
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-background">
      {/* Canvas Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 text-xs text-muted-foreground">
          {onCloseFile && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Back to Home"
              title="Close canvas (Back to Home)"
              onClick={onCloseFile}
              className="hidden size-7 shrink-0 rounded-md text-muted-foreground hover:text-foreground md:inline-flex"
            >
              <PikaIcon icon={ArrowLeftIcon} className="size-3.5" aria-hidden="true" />
            </Button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-purple-soft px-2 py-0.5 font-medium text-brand-purple">
            <PikaIcon icon={LayerThreeIcon} className="size-3.5" aria-hidden="true" />
            <span>Canvas</span>
          </span>
          <h1
            id="workspace-content"
            tabIndex={-1}
            className="truncate text-xs font-medium text-foreground outline-none"
          >
            {file.title}
          </h1>
          <span aria-hidden="true">·</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            {saveState === "saving" || saveState === "dirty" ? (
              <>
                <PikaIcon
                  icon={RefreshIcon}
                  className="size-3.5 animate-spin text-brand-purple motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span>Saving…</span>
              </>
            ) : saveState === "saved" ? (
              <>
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  className="size-3.5 text-brand-purple"
                  aria-hidden="true"
                />
                <span>Saved</span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1 text-destructive">
                <PikaIcon icon={AlertCircleIcon} className="size-3.5" aria-hidden="true" />
                <span>Save error</span>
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
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLinkDialogOpen(true)}
            className="h-8 gap-1.5 border-border bg-surface/70 px-2.5 text-xs text-foreground hover:border-brand-purple/40 hover:bg-brand-purple-soft hover:text-brand-purple [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              icon={LinkChainHorizontalIcon}
              data-icon="inline-start"
              className="size-3.5"
              aria-hidden="true"
            />
            <span>Link Files</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenGraphMap}
            className="h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10"
          >
            <PikaIcon
              icon={MapIcon}
              data-icon="inline-start"
              className="size-3.5 text-brand-purple"
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">Vault Map</span>
          </Button>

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
              icon={StarIcon}
              data-icon="inline-start"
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
        </div>
      </div>

      {/* Bidirectional Linked Files & Backlinks Strip */}
      {(outgoingLinks.length > 0 || backlinks.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 bg-surface/40 px-4 py-2 text-xs sm:px-6">
          {outgoingLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">On canvas</span>
              {outgoingLinks.map((target) => {
                const canvas = isCanvasFilePath(target.path);
                return (
                  <button
                    key={target.path}
                    type="button"
                    onClick={() => onOpenWikiLink(target.path)}
                    className="group/chip inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border/85 bg-card px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-brand-purple/45 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple motion-reduce:transition-none [@media(pointer:coarse)]:min-h-9"
                  >
                    <PikaIcon
                      icon={canvas ? LayerThreeIcon : File02Icon}
                      className="size-3.5 text-brand-purple"
                      aria-hidden="true"
                    />
                    <span className="max-w-40 truncate">{target.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {backlinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">Referenced by</span>
              {backlinks.map((source) => {
                const canvas = isCanvasFilePath(source.path);
                return (
                  <button
                    key={source.path}
                    type="button"
                    onClick={() => onOpenWikiLink(source.path)}
                    className="group/chip inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border/70 bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-brand-purple/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple motion-reduce:transition-none [@media(pointer:coarse)]:min-h-9"
                  >
                    <PikaIcon
                      icon={canvas ? LayerThreeIcon : File02Icon}
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    <span className="max-w-40 truncate">{source.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full-Height Excalidraw Infinite Canvas Surface */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <ExcalidrawSurface
          key={file.path}
          initialScene={initialScene}
          onSceneChange={handleSceneChange}
          onOpenLinkedTarget={onOpenWikiLink}
          insertLinksRef={insertLinksRef}
        />
      </div>

      <VaultMultiLinkDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        files={allFiles}
        currentFilePath={file.path}
        alreadyLinkedPaths={outgoingLinks.map((f) => f.path)}
        actionLabel="Place Linked Cards"
        onConfirmLinks={handleConfirmMultiLinks}
      />
    </div>
  );
}

export const VaultCanvasEditor = React.memo(function VaultCanvasEditor(
  props: VaultCanvasEditorProps,
) {
  return <VaultCanvasEditorSession key={props.file.path} {...props} />;
});
