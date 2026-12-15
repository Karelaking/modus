"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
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
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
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
  onCreateStandaloneNote,
}: VaultDatabaseViewProps) {
  const [doc, setDoc] = React.useState<ModusDatabaseDoc>(() =>
    parseDatabaseMarkdown(file.content, file.title),
  );
  const [sourceMode, setSourceMode] = React.useState(false);
  const [rawSource, setRawSource] = React.useState(file.content);

  const lastFilePathRef = React.useRef(file.path);

  React.useEffect(() => {
    if (lastFilePathRef.current !== file.path) {
      lastFilePathRef.current = file.path;
      setDoc(parseDatabaseMarkdown(file.content, file.title));
      setRawSource(file.content);
    }
  }, [file.content, file.path, file.title]);

  const commitDoc = React.useCallback(
    (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => {
      setDoc((prev) => {
        const next = updater(prev);
        const serialized = serializeDatabaseMarkdown(next);
        setRawSource(serialized);
        onChangeMarkdown(serialized);
        return next;
      });
    },
    [onChangeMarkdown],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Utility Bar */}
      <div className="sticky top-12 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md sm:px-6 md:top-0">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <PikaIcon
            icon={DatabaseIcon}
            className="size-3.5 shrink-0 text-brand-purple"
            aria-hidden="true"
          />
          {file.folder && (
            <span className="hidden truncate text-muted-foreground sm:inline">{file.folder} /</span>
          )}
          <h1 className="truncate text-xs font-medium text-foreground">{doc.title}</h1>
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
            onClick={() => setSourceMode((prev) => !prev)}
            className={`h-8 gap-1.5 px-2.5 text-xs ${sourceMode ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple" : ""}`}
          >
            <PikaIcon icon={CodeIcon} className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{sourceMode ? "Views" : ".db.md"}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={file.pinned ? "Unpin database" : "Pin database"}
            onClick={onTogglePin}
            className={file.pinned ? "text-brand-purple" : "text-muted-foreground"}
          >
            <PikaIcon icon={StarIcon} className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Download .db.md file"
            onClick={onDownloadMarkdown}
            className="text-muted-foreground"
          >
            <PikaIcon icon={DownloadBarDownIcon} className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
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
            />
          )}
        </div>
      </div>
    </div>
  );
}
