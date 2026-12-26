"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { ClockIcon, DeleteDustbin01Icon, RefreshIcon } from "@pikaicons/core-free";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  deleteNoteVersionSnapshot,
  HISTORY_DISPLAY_DIR,
  listNoteVersions,
  readNoteVersionSnapshot,
  recordNoteVersionSnapshot,
  type NoteVersionEntry,
} from "@/lib/modus-vault";

interface NoteHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filePath: string;
  fileTitle: string;
  currentContent: string;
  onRestoreContent: (content: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function NoteHistoryDialog({
  open,
  onOpenChange,
  filePath,
  fileTitle,
  currentContent,
  onRestoreContent,
}: NoteHistoryDialogProps) {
  const [entries, setEntries] = React.useState<NoteVersionEntry[]>([]);
  const [diskAvailable, setDiskAvailable] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [selectedHash, setSelectedHash] = React.useState<string | null>(null);
  const [previewState, setPreviewState] = React.useState<{
    hash: string;
    content: string | null;
  } | null>(null);
  const previewContent =
    selectedHash && previewState?.hash === selectedHash ? previewState.content : null;
  const previewLoading = Boolean(open && selectedHash && previewState?.hash !== selectedHash);
  const [snapshotLabel, setSnapshotLabel] = React.useState("");
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const result = await listNoteVersions(filePath);
      setDiskAvailable(result.diskAvailable);
      setEntries(result.entries);
      setSelectedHash((prev) => {
        if (prev && result.entries.some((e) => e.hash === prev)) return prev;
        return result.entries[0]?.hash ?? null;
      });
    } finally {
      setLoading(false);
    }
  }, [filePath]);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void listNoteVersions(filePath).then((result) => {
      if (cancelled) return;
      setDiskAvailable(result.diskAvailable);
      setEntries(result.entries);
      setSelectedHash((prev) => {
        if (prev && result.entries.some((e) => e.hash === prev)) return prev;
        return result.entries[0]?.hash ?? null;
      });
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [filePath, open]);

  React.useEffect(() => {
    if (!open || !selectedHash) return;
    let cancelled = false;
    void readNoteVersionSnapshot(selectedHash).then((content) => {
      if (!cancelled) setPreviewState({ hash: selectedHash, content });
    });
    return () => {
      cancelled = true;
    };
  }, [open, selectedHash]);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    try {
      const saved = await recordNoteVersionSnapshot(filePath, currentContent, {
        manual: true,
        label: snapshotLabel,
      });
      if (!saved) {
        setStatusMessage(
          "Connect your local disk folder to save snapshots in .threadboard/history/.",
        );
        return;
      }
      setSnapshotLabel("");
      await loadHistory();
      setSelectedHash(saved.hash);
      setStatusMessage("Snapshot saved to .threadboard/history/.");
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Could not save snapshot.");
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async () => {
    if (previewContent === null) return;
    try {
      await recordNoteVersionSnapshot(filePath, currentContent, {
        manual: true,
        label: "Before restore",
      });
    } catch {
      // Non-fatal: still allow restoring the selected snapshot
    }
    onRestoreContent(previewContent);
    onOpenChange(false);
  };

  const handleDelete = async (hash: string) => {
    const next = await deleteNoteVersionSnapshot(filePath, hash);
    setEntries(next);
    if (selectedHash === hash) {
      setSelectedHash(next[0]?.hash ?? null);
    }
  };

  const selectedEntry = entries.find((e) => e.hash === selectedHash) ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <PikaIcon icon={ClockIcon} className="size-4 text-brand-purple" aria-hidden="true" />
            <DialogTitle className="truncate font-heading text-base">
              Version history — {fileTitle.trim() || "Untitled"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs">
            Deduplicated SHA-256 snapshots stored inside{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
              {HISTORY_DISPLAY_DIR}/
            </code>{" "}
            in your local vault (no IndexedDB bloat).
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => void handleSaveSnapshot(e)}
          className="flex flex-col gap-2 border-b border-border/70 bg-muted/20 px-5 py-3 sm:flex-row sm:items-center"
        >
          <Input
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder="Optional label (e.g. Before rewrite)"
            aria-label="Snapshot label"
            className="h-8 flex-1 text-xs"
            disabled={!diskAvailable || saving}
          />
          <Button type="submit" size="sm" disabled={!diskAvailable || saving}>
            {saving ? "Saving…" : "Save snapshot"}
          </Button>
        </form>

        {statusMessage && (
          <output className="block border-b border-border/60 bg-surface/60 px-5 py-2 text-xs text-muted-foreground">
            {statusMessage}
          </output>
        )}

        {!diskAvailable ? (
          <div className="px-5 py-10 text-center text-xs text-muted-foreground">
            Version history writes directly to{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono">{HISTORY_DISPLAY_DIR}/</code>{" "}
            inside your local vault folder. Reconnect disk access to browse or save snapshots.
          </div>
        ) : loading ? (
          <div className="px-5 py-10 text-center text-xs text-muted-foreground">
            Reading snapshots from {HISTORY_DISPLAY_DIR}/…
          </div>
        ) : entries.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-muted-foreground">
            No snapshots saved for this note yet. Click <strong>Save snapshot</strong> above, or
            keep editing — automatic snapshots save at most once per minute.
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border md:grid-cols-[16rem_1fr] md:divide-x md:divide-y-0">
            <div className="max-h-56 divide-y divide-border/70 overflow-y-auto md:max-h-none">
              {entries.map((entry) => {
                const active = entry.hash === selectedHash;
                return (
                  <div
                    key={`${entry.hash}-${entry.timestamp}`}
                    className={cn(
                      "flex items-start justify-between gap-2 px-4 py-2.5 transition-colors",
                      active ? "bg-brand-purple-soft/60" : "hover:bg-muted/40",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedHash(entry.hash)}
                      className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          {formatTimestamp(entry.timestamp)}
                        </span>
                        {entry.label && (
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            {entry.label}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground tabular-nums">
                        <span>{entry.wordCount} words</span>
                        <span>{formatBytes(entry.size)}</span>
                        <span className="font-mono text-[10px]">{entry.hash.slice(0, 8)}</span>
                      </div>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete snapshot from ${formatTimestamp(entry.timestamp)}`}
                      onClick={() => void handleDelete(entry.hash)}
                      className="shrink-0 hover:text-destructive"
                    >
                      <PikaIcon icon={DeleteDustbin01Icon} aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="flex min-h-0 flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2">
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  {selectedEntry
                    ? `${HISTORY_DISPLAY_DIR}/objects/${selectedEntry.hash.slice(0, 12)}….md`
                    : "Preview"}
                </span>
                <Button
                  type="button"
                  size="xs"
                  disabled={previewContent === null || previewLoading}
                  onClick={() => void handleRestore()}
                >
                  <PikaIcon icon={RefreshIcon} data-icon="inline-start" />
                  Restore version
                </Button>
              </div>
              <pre className="min-h-48 flex-1 overflow-auto bg-surface/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">
                {previewLoading
                  ? "Loading snapshot…"
                  : (previewContent ??
                    "Snapshot object not found in .threadboard/history/objects/.")}
              </pre>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
