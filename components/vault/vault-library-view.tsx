"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInWeeks,
  format,
  isValid,
  parseISO,
} from "date-fns";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FilterFunnelIcon,
  FilterHorizontalIcon,
  FolderIcon,
  LayerThreeIcon,
  PencilEditIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  ThreeDotsMenuHorizontalIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { VaultPageGlyph } from "@/components/vault/page-customization";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import { isDatabaseFilePath } from "@/lib/modus-db";
import { getVisiblePageTitle } from "@/lib/modus-routes";
import type { VaultFileRecord, VaultRecentEntry } from "@/lib/modus-vault";

export type LibraryTab = "recents" | "favorites" | "private" | `folder:${string}`;
export type LibrarySortKey = "visited" | "edited" | "title" | "location";
export type SortDirection = "ascending" | "descending";

interface VaultLibraryViewProps {
  mode: "home" | "library";
  files: VaultFileRecord[];
  folders: string[];
  recentEntries: VaultRecentEntry[];
  onOpenNote: (path: string) => void;
  onNewPage: (folder?: string) => void;
  onToggleFavorite: (file: VaultFileRecord) => void;
  onRenameMove: (file: VaultFileRecord) => void;
  onExportFile: (file: VaultFileRecord) => void;
  onDeleteNote: (file: VaultFileRecord) => void;
}

const textCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * Formats timestamps in concise Notion style (`4m ago`, `4h ago`, `3d ago`, `2w ago`, or `Oct 12`).
 */
export function formatNotionRelativeTime(iso: string): string {
  const date = parseISO(iso);
  if (!isValid(date)) return "—";
  const now = new Date();
  const min = Math.max(0, differenceInMinutes(now, date));
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = differenceInHours(now, date);
  if (hr < 24) return `${hr}h ago`;
  const days = differenceInDays(now, date);
  if (days < 7) return `${days}d ago`;
  const weeks = differenceInWeeks(now, date);
  if (weeks < 5) return `${weeks}w ago`;
  return format(date, "MMM d");
}

function getFolderDisplayName(folder: string): string {
  if (!folder) return "Vault root";
  const segments = folder.split("/");
  return segments[segments.length - 1] || folder;
}

/**
 * Clean Notion-style Library & Home workspace table with Favorites, Vault root, and folder tabs.
 */
