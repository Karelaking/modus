"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  DatabaseIcon,
  DownloadBarDownIcon,
  File02Icon,
  FolderIcon,
  HomeSimpleIcon,
  LaptopIcon,
  LayerThreeIcon,
  LayoutGridStackLeftIcon,
  LinkChainHorizontalIcon,
  MapIcon,
  MoonIcon,
  MultipleCrossCancelIcon,
  PencilEditIcon,
  PlusIcon,
  RefreshIcon,
  Settings01Icon,
  StarIcon,
  SunIcon,
} from "@pikaicons/core-free";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import { isDatabaseFilePath } from "@/lib/modus-db";
import type { VaultFileRecord, VaultRecentEntry } from "@/lib/modus-vault";
import { sanitizeVaultUrl } from "@/lib/utils";

const STORAGE_KEY = "threadboard:command-palette-prefs:v1";

export type PaletteSectionId =
  | "pinned"
  | "recent"
  | "favorites"
  | "actions"
  | "navigation"
  | "custom"
  | "files";

type PaletteFilter = "all" | "files" | "databases" | "canvas" | "actions";

interface CustomCommandLink {
  id: string;
  label: string;
  url: string;
}

interface CommandPalettePrefs {
  sectionOrder: PaletteSectionId[];
  hiddenSections: PaletteSectionId[];
  pinnedActionIds: string[];
  showShortcuts: boolean;
  customLinks: CustomCommandLink[];
}

const DEFAULT_SECTION_ORDER: PaletteSectionId[] = [
  "pinned",
  "actions",
  "recent",
  "favorites",
  "navigation",
  "custom",
  "files",
];

const SECTION_LABELS: Record<PaletteSectionId, string> = {
  pinned: "Pinned commands",
  actions: "Quick actions",
  recent: "Recent pages",
  favorites: "Favorites",
  navigation: "Navigation",
  custom: "Custom shortcuts",
  files: "Vault files",
};

const DEFAULT_PREFS: CommandPalettePrefs = {
  sectionOrder: DEFAULT_SECTION_ORDER,
  hiddenSections: [],
  pinnedActionIds: [],
  showShortcuts: true,
  customLinks: [],
};

const FILTER_OPTIONS: { id: PaletteFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "files", label: "Pages" },
  { id: "databases", label: "Databases" },
  { id: "canvas", label: "Canvas" },
  { id: "actions", label: "Actions" },
];

function loadPrefs(): CommandPalettePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<CommandPalettePrefs>;
    const validIds = new Set<PaletteSectionId>(DEFAULT_SECTION_ORDER);
    const savedOrder = Array.isArray(parsed.sectionOrder)
      ? parsed.sectionOrder.filter((id): id is PaletteSectionId => validIds.has(id))
      : [];
    const sectionOrder = [
      ...savedOrder,
      ...DEFAULT_SECTION_ORDER.filter((id) => !savedOrder.includes(id)),
    ];
    const hiddenSections = Array.isArray(parsed.hiddenSections)
      ? parsed.hiddenSections.filter((id): id is PaletteSectionId => validIds.has(id))
      : [];
    const pinnedActionIds = Array.isArray(parsed.pinnedActionIds)
      ? parsed.pinnedActionIds.filter((id): id is string => typeof id === "string")
      : [];
    const customLinks = Array.isArray(parsed.customLinks)
      ? parsed.customLinks.filter(
          (item): item is CustomCommandLink =>
            Boolean(item) &&
            typeof item.id === "string" &&
            typeof item.label === "string" &&
            typeof item.url === "string" &&
            Boolean(sanitizeVaultUrl(item.url)),
        )
      : [];
    return {
      sectionOrder,
      hiddenSections,
      pinnedActionIds,
      showShortcuts: parsed.showShortcuts !== false,
      customLinks,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: CommandPalettePrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Non-fatal if storage quota is full or blocked
  }
}

function getDisplayTitle(title: string): string {
  return title.trim() || "Untitled";
}

interface BuiltinCommand {
  id: string;
  label: string;
  keywords: string;
  group: "actions" | "navigation";
  shortcut?: string;
  icon: typeof File02Icon;
  run: () => void;
}

