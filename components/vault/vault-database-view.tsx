"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckTickCircleIcon,
  CodeIcon,
  DatabaseIcon,
  DownloadBarDownIcon,
  RefreshIcon,
  StarIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { DatabaseWorkspace } from "@/components/vault/database-workspace";
import {
  type ModusDatabaseDoc,
  parseDatabaseMarkdown,
  serializeDatabaseMarkdown,
} from "@/lib/modus-db";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

export interface VaultDatabaseViewProps {
  file: VaultFileRecord;
  allFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  saveState: "saved" | "saving" | "dirty" | "error";
  onRetrySave?: () => void;
  onChangeMarkdown: (nextMarkdown: string) => void;
  onTogglePin: () => void;
  onOpenWikiLink: (target: string) => void;
  onDownloadMarkdown: () => void;
  onCloseFile?: () => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
}

export function VaultDatabaseView({
  file,
  allFiles,
  settings,
  saveState,
  onRetrySave,
  onChangeMarkdown,
  onTogglePin,
  onOpenWikiLink,
  onDownloadMarkdown,
  onCloseFile,
  onCreateStandaloneNote,
  onUpdateExternalFile,
}: VaultDatabaseViewProps) {
  const [doc, setDoc] = React.useState<ModusDatabaseDoc>(() =>
    parseDatabaseMarkdown(file.content, file.title),
  );
  const [sourceMode, setSourceMode] = React.useState(false);
  const [rawSource, setRawSource] = React.useState(file.content);

  const lastFilePathRef = React.useRef(file.path);

  const docRef = React.useRef(doc);
  React.useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  React.useEffect(() => {
    if (lastFilePathRef.current !== file.path) {
      lastFilePathRef.current = file.path;
      const parsed = parseDatabaseMarkdown(file.content, file.title);
      docRef.current = parsed;
      setDoc(parsed);
      setRawSource(file.content);
    }
  }, [file.content, file.path, file.title]);

  const commitDoc = React.useCallback(
    (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => {
      const next = updater(docRef.current);
      docRef.current = next;
      const serialized = serializeDatabaseMarkdown(next);
      setDoc(next);
      setRawSource(serialized);
      onChangeMarkdown(serialized);
    },
    [onChangeMarkdown],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Utility Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-background/95 px-4 py-2 backdrop-blur-md sm:px-6">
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
            icon={DatabaseIcon}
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
            {doc.title}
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
                  <button type="button" onClick={onRetrySave} className="underline">
                    Retry
                  </button>
                )}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={sourceMode}
            onClick={() => setSourceMode((prev) => !prev)}
            className={`h-8 gap-1.5 px-2.5 text-xs [@media(pointer:coarse)]:min-h-10 ${sourceMode ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple" : ""}`}
          >
            <PikaIcon icon={CodeIcon} className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{sourceMode ? "Views" : ".db.md"}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={file.pinned ? "Remove from Favorites" : "Add to Favorites"}
            aria-pressed={file.pinned}
            title={file.pinned ? "Remove from Favorites" : "Add to Favorites"}
            onClick={onTogglePin}
            className={`[@media(pointer:coarse)]:size-10 ${
              file.pinned ? "bg-brand-purple-soft text-brand-purple" : "text-muted-foreground"
            }`}
          >
            <PikaIcon icon={StarIcon} className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Download .db.md file"
            title="Download .db.md file"
            onClick={onDownloadMarkdown}
            className="text-muted-foreground [@media(pointer:coarse)]:size-10"
          >
            <PikaIcon icon={DownloadBarDownIcon} className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
          {sourceMode ? (
            <>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {doc.title}
              </h2>
              <textarea
                value={rawSource}
                onChange={(e) => {
                  const nextRaw = e.target.value;
                  setRawSource(nextRaw);
                  setDoc(parseDatabaseMarkdown(nextRaw, file.title));
                  onChangeMarkdown(nextRaw);
                }}
                aria-label="Raw .db.md Markdown source"
                className="min-h-[28rem] w-full rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:border-brand-purple"
              />
            </>
          ) : (
            <DatabaseWorkspace
              doc={doc}
              onChangeDoc={commitDoc}
              allFiles={allFiles}
              settings={settings}
              currentFilePath={file.path}
              variant="page"
              onOpenWikiLink={onOpenWikiLink}
              onCreateStandaloneNote={onCreateStandaloneNote}
              onUpdateExternalFile={onUpdateExternalFile}
            />
          )}
        </div>
      </div>
    </div>
  );
}