export function VaultLibraryView({
  mode,
  files,
  folders,
  recentEntries,
  onOpenNote,
  onNewPage,
  onToggleFavorite,
  onRenameMove,
  onExportFile,
  onDeleteNote,
}: VaultLibraryViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTab = searchParams.get("tab");
  const queryFolder = searchParams.get("folder");
  const querySearch = searchParams.get("q") ?? "";
  const querySort = searchParams.get("sort");
  const queryDir = searchParams.get("dir");

  const activeTab: LibraryTab = React.useMemo(() => {
    if (queryTab === "favorites" || queryTab === "private") return queryTab;
    if (queryTab?.startsWith("folder:")) return queryTab as LibraryTab;
    return "recents";
  }, [queryTab]);
  const folderScope = queryFolder ?? "ALL";
  const sortKey: LibrarySortKey =
    querySort === "title" || querySort === "location" || querySort === "edited"
      ? querySort
      : "visited";
  const sortDir: SortDirection = queryDir === "ascending" ? "ascending" : "descending";

  const [searchVisible, setSearchVisible] = React.useState(querySearch.length > 0);
  const searchOpen = searchVisible || querySearch.length > 0;
  const [sortStatus, setSortStatus] = React.useState("");
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!searchVisible) return;
    const id = window.requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [searchVisible]);

  const updateQuery = React.useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "" || value === "recents" || value === "ALL") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      const query = params.toString();
      router.replace(query ? `?${query}` : "?", { scroll: false });
    },
    [router, searchParams],
  );

  const visitedMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of recentEntries) {
      map.set(entry.path, entry.updatedAt);
    }
    return map;
  }, [recentEntries]);

  const enrichedFiles = React.useMemo(() => {
    return files.map((file) => ({
      ...file,
      visitedAt: visitedMap.get(file.path) ?? file.updatedAt,
      locationLabel: file.folder ? getFolderDisplayName(file.folder) : "Vault root",
    }));
  }, [files, visitedMap]);

  const recentCards = React.useMemo(() => {
    return enrichedFiles
      .toSorted((a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime())
      .slice(0, 4);
  }, [enrichedFiles]);

  const quickFolders = React.useMemo(() => folders.slice(0, 3), [folders]);

  const filteredRows = React.useMemo(() => {
    const q = querySearch.trim().toLowerCase();

    const list = enrichedFiles.filter((file) => {
      if (activeTab === "favorites" && !file.pinned) return false;
      if (activeTab === "private" && file.folder !== "") return false;
      if (activeTab.startsWith("folder:")) {
        const targetFolder = activeTab.slice("folder:".length);
        if (file.folder !== targetFolder && !file.folder.startsWith(`${targetFolder}/`)) {
          return false;
        }
      }

      if (folderScope === "PRIVATE" && file.folder !== "") return false;
      if (folderScope !== "ALL" && folderScope !== "PRIVATE") {
        if (file.folder !== folderScope && !file.folder.startsWith(`${folderScope}/`)) {
          return false;
        }
      }

      if (!q) return true;
      return (
        file.title.toLowerCase().includes(q) ||
        file.locationLabel.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q)
      );
    });

    const factor = sortDir === "ascending" ? 1 : -1;
    list.sort((a, b) => {
      if (sortKey === "title") {
        return factor * textCollator.compare(a.title, b.title);
      }
      if (sortKey === "location") {
        return factor * textCollator.compare(a.locationLabel, b.locationLabel);
      }
      if (sortKey === "edited") {
        return factor * (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
      }
      return factor * (new Date(a.visitedAt).getTime() - new Date(b.visitedAt).getTime());
    });

    return list;
  }, [activeTab, enrichedFiles, folderScope, querySearch, sortDir, sortKey]);

  const handleColumnSort = (key: LibrarySortKey, label: string) => {
    const nextDir: SortDirection =
      sortKey === key
        ? sortDir === "ascending"
          ? "descending"
          : "ascending"
        : key === "title" || key === "location"
          ? "ascending"
          : "descending";
    updateQuery({
      sort: key === "visited" ? null : key,
      dir: nextDir === "ascending" ? "ascending" : null,
    });
    setSortStatus(`Sorted by ${label}, ${nextDir}`);
  };

  const toggleSearch = () => {
    if (searchOpen) {
      setSearchVisible(false);
      updateQuery({ q: null });
    } else {
      setSearchVisible(true);
    }
  };

  const defaultFolderForNewPage = activeTab.startsWith("folder:")
    ? activeTab.slice("folder:".length)
    : folderScope !== "ALL" && folderScope !== "PRIVATE"
      ? folderScope
      : "";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:gap-7 sm:px-10 sm:py-10">
      {/* Clean Notion Header */}
      <header className="flex items-center justify-between gap-4">
        <h1
          id="workspace-content"
          tabIndex={-1}
          className="font-sans text-2xl font-semibold tracking-[-0.02em] text-foreground outline-none sm:text-[28px]"
        >
          {mode === "home" ? "Home" : "Library"}
        </h1>
        <Button
          type="button"
          onClick={() => onNewPage(defaultFolderForNewPage)}
          className="h-9 gap-1.5 rounded-lg bg-brand-purple px-3.5 text-sm font-medium text-brand-purple-foreground shadow-xs hover:bg-brand-purple/90"
        >
          <PikaIcon
            data-icon="inline-start"
            icon={PlusIcon}
            className="size-4"
            aria-hidden="true"
          />
          <span>New page</span>
        </Button>
      </header>

      {/* Calm Home Quick Access Shelf (no paths or dense stats) */}
      {mode === "home" && recentCards.length > 0 && (
        <section aria-labelledby="home-recent-heading" className="flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <PikaIcon icon={ClockIcon} className="size-3.5" aria-hidden="true" />
            <h2 id="home-recent-heading">Recently visited</h2>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2.5 sm:gap-3">
            {recentCards.map((file) => (
              <button
                key={`recent:${file.path}`}
                type="button"
                onClick={() => onOpenNote(file.path)}
                aria-label={`Open ${getVisiblePageTitle(file.title)} — ${
                  isCanvasFilePath(file.path) ? "canvas" : "Markdown page"
                } in ${file.locationLabel}, visited ${formatNotionRelativeTime(file.visitedAt)}`}
                className="group flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border border-border/80 bg-card/90 p-3.5 text-left transition-[border-color,background-color] hover:border-brand-purple/40 hover:bg-surface/75 focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-surface text-foreground">
                    <VaultPageGlyph
                      icon={file.icon}
                      className="text-base"
                      fallback={
                        <PikaIcon
                          icon={
                            isCanvasFilePath(file.path)
                              ? LayerThreeIcon
                              : isDatabaseFilePath(file.path)
                                ? DatabaseIcon
                                : file.pinned
                                  ? StarIcon
                                  : File02Icon
                          }
                          className={`size-3.5 ${
                            isCanvasFilePath(file.path) ||
                            isDatabaseFilePath(file.path) ||
                            file.pinned
                              ? "text-brand-purple"
                              : "text-muted-foreground"
                          }`}
                          aria-hidden="true"
                        />
                      }
                    />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isCanvasFilePath(file.path) && (
                      <span className="rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-purple">
                        Canvas
                      </span>
                    )}
                    {isDatabaseFilePath(file.path) && (
                      <span className="rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-purple">
                        Database
                      </span>
                    )}
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {formatNotionRelativeTime(file.visitedAt)}
                    </span>
                  </div>
                </div>
                <span className="truncate text-sm font-medium text-foreground group-hover:text-brand-purple">
                  {getVisiblePageTitle(file.title)}
                </span>
                <span className="inline-flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                  <PikaIcon icon={FolderIcon} className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{file.locationLabel}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Notion Library Filter Tabs + Clean Icon Controls */}
      <section aria-labelledby="library-table-heading" className="flex flex-col gap-2">
        <h2 id="library-table-heading" className="sr-only">
          {mode === "home" ? "Home pages library" : "Vault pages library"}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5">
            <legend className="sr-only">Library sections</legend>
            {(
              [
                { id: "recents" as const, label: "Recents", icon: ClockIcon },
                { id: "favorites" as const, label: "Favorites", icon: StarIcon },
                { id: "private" as const, label: "Vault root", icon: FolderIcon },
                ...quickFolders.map((folder) => ({
                  id: `folder:${folder}` as const,
                  label: getFolderDisplayName(folder),
                  icon: FolderIcon,
                })),
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateQuery({ tab: tab.id })}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 pointer-coarse:min-h-10 ${
                    isSelected
                      ? "border-border/80 bg-surface text-foreground shadow-xs"
                      : "border-transparent text-muted-foreground hover:bg-surface/60 hover:text-foreground"
                  }`}
                >
                  <PikaIcon
                    icon={tab.icon}
                    className={`size-3.5 shrink-0 ${
                      isSelected && tab.id === "favorites" ? "text-brand-purple" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </fieldset>

          {/* Right Toolbar Icons: Folder Filter, Inline Search, Sort */}
          <div className="flex shrink-0 items-center gap-1">
            {searchOpen && (
              <search className="relative flex items-center">
                <Input
                  ref={searchInputRef}
                  type="search"
                  name="libraryFilter"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  value={querySearch}
                  onChange={(e) => updateQuery({ q: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchVisible(false);
                      updateQuery({ q: null });
                    }
                  }}
                  placeholder="Filter pages..."
                  aria-label="Filter pages by title, folder, or text"
                  className="h-7 w-40 rounded-md border-border/75 bg-surface/70 px-2.5 text-xs shadow-none focus-visible:border-brand-purple/50 pointer-coarse:min-h-10"
                />
              </search>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Filter by location"
                title="Filter by location"
                className={`inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10 ${
                  folderScope !== "ALL" ? "bg-brand-purple-soft text-brand-purple" : ""
                }`}
              >
                <PikaIcon icon={FilterFunnelIcon} className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => updateQuery({ folder: null })}>
                  <span className="flex-1">All locations</span>
                  {folderScope === "ALL" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      ✓
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => updateQuery({ folder: "PRIVATE" })}>
                  <PikaIcon icon={FolderIcon} className="size-3.5" aria-hidden="true" />
                  <span className="flex-1">Vault root</span>
                  {folderScope === "PRIVATE" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      ✓
                    </span>
                  )}
                </DropdownMenuItem>
                {folders.length > 0 && <DropdownMenuSeparator />}
                {folders.map((folder) => (
                  <DropdownMenuItem key={folder} onClick={() => updateQuery({ folder })}>
                    <PikaIcon icon={FolderIcon} className="size-3.5" aria-hidden="true" />
                    <span className="flex-1 truncate">{folder}</span>
                    {folderScope === folder && (
                      <span aria-hidden="true" className="text-brand-purple">
                        ✓
                      </span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Search pages"
              aria-pressed={searchOpen}
              onClick={toggleSearch}
              className={`min-h-7 min-w-7 rounded-md text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10 ${
                searchOpen ? "bg-surface text-foreground" : ""
              }`}
            >
              <PikaIcon
                data-icon="inline-start"
                icon={SearchIcon}
                className="size-3.5"
                aria-hidden="true"
              />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Sort pages"
                title="Sort"
                className="inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
              >
                <PikaIcon icon={FilterHorizontalIcon} className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => handleColumnSort("visited", "Last visited")}>
                  <span className="flex-1">Last visited</span>
                  {sortKey === "visited" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      {sortDir === "ascending" ? "↑" : "↓"}
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleColumnSort("edited", "Last edited")}>
                  <span className="flex-1">Last edited</span>
                  {sortKey === "edited" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      {sortDir === "ascending" ? "↑" : "↓"}
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleColumnSort("title", "Page name")}>
                  <span className="flex-1">Page name (A–Z)</span>
                  {sortKey === "title" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      {sortDir === "ascending" ? "↑" : "↓"}
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleColumnSort("location", "Location")}>
                  <span className="flex-1">Location</span>
                  {sortKey === "location" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      {sortDir === "ascending" ? "↑" : "↓"}
                    </span>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Accessible Status Announcement for Sort Updates */}
        <output aria-live="polite" className="sr-only">
          {sortStatus}
        </output>

        {filteredRows.length === 0 ? (
          <div className="mt-2 flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border/80 bg-surface/35 px-6 py-14 text-center">
            <PikaIcon
              icon={activeTab === "favorites" ? StarIcon : File02Icon}
              className="size-6 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-foreground">
              {activeTab === "favorites"
                ? "No favorite pages yet"
                : querySearch || folderScope !== "ALL"
                  ? "No matching pages"
                  : "No pages in this section"}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              {activeTab === "favorites"
                ? "Click the star icon on any page row to pin it to Favorites."
                : "Create a new page or clear your active filter to see all pages."}
            </p>
            {(querySearch || folderScope !== "ALL") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchVisible(false);
                  updateQuery({ q: null, folder: null });
                }}
                className="mt-1 h-7 text-xs"
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/70 bg-card/60">
            <table className="w-full min-w-160 border-separate border-spacing-0 text-left text-sm">
              <caption className="sr-only">
                {mode === "home" ? " Home pages library" : " Vault pages library"}. Select a column
                header to sort. Showing {filteredRows.length} of {enrichedFiles.length} pages.
              </caption>
              <thead>
                <tr className="border-b border-border/70 text-xs font-medium text-muted-foreground [&>th]:border-b [&>th]:border-border/70 [&>th]:bg-surface/60 [&>th]:px-3 [&>th]:py-2.5">
                  <th
                    scope="col"
                    aria-sort={
                      sortKey === "title" ? sortDir : sortKey === "visited" ? "none" : "none"
                    }
                    className="w-[38%] min-w-56 font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("title", "Page name")}
                      className="inline-flex min-h-6 w-full cursor-pointer items-center gap-1.5 rounded text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
                    >
                      <PikaIcon
                        icon={File02Icon}
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Page name</span>
                      {sortKey === "title" && (
                        <PikaIcon
                          icon={sortDir === "ascending" ? ChevronUpIcon : ChevronDownIcon}
                          className="size-3 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </th>

                  <th
                    scope="col"
                    aria-sort={sortKey === "location" ? sortDir : "none"}
                    className="w-[20%] min-w-32 font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("location", "Location")}
                      className="inline-flex min-h-6 w-full cursor-pointer items-center gap-1.5 rounded text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
                    >
                      <PikaIcon
                        icon={FolderIcon}
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Location</span>
                      {sortKey === "location" && (
                        <PikaIcon
                          icon={sortDir === "ascending" ? ChevronUpIcon : ChevronDownIcon}
                          className="size-3 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </th>

                  <th
                    scope="col"
                    aria-sort={sortKey === "edited" ? sortDir : "none"}
                    className="w-[19%] min-w-32 font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("edited", "Last edited")}
                      className="inline-flex min-h-6 w-full cursor-pointer items-center gap-1.5 rounded text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
                    >
                      <PikaIcon icon={ClockIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Last edited</span>
                      {sortKey === "edited" && (
                        <PikaIcon
                          icon={sortDir === "ascending" ? ChevronUpIcon : ChevronDownIcon}
                          className="size-3 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </th>

                  <th
                    scope="col"
                    aria-sort={sortKey === "visited" ? sortDir : "none"}
                    className="w-[17%] min-w-32 font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => handleColumnSort("visited", "Last visited")}
                      className="inline-flex min-h-6 w-full cursor-pointer items-center gap-1.5 rounded text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
                    >
                      <PikaIcon icon={ClockIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Last visited</span>
                      {sortKey === "visited" && (
                        <PikaIcon
                          icon={sortDir === "ascending" ? ChevronUpIcon : ChevronDownIcon}
                          className="size-3 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </th>

                  <th scope="col" className="w-20 min-w-20 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((file) => (
                  <tr
                    key={file.path}
                    className="modus-db-row group border-b border-border/50 transition-colors [&>td]:border-b [&>td]:border-border/50 [&>td]:px-3 [&>td]:py-2.5 [&>td]:align-middle hover:bg-surface/65 focus-within:bg-surface/75"
                  >
                    {/* Page Name Cell */}
                    <td>
                      <button
                        type="button"
                        onClick={() => onOpenNote(file.path)}
                        className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded py-0.5 text-left focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 pointer-coarse:min-h-10"
                      >
                        <VaultPageGlyph
                          icon={file.icon}
                          className="size-4 text-sm"
                          fallback={
                            <PikaIcon
                              icon={
                                isCanvasFilePath(file.path)
                                  ? LayerThreeIcon
                                  : isDatabaseFilePath(file.path)
                                    ? DatabaseIcon
                                    : file.pinned
                                      ? StarIcon
                                      : File02Icon
                              }
                              className={`size-4 shrink-0 ${
                                isCanvasFilePath(file.path) ||
                                isDatabaseFilePath(file.path) ||
                                file.pinned
                                  ? "text-brand-purple"
                                  : "text-muted-foreground group-hover:text-foreground"
                              }`}
                              aria-hidden="true"
                            />
                          }
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium text-foreground group-hover:text-brand-purple">
                            {getVisiblePageTitle(file.title)}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            isCanvasFilePath(file.path) || isDatabaseFilePath(file.path)
                              ? "bg-brand-purple-soft font-mono text-brand-purple"
                              : file.pinned
                                ? "bg-warning/15 text-warning-foreground"
                                : "bg-surface text-muted-foreground"
                          }`}
                        >
                          {isCanvasFilePath(file.path)
                            ? "Canvas"
                            : isDatabaseFilePath(file.path)
                              ? "Database"
                              : file.pinned
                                ? "Pinned"
                                : "Markdown"}
                        </span>
                      </button>
                    </td>

                    {/* Location Cell (Vault root or Folder Name) */}
                    <td className="text-xs text-muted-foreground">
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate">
                        <PikaIcon
                          icon={FolderIcon}
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="truncate">{file.locationLabel}</span>
                      </span>
                    </td>

                    {/* Last Edited Time */}
                    <td className="text-xs text-muted-foreground">
                      <time
                        dateTime={file.updatedAt}
                        title={new Date(file.updatedAt).toLocaleString()}
                        className="tabular-nums whitespace-nowrap"
                      >
                        {formatNotionRelativeTime(file.updatedAt)}
                      </time>
                    </td>

                    {/* Last Visited Time */}
                    <td className="text-xs text-muted-foreground">
                      <time
                        dateTime={file.visitedAt}
                        title={new Date(file.visitedAt).toLocaleString()}
                        className="tabular-nums whitespace-nowrap"
                      >
                        {formatNotionRelativeTime(file.visitedAt)}
                      </time>
                    </td>

                    {/* Quick Favorite + Row Menu */}
                    <td className="text-right">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          aria-pressed={file.pinned}
                          aria-label={
                            file.pinned
                              ? `Remove ${getVisiblePageTitle(file.title)} from Favorites`
                              : `Add ${getVisiblePageTitle(file.title)} to Favorites`
                          }
                          onClick={() => onToggleFavorite(file)}
                          className={`inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10 ${
                            file.pinned
                              ? "text-brand-purple opacity-100 hover:bg-brand-purple-soft"
                              : "text-muted-foreground [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 hover:bg-surface hover:text-foreground"
                          }`}
                        >
                          <PikaIcon icon={StarIcon} className="size-3.5" aria-hidden="true" />
                        </button>

                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Actions for ${getVisiblePageTitle(file.title)}`}
                            className="inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground [@media(hover:hover)]:opacity-0 transition-opacity [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 hover:bg-surface hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                          >
                            <PikaIcon
                              icon={ThreeDotsMenuHorizontalIcon}
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => onToggleFavorite(file)}>
                              <PikaIcon icon={StarIcon} className="size-3.5" aria-hidden="true" />
                              <span>
                                {file.pinned ? "Remove from Favorites" : "Add to Favorites"}
                              </span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onRenameMove(file)}>
                              <PikaIcon
                                icon={PencilEditIcon}
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Rename / Move</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onExportFile(file)}>
                              <PikaIcon
                                icon={DownloadBarDownIcon}
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Export Markdown</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => onDeleteNote(file)}
                            >
                              <PikaIcon
                                icon={DeleteDustbin01Icon}
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Delete page</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