export interface VaultCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: VaultFileRecord[];
  recentEntries: VaultRecentEntry[];
  activeFile: VaultFileRecord | null;
  resolvedTheme: string | undefined;
  renderFileGlyph: (file: VaultFileRecord) => React.ReactNode;
  onOpenNote: (path: string) => void;
  onNavigateRoute: (href: "/home" | "/library" | "/canvas" | "/map") => void;
  onCreateFile: (kind: "note" | "database" | "canvas") => void;
  onNewFolder: () => void;
  onOpenSync: () => void;
  onOpenSettings: () => void;
  onRefreshVault: () => void;
  onToggleTheme: () => void;
  onToggleFavorite?: (file: VaultFileRecord) => void;
  onDuplicatePage?: (file: VaultFileRecord) => void;
  onRenameMovePage?: (file: VaultFileRecord) => void;
  onExportPage?: (file: VaultFileRecord) => void;
}

export function VaultCommandPalette({
  open,
  onOpenChange,
  files,
  recentEntries,
  activeFile,
  resolvedTheme,
  renderFileGlyph,
  onOpenNote,
  onNavigateRoute,
  onCreateFile,
  onNewFolder,
  onOpenSync,
  onOpenSettings,
  onRefreshVault,
  onToggleTheme,
  onToggleFavorite,
  onDuplicatePage,
  onRenameMovePage,
  onExportPage,
}: VaultCommandPaletteProps) {
  const [prefs, setPrefs] = React.useState<CommandPalettePrefs>(() => loadPrefs());
  const [filter, setFilter] = React.useState<PaletteFilter>("all");
  const [query, setQuery] = React.useState("");
  const [customizing, setCustomizing] = React.useState(false);
  const [linkLabel, setLinkLabel] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  const [linkError, setLinkError] = React.useState<string | null>(null);

  const updatePrefs = React.useCallback(
    (updater: (prev: CommandPalettePrefs) => CommandPalettePrefs) => {
      setPrefs((prev) => {
        const next = updater(prev);
        savePrefs(next);
        return next;
      });
    },
    [],
  );

  const runAndClose = React.useCallback(
    (action: () => void) => {
      onOpenChange(false);
      setQuery("");
      setCustomizing(false);
      action();
    },
    [onOpenChange],
  );

  const commands = React.useMemo<BuiltinCommand[]>(() => {
    const list: BuiltinCommand[] = [
      {
        id: "new-page",
        label: "New page",
        keywords: "create note markdown document add",
        group: "actions",
        icon: PencilEditIcon,
        run: () => onCreateFile("note"),
      },
      {
        id: "new-database",
        label: "New database",
        keywords: "create table board form db collection add",
        group: "actions",
        icon: DatabaseIcon,
        run: () => onCreateFile("database"),
      },
      {
        id: "new-canvas",
        label: "New canvas",
        keywords: "create board drawing sketch infinite add",
        group: "actions",
        icon: LayerThreeIcon,
        run: () => onCreateFile("canvas"),
      },
      {
        id: "new-folder",
        label: "New folder",
        keywords: "create directory organize vault",
        group: "actions",
        icon: FolderIcon,
        run: onNewFolder,
      },
      {
        id: "device-sync",
        label: "Device-to-device sync",
        keywords: "pair qr webrtc sync peer devices",
        group: "actions",
        icon: LaptopIcon,
        run: onOpenSync,
      },
      {
        id: "refresh-vault",
        label: "Sync vault from disk",
        keywords: "reload refresh rescan files",
        group: "actions",
        icon: RefreshIcon,
        run: onRefreshVault,
      },
      {
        id: "toggle-theme",
        label: resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme",
        keywords: "appearance mode dark light theme color",
        group: "actions",
        shortcut: "D",
        icon: resolvedTheme === "dark" ? SunIcon : MoonIcon,
        run: onToggleTheme,
      },
      {
        id: "vault-settings",
        label: "Vault settings",
        keywords: "preferences config options",
        group: "actions",
        icon: Settings01Icon,
        run: onOpenSettings,
      },
      {
        id: "nav-home",
        label: "Go to Home",
        keywords: "overview dashboard start",
        group: "navigation",
        icon: HomeSimpleIcon,
        run: () => onNavigateRoute("/home"),
      },
      {
        id: "nav-library",
        label: "Go to Library",
        keywords: "all files recent pages browse",
        group: "navigation",
        icon: LayoutGridStackLeftIcon,
        run: () => onNavigateRoute("/library"),
      },
      {
        id: "nav-canvas",
        label: "Go to Canvas",
        keywords: "boards sketches spatial",
        group: "navigation",
        icon: LayerThreeIcon,
        run: () => onNavigateRoute("/canvas"),
      },
      {
        id: "nav-map",
        label: "Go to Vault Map",
        keywords: "graph links backlinks connections",
        group: "navigation",
        icon: MapIcon,
        run: () => onNavigateRoute("/map"),
      },
    ];

    if (activeFile) {
      if (onToggleFavorite) {
        list.unshift({
          id: "active-favorite",
          label: activeFile.pinned ? "Remove page from Favorites" : "Add page to Favorites",
          keywords: "star pin bookmark current page",
          group: "actions",
          icon: StarIcon,
          run: () => onToggleFavorite(activeFile),
        });
      }
      if (onDuplicatePage) {
        list.unshift({
          id: "active-duplicate",
          label: "Duplicate current page",
          keywords: "copy clone current page",
          group: "actions",
          shortcut: "Ctrl+D",
          icon: File02Icon,
          run: () => onDuplicatePage(activeFile),
        });
      }
      if (onRenameMovePage) {
        list.unshift({
          id: "active-move",
          label: "Move or rename current page",
          keywords: "folder relocate rename current page",
          group: "actions",
          shortcut: "Ctrl+Shift+P",
          icon: FolderIcon,
          run: () => onRenameMovePage(activeFile),
        });
      }
      if (onExportPage) {
        list.unshift({
          id: "active-export",
          label: "Export current page (.md)",
          keywords: "download markdown export file",
          group: "actions",
          icon: DownloadBarDownIcon,
          run: () => onExportPage(activeFile),
        });
      }
    }

    return list;
  }, [
    activeFile,
    onCreateFile,
    onDuplicatePage,
    onExportPage,
    onNavigateRoute,
    onNewFolder,
    onOpenSettings,
    onOpenSync,
    onRefreshVault,
    onRenameMovePage,
    onToggleFavorite,
    onToggleTheme,
    resolvedTheme,
  ]);

  const filesByPath = React.useMemo(() => new Map(files.map((f) => [f.path, f])), [files]);

  const recentFiles = React.useMemo(
    () =>
      recentEntries
        .map((entry) => filesByPath.get(entry.path))
        .filter((f): f is VaultFileRecord => Boolean(f))
        .slice(0, 6),
    [filesByPath, recentEntries],
  );

  const favoriteFiles = React.useMemo(() => files.filter((f) => f.pinned), [files]);

  const filteredFiles = React.useMemo(() => {
    if (filter === "actions") return [];
    if (filter === "databases") return files.filter((f) => isDatabaseFilePath(f.path));
    if (filter === "canvas") return files.filter((f) => isCanvasFilePath(f.path));
    if (filter === "files") {
      return files.filter((f) => !isDatabaseFilePath(f.path) && !isCanvasFilePath(f.path));
    }
    return files;
  }, [files, filter]);

  const commandsById = React.useMemo(() => new Map(commands.map((c) => [c.id, c])), [commands]);

  const pinnedCommands = React.useMemo(
    () =>
      prefs.pinnedActionIds
        .map((id) => commandsById.get(id))
        .filter((c): c is BuiltinCommand => Boolean(c)),
    [commandsById, prefs.pinnedActionIds],
  );

  const togglePinnedAction = (id: string) => {
    updatePrefs((prev) => ({
      ...prev,
      pinnedActionIds: prev.pinnedActionIds.includes(id)
        ? prev.pinnedActionIds.filter((item) => item !== id)
        : [...prev.pinnedActionIds, id],
    }));
  };

  const toggleHiddenSection = (id: PaletteSectionId) => {
    updatePrefs((prev) => ({
      ...prev,
      hiddenSections: prev.hiddenSections.includes(id)
        ? prev.hiddenSections.filter((s) => s !== id)
        : [...prev.hiddenSections, id],
    }));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    updatePrefs((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.sectionOrder.length) return prev;
      const next = [...prev.sectionOrder];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, sectionOrder: next };
    });
  };

  const handleAddCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    const label = linkLabel.trim();
    const safeUrl = sanitizeVaultUrl(linkUrl.trim());
    if (!label) {
      setLinkError("Enter a shortcut name.");
      return;
    }
    if (!safeUrl) {
      setLinkError("Enter a valid https:// or http:// URL.");
      return;
    }
    updatePrefs((prev) => ({
      ...prev,
      customLinks: [
        ...prev.customLinks,
        { id: `link-${Date.now().toString(36)}`, label, url: safeUrl },
      ],
    }));
    setLinkLabel("");
    setLinkUrl("");
    setLinkError(null);
  };

  const renderFileItem = (file: VaultFileRecord, keyPrefix: string) => {
    const canvas = isCanvasFilePath(file.path);
    const database = isDatabaseFilePath(file.path);
    return (
      <CommandItem
        key={`${keyPrefix}:${file.path}`}
        value={`${keyPrefix} ${getDisplayTitle(file.title)} ${file.folder || "Vault root"} ${
          canvas ? "canvas" : database ? "database" : "page"
        }`}
        onSelect={() => runAndClose(() => onOpenNote(file.path))}
      >
        {renderFileGlyph(file)}
        <span
          className={cn(
            "min-w-0 flex-1 truncate font-medium",
            !file.title.trim() && "text-muted-foreground",
          )}
        >
          {getDisplayTitle(file.title)}
        </span>
        {canvas && (
          <span className="shrink-0 rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] text-brand-purple">
            Canvas
          </span>
        )}
        {database && (
          <span className="shrink-0 rounded bg-brand-purple-soft px-1.5 py-0.5 font-mono text-[10px] text-brand-purple">
            Database
          </span>
        )}
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {file.folder || "Vault root"}
        </span>
      </CommandItem>
    );
  };

  const renderCommandItem = (cmd: BuiltinCommand, keyPrefix: string) => {
    const pinned = prefs.pinnedActionIds.includes(cmd.id);
    return (
      <CommandItem
        key={`${keyPrefix}:${cmd.id}`}
        value={`${keyPrefix} ${cmd.label} ${cmd.keywords}`}
        onSelect={() => runAndClose(cmd.run)}
      >
        <PikaIcon icon={cmd.icon} className="size-4 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{cmd.label}</span>
        {pinned && keyPrefix !== "pinned" && (
          <PikaIcon
            icon={StarIcon}
            className="size-3 shrink-0 text-brand-purple"
            aria-hidden="true"
          />
        )}
        {prefs.showShortcuts && cmd.shortcut && <CommandShortcut>{cmd.shortcut}</CommandShortcut>}
      </CommandItem>
    );
  };

  const visibleSections = prefs.sectionOrder.filter((id) => {
    if (prefs.hiddenSections.includes(id)) return false;
    if (filter === "actions")
      return id === "pinned" || id === "actions" || id === "navigation" || id === "custom";
    if (filter !== "all") return id === "files";
    return true;
  });

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setQuery("");
      setFilter("all");
      setCustomizing(false);
      setLinkError(null);
    }
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Command Palette"
      description="Search pages, databases, canvases, and run custom workspace actions."
      className="top-[12vh] flex max-h-[76dvh] w-[calc(100%-1.5rem)] flex-col sm:max-w-lg"
    >
      {customizing ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <div>
              <h2 className="text-sm font-medium text-foreground">Customize command palette</h2>
              <p className="text-xs text-muted-foreground">
                Saved locally in this browser or desktop app.
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setCustomizing(false)}>
              Done
            </Button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-3">
            {/* Section order & visibility */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-muted-foreground">Sections & order</h3>
                <label
                  htmlFor="cp-show-shortcuts"
                  className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                >
                  <span>Show shortcuts</span>
                  <Switch
                    id="cp-show-shortcuts"
                    size="sm"
                    checked={prefs.showShortcuts}
                    onCheckedChange={(checked) =>
                      updatePrefs((prev) => ({ ...prev, showShortcuts: Boolean(checked) }))
                    }
                  />
                </label>
              </div>
              <div className="divide-y divide-border/70 rounded-lg border border-border/80">
                {prefs.sectionOrder.map((id, idx) => {
                  const visible = !prefs.hiddenSections.includes(id);
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Switch
                          size="sm"
                          aria-label={`Show ${SECTION_LABELS[id]}`}
                          checked={visible}
                          onCheckedChange={() => toggleHiddenSection(id)}
                        />
                        <span className={cn(!visible && "text-muted-foreground")}>
                          {SECTION_LABELS[id]}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Move ${SECTION_LABELS[id]} up`}
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                        >
                          <PikaIcon icon={ArrowUpIcon} aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Move ${SECTION_LABELS[id]} down`}
                          disabled={idx === prefs.sectionOrder.length - 1}
                          onClick={() => moveSection(idx, 1)}
                        >
                          <PikaIcon icon={ArrowDownIcon} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pin quick actions */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">Pinned quick actions</h3>
              <div className="flex flex-wrap gap-1.5">
                {commands.map((cmd) => {
                  const pinned = prefs.pinnedActionIds.includes(cmd.id);
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      aria-pressed={pinned}
                      onClick={() => togglePinnedAction(cmd.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                        pinned
                          ? "border-brand-purple/40 bg-brand-purple-soft text-foreground"
                          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <PikaIcon
                        icon={StarIcon}
                        className={cn("size-3", pinned && "text-brand-purple")}
                        aria-hidden="true"
                      />
                      <span>{cmd.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom quick links */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-muted-foreground">Custom URL shortcuts</h3>
              {prefs.customLinks.length > 0 && (
                <div className="divide-y divide-border/70 rounded-lg border border-border/80">
                  {prefs.customLinks.map((link) => (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-foreground">{link.label}</div>
                        <div className="truncate font-mono text-[10px] text-muted-foreground">
                          {link.url}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${link.label}`}
                        onClick={() =>
                          updatePrefs((prev) => ({
                            ...prev,
                            customLinks: prev.customLinks.filter((item) => item.id !== link.id),
                          }))
                        }
                        className="hover:text-destructive"
                      >
                        <PikaIcon icon={MultipleCrossCancelIcon} aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <form
                onSubmit={handleAddCustomLink}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.4fr_auto]"
              >
                <Input
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Label (e.g. Docs)"
                  aria-label="Custom shortcut label"
                  className="h-8 text-xs"
                />
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://…"
                  aria-label="Custom shortcut URL"
                  className="h-8 text-xs"
                />
                <Button type="submit" variant="outline" size="default">
                  <PikaIcon icon={PlusIcon} data-icon="inline-start" />
                  Add
                </Button>
              </form>
              {linkError && <p className="text-xs text-destructive">{linkError}</p>}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border px-3 py-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              onClick={() => {
                savePrefs(DEFAULT_PREFS);
                setPrefs(DEFAULT_PREFS);
              }}
            >
              Reset defaults
            </Button>
            <Button type="button" size="sm" onClick={() => setCustomizing(false)}>
              Back to palette
            </Button>
          </div>
        </div>
      ) : (
        <Command loop className="min-h-0 flex-1">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search pages, databases, canvases, or commands…"
          />

          <div className="flex items-center gap-1 overflow-x-auto border-b border-border/60 px-2 py-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(opt.id)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-md px-2 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active
                      ? "bg-brand-purple-soft text-brand-purple"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <CommandList className="min-h-0 max-h-none flex-1 overflow-y-auto">
            <CommandEmpty>No matching files or commands found.</CommandEmpty>
            {visibleSections.map((sectionId, idx) => {
              const addSep = idx > 0;
              if (sectionId === "pinned") {
                if (pinnedCommands.length === 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Pinned">
                      {pinnedCommands.map((cmd) => renderCommandItem(cmd, "pinned"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "actions") {
                const actionItems = commands.filter((c) => c.group === "actions");
                if (actionItems.length === 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Quick actions">
                      {actionItems.map((cmd) => renderCommandItem(cmd, "action"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "recent") {
                if (recentFiles.length === 0 || query.trim().length > 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Recent">
                      {recentFiles.map((file) => renderFileItem(file, "recent"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "favorites") {
                if (favoriteFiles.length === 0 || query.trim().length > 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Favorites">
                      {favoriteFiles.map((file) => renderFileItem(file, "fav"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "navigation") {
                const navItems = commands.filter((c) => c.group === "navigation");
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Navigation">
                      {navItems.map((cmd) => renderCommandItem(cmd, "nav"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "custom") {
                if (prefs.customLinks.length === 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup heading="Custom shortcuts">
                      {prefs.customLinks.map((link) => (
                        <CommandItem
                          key={link.id}
                          value={`custom ${link.label} ${link.url}`}
                          onSelect={() =>
                            runAndClose(() => {
                              window.open(link.url, "_blank", "noopener,noreferrer");
                            })
                          }
                        >
                          <PikaIcon
                            icon={LinkChainHorizontalIcon}
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 truncate">{link.label}</span>
                          <span className="max-w-36 shrink-0 truncate font-mono text-[10px] text-muted-foreground">
                            {link.url.replace(/^https?:\/\//, "")}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              if (sectionId === "files") {
                if (filteredFiles.length === 0) return null;
                return (
                  <React.Fragment key={sectionId}>
                    {addSep && <CommandSeparator />}
                    <CommandGroup
                      heading={
                        filter === "databases"
                          ? "Databases"
                          : filter === "canvas"
                            ? "Canvases"
                            : filter === "files"
                              ? "Pages"
                              : "Vault files"
                      }
                    >
                      {filteredFiles.map((file) => renderFileItem(file, "file"))}
                    </CommandGroup>
                  </React.Fragment>
                );
              }
              return null;
            })}
          </CommandList>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 px-2.5 py-1.5 text-[11px] text-muted-foreground">
            <span className="truncate">↑↓ navigate · ↵ open · esc close</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="gap-1 text-[11px]"
              onClick={() => setCustomizing(true)}
            >
              <PikaIcon icon={Settings01Icon} className="size-3" aria-hidden="true" />
              <span>Customize</span>
            </Button>
          </div>
        </Command>
      )}
    </CommandDialog>
  );
}
