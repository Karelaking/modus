"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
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
import { isCanvasFilePath } from "@/lib/modus-canvas";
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
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "—";
  const diffMs = Math.max(0, Date.now() - ts);
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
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
  const [activeTab, setActiveTab] = React.useState<LibraryTab>("recents");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [folderScope, setFolderScope] = React.useState<string>("ALL");
  const [sortKey, setSortKey] = React.useState<LibrarySortKey>("visited");
  const [sortDir, setSortDir] = React.useState<SortDirection>("descending");
  const [sortStatus, setSortStatus] = React.useState("");
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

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
    const q = searchQuery.trim().toLowerCase();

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
  }, [activeTab, enrichedFiles, folderScope, searchQuery, sortDir, sortKey]);

  const handleColumnSort = (key: LibrarySortKey, label: string) => {
    const nextDir: SortDirection =
      sortKey === key
        ? sortDir === "ascending"
          ? "descending"
          : "ascending"
        : key === "title" || key === "location"
          ? "ascending"
          : "descending";
    setSortKey(key);
    setSortDir(nextDir);
    setSortStatus(`Sorted by ${label}, ${nextDir}`);
  };

  const toggleSearch = () => {
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        setSearchQuery("");
      }
      return next;
    });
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
          <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {recentCards.map((file) => (
              <button
                key={`recent:${file.path}`}
                type="button"
                onClick={() => onOpenNote(file.path)}
                className="group flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border border-border/80 bg-card/90 p-3.5 text-left transition-colors hover:border-brand-purple/40 hover:bg-surface/75 focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-surface text-foreground">
                    <PikaIcon
                      icon={
                        isCanvasFilePath(file.path)
                          ? LayerThreeIcon
                          : file.pinned
                            ? StarIcon
                            : File02Icon
                      }
                      className={`size-3.5 ${
                        isCanvasFilePath(file.path) || file.pinned
                          ? "text-brand-purple"
                          : "text-muted-foreground"
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isCanvasFilePath(file.path) && (
                      <span className="rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-purple">
                        Canvas
                      </span>
                    )}
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {formatNotionRelativeTime(file.visitedAt)}
                    </span>
                  </div>
                </div>
                <span className="truncate text-sm font-medium text-foreground group-hover:text-brand-purple">
                  {file.title}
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
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 [@media(pointer:coarse)]:min-h-10 ${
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
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Filter pages..."
                  aria-label="Filter pages by title, folder, or text"
                  className="h-7 w-40 rounded-md border-border/75 bg-surface/70 px-2.5 text-xs shadow-none focus-visible:border-brand-purple/50 [@media(pointer:coarse)]:min-h-10"
                />
              </search>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Filter by location"
                title="Filter by location"
                className={`inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10 ${
                  folderScope !== "ALL" ? "bg-brand-purple-soft text-brand-purple" : ""
                }`}
              >
                <PikaIcon icon={FilterFunnelIcon} className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setFolderScope("ALL")}>
                  <span className="flex-1">All locations</span>
                  {folderScope === "ALL" && (
                    <span aria-hidden="true" className="text-brand-purple">
                      ✓
                    </span>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFolderScope("PRIVATE")}>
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
                  <DropdownMenuItem key={folder} onClick={() => setFolderScope(folder)}>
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
              className={`min-h-7 min-w-7 rounded-md text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10 ${
                searchOpen ? "bg-surface text-foreground" : ""
              }`}
            >
              <PikaIcon icon={SearchIcon} className="size-3.5" aria-hidden="true" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Sort pages"
                title="Sort"
                className="inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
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
        <output className="sr-only">{sortStatus}</output>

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
                : searchQuery || folderScope !== "ALL"
                  ? "No matching pages"
                  : "No pages in this section"}
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              {activeTab === "favorites"
                ? "Click the star icon on any page row to pin it to Favorites."
                : "Create a new page or clear your active filter to see all pages."}
            </p>
            {(searchQuery || folderScope !== "ALL") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                  setFolderScope("ALL");
                }}
                className="mt-1 h-7 text-xs"
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg">
            <table className="w-full border-collapse text-left text-sm sm:min-w-[560px] sm:table-fixed">
              <caption className="sr-only">
                {mode === "home" ? "Home pages library" : "Vault pages library"}
              </caption>
              <thead>
                <tr className="border-b border-border/70 text-xs font-medium text-muted-foreground">
                  <th
                    scope="col"
                    aria-sort={sortKey === "title" ? sortDir : undefined}
                    className="w-[58%] py-2 pr-3 font-medium sm:w-[46%]"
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
                    aria-sort={sortKey === "location" ? sortDir : undefined}
                    className="hidden py-2 pr-3 font-medium sm:table-cell sm:w-[22%]"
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
                    aria-sort={sortKey === "edited" ? sortDir : undefined}
                    className="w-[14%] py-2 pr-3 font-medium"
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
                    aria-sort={sortKey === "visited" ? sortDir : undefined}
                    className="hidden py-2 pr-2 font-medium md:table-cell md:w-[14%]"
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

                  <th scope="col" className="w-16 py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((file) => (
                  <tr
                    key={file.path}
                    className="group border-b border-border/50 transition-colors hover:bg-surface/65"
                  >
                    {/* Page Name Cell */}
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => onOpenNote(file.path)}
                        className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded py-0.5 text-left focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 [@media(pointer:coarse)]:min-h-10"
                      >
                        <PikaIcon
                          icon={
                            isCanvasFilePath(file.path)
                              ? LayerThreeIcon
                              : file.pinned
                                ? StarIcon
                                : File02Icon
                          }
                          className={`size-4 shrink-0 ${
                            isCanvasFilePath(file.path) || file.pinned
                              ? "text-brand-purple"
                              : "text-muted-foreground group-hover:text-foreground"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium text-foreground group-hover:text-brand-purple">
                            {file.title}
                          </span>
                          <span className="truncate text-[11px] text-muted-foreground sm:hidden">
                            {file.locationLabel}
                          </span>
                        </span>
                        {isCanvasFilePath(file.path) && (
                          <span className="shrink-0 rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-brand-purple">
                            Canvas
                          </span>
                        )}
                      </button>
                    </td>

                    {/* Location Cell (Vault root or Folder Name) */}
                    <td className="hidden py-2.5 pr-3 text-xs text-muted-foreground sm:table-cell">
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
                    <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                      <time dateTime={file.updatedAt} className="tabular-nums whitespace-nowrap">
                        {formatNotionRelativeTime(file.updatedAt)}
                      </time>
                    </td>

                    {/* Last Visited Time */}
                    <td className="hidden py-2.5 pr-2 text-xs text-muted-foreground md:table-cell">
                      <time dateTime={file.visitedAt} className="tabular-nums whitespace-nowrap">
                        {formatNotionRelativeTime(file.visitedAt)}
                      </time>
                    </td>

                    {/* Quick Favorite + Row Menu */}
                    <td className="py-1.5 text-right">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          aria-pressed={file.pinned}
                          aria-label={
                            file.pinned
                              ? `Remove ${file.title} from Favorites`
                              : `Add ${file.title} to Favorites`
                          }
                          onClick={() => onToggleFavorite(file)}
                          className={`inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10 ${
                            file.pinned
                              ? "text-brand-purple opacity-100 hover:bg-brand-purple-soft"
                              : "text-muted-foreground [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 hover:bg-surface hover:text-foreground"
                          }`}
                        >
                          <PikaIcon icon={StarIcon} className="size-3.5" aria-hidden="true" />
                        </button>

                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Actions for ${file.title}`}
                            className="inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground [@media(hover:hover)]:opacity-0 transition-opacity [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 hover:bg-surface hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:-outline-offset-2 [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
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
