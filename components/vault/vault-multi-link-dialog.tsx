"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CheckTickCircleIcon,
  File02Icon,
  LayerThreeIcon,
  LinkChainHorizontalIcon,
  SearchIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import type { VaultFileRecord } from "@/lib/modus-vault";

interface VaultMultiLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: VaultFileRecord[];
  currentFilePath: string;
  alreadyLinkedPaths?: string[];
  actionLabel?: string;
  onConfirmLinks: (selectedFiles: VaultFileRecord[]) => void;
}

/**
 * Live-indexed multi-file link picker shared across Markdown notes and Excalidraw canvases.
 * Automatically reflects all vault notes and canvases without manual re-indexing.
 */
export function VaultMultiLinkDialog({
  open,
  onOpenChange,
  files,
  currentFilePath,
  alreadyLinkedPaths = [],
  actionLabel = "Insert Selected Links",
  onConfirmLinks,
}: VaultMultiLinkDialogProps) {
  const [query, setQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<"all" | "note" | "canvas">("all");
  const [selectedPaths, setSelectedPaths] = React.useState<Set<string>>(() => new Set());
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const alreadySet = React.useMemo(() => new Set(alreadyLinkedPaths), [alreadyLinkedPaths]);

  const candidates = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return files
      .filter((file) => file.path !== currentFilePath)
      .filter((file) => {
        const canvas = isCanvasFilePath(file.path);
        if (typeFilter === "canvas" && !canvas) return false;
        if (typeFilter === "note" && canvas) return false;
        if (!q) return true;
        return (
          file.title.toLowerCase().includes(q) ||
          file.path.toLowerCase().includes(q) ||
          file.folder.toLowerCase().includes(q)
        );
      });
  }, [files, currentFilePath, query, typeFilter]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery("");
      setTypeFilter("all");
      setSelectedPaths(new Set());
    }
    onOpenChange(nextOpen);
  };

  const togglePath = (filePath: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) {
        next.delete(filePath);
      } else {
        next.add(filePath);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    const picked = files.filter((file) => selectedPaths.has(file.path));
    if (picked.length > 0) {
      onConfirmLinks(picked);
    }
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent initialFocus={searchInputRef} className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={LinkChainHorizontalIcon} className="size-4" aria-hidden="true" />
            </span>
            <div>
              <DialogTitle className="font-heading text-base">
                Link Existing Notes &amp; Canvases
              </DialogTitle>
              <DialogDescription className="text-xs">
                Auto-indexed from this vault. Select one or multiple files to link at once.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <PikaIcon
                icon={SearchIcon}
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vault notes and canvases..."
                aria-label="Filter files to link"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <fieldset className="inline-flex shrink-0 items-center rounded-lg border border-border bg-surface p-0.5 text-xs">
              <legend className="sr-only">Filter file type</legend>
              {(
                [
                  { id: "all", label: "All" },
                  { id: "note", label: "Notes" },
                  { id: "canvas", label: "Canvas" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={typeFilter === tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`min-h-7 cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-9 ${
                    typeFilter === tab.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </fieldset>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-border bg-surface/40 p-1.5">
            {candidates.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                No matching pages or canvases found in this vault.
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {candidates.map((file) => {
                  const selected = selectedPaths.has(file.path);
                  const isCanvas = isCanvasFilePath(file.path);
                  const isLinked = alreadySet.has(file.path);
                  return (
                    <li key={file.path}>
                      <label
                        className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-within:ring-2 focus-within:ring-brand-purple ${
                          selected
                            ? "bg-brand-purple-soft/80 text-foreground ring-1 ring-brand-purple/35"
                            : "hover:bg-card"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => togglePath(file.path)}
                          className="sr-only"
                        />
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex size-6 shrink-0 items-center justify-center rounded-md border text-xs ${
                              isCanvas
                                ? "border-brand-purple/30 bg-brand-purple-soft text-brand-purple"
                                : "border-border bg-card text-muted-foreground"
                            }`}
                          >
                            <PikaIcon
                              icon={isCanvas ? LayerThreeIcon : File02Icon}
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-medium text-foreground">
                                {file.title}
                              </span>
                              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                {isCanvas ? "Canvas" : "Page"}
                              </span>
                              {isLinked && (
                                <span className="shrink-0 text-[10px] text-brand-purple">
                                  Linked
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {file.folder || "Vault root"}
                            </div>
                          </div>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            selected
                              ? "border-brand-purple bg-brand-purple text-brand-purple-foreground"
                              : "border-border bg-background"
                          }`}
                        >
                          {selected && <PikaIcon icon={CheckTickCircleIcon} className="size-3" />}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <output aria-live="polite">
              {selectedPaths.size} selected · {candidates.length} shown
            </output>
            {candidates.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedPaths(
                    selectedPaths.size === candidates.length
                      ? new Set()
                      : new Set(candidates.map((c) => c.path)),
                  )
                }
                className="min-h-7 cursor-pointer rounded px-1.5 font-medium text-brand-purple hover:underline focus-visible:outline-2 focus-visible:outline-brand-purple [@media(pointer:coarse)]:min-h-9"
              >
                {selectedPaths.size === candidates.length ? "Clear all" : "Select all"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedPaths.size === 0}
              onClick={handleConfirm}
              className="rounded-full bg-brand-purple px-4 text-brand-purple-foreground hover:bg-brand-purple/90"
            >
              {actionLabel} ({selectedPaths.size})
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
