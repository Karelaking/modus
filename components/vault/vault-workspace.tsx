"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  CheckTickCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FolderIcon,
  HomeSimpleIcon,
  InformationCircleIcon,
  LaptopIcon,
  LayerThreeIcon,
  LayoutGridStackLeftIcon,
  MapIcon,
  PencilEditIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  Settings01Icon,
  StarIcon,
  ThreeDotsMenuHorizontalIcon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { VaultPageGlyph } from "@/components/vault/page-customization";
import { VaultOnboarding } from "@/components/vault/vault-onboarding";
import { VaultSettingsDialog } from "@/components/vault/vault-settings-dialog";
import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";

// Code-split heavy route views so opening /home or a note never downloads Excalidraw, Force Graph, or Calendar.
const BlockEditor = dynamic(
  () => import("@/components/vault/block-editor").then((mod) => mod.BlockEditor),
  { ssr: false, loading: () => <VaultWorkspaceSkeleton mode="home" /> },
);
const VaultCanvasEditor = dynamic(
  () => import("@/components/vault/vault-canvas-editor").then((mod) => mod.VaultCanvasEditor),
  { ssr: false, loading: () => <VaultWorkspaceSkeleton mode="canvas" /> },
);
const VaultDatabaseView = dynamic(
  () => import("@/components/vault/vault-database-view").then((mod) => mod.VaultDatabaseView),
  { ssr: false, loading: () => <VaultWorkspaceSkeleton mode="home" /> },
);
const VaultGraphMap = dynamic(
  () => import("@/components/vault/vault-graph-map").then((mod) => mod.VaultGraphMap),
  { ssr: false, loading: () => <VaultWorkspaceSkeleton mode="map" /> },
);
const VaultLibraryView = dynamic(
  () => import("@/components/vault/vault-library-view").then((mod) => mod.VaultLibraryView),
  { ssr: false, loading: () => <VaultWorkspaceSkeleton mode="library" /> },
);
const VaultP2PSyncDialog = dynamic(
  () => import("@/components/vault/vault-p2p-sync-dialog").then((mod) => mod.VaultP2PSyncDialog),
  { ssr: false },
);
import { isCanvasFilePath, stripVaultExtension } from "@/lib/modus-canvas";
import { isDatabaseFilePath } from "@/lib/modus-db";
import { isModusAssetUrl } from "@/lib/modus-media";
import { getPageIconDisplay } from "@/lib/modus-page-style";
import {
  getBacklinksForFile,
  getOutgoingLinksForFile,
  resolveVaultTarget,
} from "@/lib/modus-graph";
import {
  buildVaultPagePath,
  extractPageIdFromSlug,
  generatePageId,
  getVaultPageId,
  getVisiblePageTitle,
  slugifyRouteSegment,
} from "@/lib/modus-routes";
import {
  buildVaultTree,
  connectDiskVault,
  createVaultFolder,
  createVaultNote,
  DEFAULT_GLOBAL_CONFIG,
  DEFAULT_VAULT_SETTINGS,
  deleteVaultFolder,
  deleteVaultNote,
  findAvailableNotePath,
  getCachedVaultSnapshot,
  grantSavedVaultPermission,
  listSavedVaults,
  loadVaultSnapshot,
  type ModusGlobalConfig,
  type ModusVaultConfig,
  normalizeVaultPath,
  readGlobalConfig,
  recordRecentNoteOpen,
  renameOrMoveVaultNote,
  resolveEffectiveSettings,
  resolveVaultAssetUrl,
  restoreSavedVault,
  type SavedVaultSummary,
  saveVaultFile,
  switchSavedVault,
  togglePinnedNote,
  updateConfigOverrides,
  type VaultConnectionState,
  type VaultFileRecord,
  type VaultTreeNode,
} from "@/lib/modus-vault";
import { subscribeLocalVaultSyncEvents, subscribeVaultSyncEvents } from "@/lib/vault-sync-channel";
import { vaultP2P } from "@/lib/vault-p2p/manager";
import { isStaticAppTarget } from "@/lib/platform";

interface VaultWorkspaceProps {
  routeMode: "overview" | "recent" | "canvas" | "map";
  routeWorkspaceSlug?: string;
  routePageSlug?: string;
  /** Opens the "Move to folder" picker when the route includes `?showMoveTo=true`. */
  showMoveTo?: boolean;
  /** Remembers the chosen parent folder for future new pages (`?saveParent=true`). */
  saveParent?: boolean;
}

const SAVED_PARENT_FOLDER_KEY = "modus:save-parent-folder";

function readSavedParentFolder(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = window.sessionStorage.getItem(SAVED_PARENT_FOLDER_KEY);
    return stored ? normalizeVaultPath(stored) : "";
  } catch {
    return "";
  }
}

function writeSavedParentFolder(folder: string): void {
  if (typeof window === "undefined") return;
  try {
    if (folder) {
      window.sessionStorage.setItem(SAVED_PARENT_FOLDER_KEY, normalizeVaultPath(folder));
    } else {
      window.sessionStorage.removeItem(SAVED_PARENT_FOLDER_KEY);
    }
  } catch {
    // Non-blocking preference persistence
  }
}

function buildEmojiFaviconDataUrl(emoji: string): string {
  const escaped = emoji.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="82" font-family="Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol, Noto Color Emoji, sans-serif">${escaped}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

type IconNodeTuple = readonly [string, Readonly<Record<string, unknown>>];

/** Renders a @pikaicons/core-free icon tuple into a crisp adaptive SVG tab favicon. */
function buildSectionFaviconDataUrl(icon: readonly IconNodeTuple[]): string {
  const shapes = icon
    .map(([tag, attrs]) => {
      if (tag !== "path" || typeof attrs.d !== "string") return "";
      const d = attrs.d.replace(/"/g, "&quot;");
      return `<path d="${d}"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>:root{--bg:#f4f4f5;--fg:#18181b}@media(prefers-color-scheme:dark){:root{--bg:#27272a;--fg:#f4f4f5}}</style><rect width="32" height="32" rx="8" fill="var(--bg)"/><g transform="translate(5.5 5.5) scale(0.875)" fill="none" stroke="var(--fg)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${shapes}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const SECTION_FAVICON_DATA_URLS = {
  home: buildSectionFaviconDataUrl(HomeSimpleIcon as unknown as readonly IconNodeTuple[]),
  library: buildSectionFaviconDataUrl(
    LayoutGridStackLeftIcon as unknown as readonly IconNodeTuple[],
  ),
  canvas: buildSectionFaviconDataUrl(LayerThreeIcon as unknown as readonly IconNodeTuple[]),
  map: buildSectionFaviconDataUrl(MapIcon as unknown as readonly IconNodeTuple[]),
  database: buildSectionFaviconDataUrl(DatabaseIcon as unknown as readonly IconNodeTuple[]),
  file: buildSectionFaviconDataUrl(File02Icon as unknown as readonly IconNodeTuple[]),
} as const;

function downloadMarkdownFile(file: VaultFileRecord) {
  const blob = new Blob([file.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const trimmedTitle = file.title.trim();
  const downloadBase = trimmedTitle
    ? `${slugifyRouteSegment(trimmedTitle, "page")}.md`
    : file.name.endsWith(".md")
      ? file.name
      : `${file.name}.md`;
  a.download = downloadBase;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Reusable DropdownMenu for managing any Markdown file directly from the left sidebar.
 */
function SidebarFileActionsMenu({
  file,
  onTogglePin,
  onRenameMove,
  onExportFile,
  onDeleteNote,
}: {
  file: VaultFileRecord;
  onTogglePin: (file: VaultFileRecord) => void;
  onRenameMove: (file: VaultFileRecord) => void;
  onExportFile: (file: VaultFileRecord) => void;
  onDeleteNote: (file: VaultFileRecord) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Manage ${getVisiblePageTitle(file.title)}`}
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 aria-expanded:opacity-100 data-popup-open:opacity-100 absolute top-0.5 right-0.5 flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:outline-2 focus-visible:outline-brand-purple [@media(hover:hover)]:opacity-0 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
      >
        <PikaIcon icon={ThreeDotsMenuHorizontalIcon} className="size-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onTogglePin(file)}>
          <PikaIcon icon={StarIcon} className="size-3.5" aria-hidden="true" />
          <span>{file.pinned ? "Remove from Favorites" : "Add to Favorites"}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onRenameMove(file)}>
          <PikaIcon icon={PencilEditIcon} className="size-3.5" aria-hidden="true" />
          <span>Rename / Move</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExportFile(file)}>
          <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
          <span>Export Markdown</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onDeleteNote(file)}>
          <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
          <span>Delete page</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Reusable DropdownMenu for managing any folder directly from the left sidebar.
 */
function SidebarFolderActionsMenu({
  folderName,
  folderPath,
  onNewNoteInFolder,
  onDeleteFolder,
}: {
  folderName: string;
  folderPath: string;
  onNewNoteInFolder: (folderPath: string) => void;
  onDeleteFolder: (folderPath: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Manage folder ${folderName}`}
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 aria-expanded:opacity-100 data-popup-open:opacity-100 absolute top-0.5 right-0.5 flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:outline-2 focus-visible:outline-brand-purple [@media(hover:hover)]:opacity-0 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
      >
        <PikaIcon icon={ThreeDotsMenuHorizontalIcon} className="size-3.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onNewNoteInFolder(folderPath)}>
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
          <span>New note in folder</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onDeleteFolder(folderPath)}>
          <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
          <span>Delete folder</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Recursive Obsidian-style Vault Tree node for folders & `.md` notes inside the left sidebar.
 */
const VaultTreeBranch = React.memo(function VaultTreeBranch({
  nodes,
  depth = 0,
  activeNotePath,
  expandedFolders,
  onToggleFolder,
  onSelectNote,
  onNewNoteInFolder,
  onDeleteFolder,
  onTogglePin,
  onRenameMove,
  onExportFile,
  onDeleteNote,
}: {
  nodes: VaultTreeNode[];
  depth?: number;
  activeNotePath: string | null;
  expandedFolders: Record<string, boolean>;
  onToggleFolder: (folderPath: string) => void;
  onSelectNote: (notePath: string) => void;
  onNewNoteInFolder: (folderPath: string) => void;
  onDeleteFolder: (folderPath: string) => void;
  onTogglePin: (file: VaultFileRecord) => void;
  onRenameMove: (file: VaultFileRecord) => void;
  onExportFile: (file: VaultFileRecord) => void;
  onDeleteNote: (file: VaultFileRecord) => void;
}) {
  return (
    <SidebarMenu>
      {nodes.map((node) => {
        if (node.kind === "folder") {
          const isOpen = expandedFolders[node.path] ?? true;
          return (
            <SidebarMenuItem key={`dir:${node.path}`}>
              <SidebarMenuButton
                type="button"
                aria-expanded={isOpen}
                onClick={() => onToggleFolder(node.path)}
                style={{ paddingLeft: `${0.5 + depth * 0.75}rem` }}
                className="text-foreground/85"
              >
                <PikaIcon
                  icon={isOpen ? ChevronDownIcon : ChevronRightIcon}
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <PikaIcon
                  icon={FolderIcon}
                  className="size-4 shrink-0 text-brand-purple"
                  aria-hidden="true"
                />
                <span className="truncate font-medium">{node.name}</span>
              </SidebarMenuButton>
              <SidebarFolderActionsMenu
                folderName={node.name}
                folderPath={node.path}
                onNewNoteInFolder={onNewNoteInFolder}
                onDeleteFolder={onDeleteFolder}
              />
              {isOpen && node.children && node.children.length > 0 && (
                <VaultTreeBranch
                  nodes={node.children}
                  depth={depth + 1}
                  activeNotePath={activeNotePath}
                  expandedFolders={expandedFolders}
                  onToggleFolder={onToggleFolder}
                  onSelectNote={onSelectNote}
                  onNewNoteInFolder={onNewNoteInFolder}
                  onDeleteFolder={onDeleteFolder}
                  onTogglePin={onTogglePin}
                  onRenameMove={onRenameMove}
                  onExportFile={onExportFile}
                  onDeleteNote={onDeleteNote}
                />
              )}
            </SidebarMenuItem>
          );
        }

        const isActive = activeNotePath === node.path;
        return (
          <SidebarMenuItem key={`file:${node.path}`}>
            <SidebarMenuButton
              type="button"
              isActive={isActive}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectNote(node.path)}
              style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
            >
              <VaultPageGlyph
                icon={node.file?.icon}
                className="size-4 text-sm"
                fallback={
                  <PikaIcon
                    icon={
                      isCanvasFilePath(node.path)
                        ? LayerThreeIcon
                        : isDatabaseFilePath(node.path)
                          ? DatabaseIcon
                          : node.file?.pinned
                            ? StarIcon
                            : File02Icon
                    }
                    className={`size-4 shrink-0 ${
                      isActive ||
                      node.file?.pinned ||
                      isCanvasFilePath(node.path) ||
                      isDatabaseFilePath(node.path)
                        ? "text-brand-purple"
                        : "text-muted-foreground"
                    }`}
                    aria-hidden="true"
                  />
                }
              />
              <span
                className={cn(
                  "truncate",
                  node.file && !node.file.title.trim() && "text-muted-foreground",
                )}
              >
                {node.file ? getVisiblePageTitle(node.file.title) : stripVaultExtension(node.name)}
              </span>
            </SidebarMenuButton>
            {node.file && (
              <SidebarFileActionsMenu
                file={node.file}
                onTogglePin={onTogglePin}
                onRenameMove={onRenameMove}
                onExportFile={onExportFile}
                onDeleteNote={onDeleteNote}
              />
            )}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
});

/**
 * Full Notion/Obsidian-style Vault Workspace shared by `/home`, `/library`, `/canvas`, and `/map`.
 * Syncs `.md` files and `.modus/config.json` overrides seamlessly with the user's local vault.
 */
export function VaultWorkspace({
  routeMode,
  routeWorkspaceSlug,
  routePageSlug,
  showMoveTo = false,
  saveParent = false,
}: VaultWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setTheme } = useTheme();
  const noteQuery = searchParams.get("note");

  const [hydrating, setHydrating] = React.useState(true);
  const [vaultState, setVaultState] = React.useState<VaultConnectionState>({
    status: "uninitialized",
    storageMode: null,
    vaultName: "",
    vaultPath: "",
    config: null,
    files: [],
    folders: [],
  });

  const [saveState, setSaveState] = React.useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [workspaceError, setWorkspaceError] = React.useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = React.useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [p2pDialogOpen, setP2pDialogOpen] = React.useState(false);
  const [p2pConnectedCount, setP2pConnectedCount] = React.useState(0);
  const [revisitOnboarding, setRevisitOnboarding] = React.useState(false);
  const [globalConfig, setGlobalConfig] = React.useState<ModusGlobalConfig>(
    () => DEFAULT_GLOBAL_CONFIG,
  );
  const [vaultSwitcherOpen, setVaultSwitcherOpen] = React.useState(false);
  const [savedVaults, setSavedVaults] = React.useState<SavedVaultSummary[]>([]);
  const [vaultSwitcherBusyId, setVaultSwitcherBusyId] = React.useState<string | null>(null);
  // Modals: New Folder / Rename-Move / Delete Confirmation
  const [newFolderModal, setNewFolderModal] = React.useState<{ open: boolean; name: string }>({
    open: false,
    name: "",
  });
  const [renameModal, setRenameModal] = React.useState<{
    file: VaultFileRecord | null;
    targetPath: string;
  }>({ file: null, targetPath: "" });
  const [deleteTarget, setDeleteTarget] = React.useState<VaultFileRecord | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = React.useState<string | null>(null);

  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  const saveTimerRef = React.useRef<number | null>(null);
  const pendingWriteRef = React.useRef<{ path: string; content: string } | null>(null);
  const saveStateRef = React.useRef(saveState);
  const vaultStatusRef = React.useRef(vaultState.status);
  const filesRef = React.useRef(vaultState.files);
  const newFolderInputRef = React.useRef<HTMLInputElement | null>(null);
  const renamePathInputRef = React.useRef<HTMLInputElement | null>(null);
  const deleteNoteCancelRef = React.useRef<HTMLButtonElement | null>(null);
  const deleteFolderCancelRef = React.useRef<HTMLButtonElement | null>(null);
  const lastFocusSyncRef = React.useRef(0);

  // Restore saved Obsidian-like vault handle / browser cache on mount & load browser global config
  React.useEffect(() => {
    let cancelled = false;
    void restoreSavedVault().then(async (next) => {
      if (cancelled) return;
      setGlobalConfig(readGlobalConfig());
      setVaultState(next);
      setHydrating(false);
      if (next.config) {
        const eff = resolveEffectiveSettings(next.config);
        setTheme(eff.theme);
      }
      if (next.status === "ready") {
        const list = await listSavedVaults();
        if (!cancelled) {
          setSavedVaults(list);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [setTheme]);

  // Ctrl+K / Cmd+K Quick Search Palette
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const refreshVault = React.useCallback(async () => {
    try {
      const next = await loadVaultSnapshot();
      setVaultState(next);
      setWorkspaceError(null);
      return next;
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not read files from local vault.",
      );
      return null;
    }
  }, []);

  const syncLocalSnapshot = React.useCallback(async () => {
    const cached = getCachedVaultSnapshot();
    if (cached) {
      setVaultState(cached);
      return cached;
    }
    return refreshVault();
  }, [refreshVault]);

  const flushPendingSave = React.useCallback(async (): Promise<boolean> => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingWriteRef.current;
    if (!pending) return true;
    setSaveState("saving");
    try {
      const updatedConfig = await saveVaultFile(pending.path, pending.content);
      const hasNewerDraft = pendingWriteRef.current !== pending;
      if (!hasNewerDraft) {
        pendingWriteRef.current = null;
      }
      const cached = getCachedVaultSnapshot();
      const next = cached ?? (await loadVaultSnapshot());
      setVaultState({
        ...next,
        config: updatedConfig ?? next.config,
      });
      if (!hasNewerDraft) {
        setSaveState("saved");
      } else {
        setSaveState("dirty");
      }
      setWorkspaceError(null);
      return true;
    } catch (err) {
      setSaveState("error");
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : "Failed to save note to local disk. Check folder permissions and retry.",
      );
      return false;
    }
  }, []);

  const effectiveSettings = React.useMemo(() => {
    return vaultState.config ? resolveEffectiveSettings(vaultState.config) : DEFAULT_VAULT_SETTINGS;
  }, [vaultState.config]);

  const activeVaultIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    activeVaultIdRef.current = vaultState.config?.vaultId ?? null;
  }, [vaultState.config?.vaultId]);

  // Multi-tab sync: silently refresh when another open tab saves/deletes/renames or grants access.
  React.useEffect(() => {
    let syncTimer: number | null = null;
    const scheduleRefresh = () => {
      if (pendingWriteRef.current !== null) return;
      if (syncTimer !== null) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        syncTimer = null;
        if (pendingWriteRef.current === null) {
          void refreshVault();
        }
      }, 180);
    };
    const unsubscribe = subscribeVaultSyncEvents((event) => {
      const currentVaultId = activeVaultIdRef.current;
      if (!currentVaultId || event.vaultId !== currentVaultId) return;
      scheduleRefresh();
    });
    const unsubscribeLocal = subscribeLocalVaultSyncEvents((event) => {
      if (event.source !== "p2p") return;
      const currentVaultId = activeVaultIdRef.current;
      if (!currentVaultId || event.vaultId !== currentVaultId) return;
      scheduleRefresh();
    });
    return () => {
      unsubscribe();
      unsubscribeLocal();
      if (syncTimer !== null) window.clearTimeout(syncTimer);
    };
  }, [refreshVault]);

  // Device-to-device P2P sync lifecycle: keeps local CRDT cache warm for offline edits and
  // defers incoming remote deltas while the active editor has unsaved changes.
  React.useEffect(() => {
    vaultP2P.setDraftPendingChecker(
      () =>
        pendingWriteRef.current !== null ||
        saveTimerRef.current !== null ||
        saveStateRef.current === "dirty" ||
        saveStateRef.current === "saving",
    );
    const unsubscribe = vaultP2P.subscribe((next) => {
      setP2pConnectedCount(next.peers.filter((peer) => peer.state === "connected").length);
    });
    return () => {
      unsubscribe();
      vaultP2P.setDraftPendingChecker(() => false);
      vaultP2P.stop();
    };
  }, []);

  const activeVaultIdForP2p =
    vaultState.status === "ready" ? (vaultState.config?.vaultId ?? null) : null;
  React.useEffect(() => {
    if (!activeVaultIdForP2p) {
      vaultP2P.stop();
      return;
    }
    void vaultP2P.start(activeVaultIdForP2p);
  }, [activeVaultIdForP2p]);

  const autoSaveMsRef = React.useRef(effectiveSettings.autoSaveMs);

  const routePageId = React.useMemo(
    () => (routePageSlug ? extractPageIdFromSlug(routePageSlug) : null),
    [routePageSlug],
  );

  const activeNotePath = React.useMemo(() => {
    if (routePageId) {
      const vaultId = vaultState.config?.vaultId;
      const byId = vaultState.files.find((f) => getVaultPageId(f, vaultId) === routePageId);
      if (byId) return byId.path;
    }
    if (!noteQuery) return null;
    const clean = normalizeVaultPath(noteQuery);
    return vaultState.files.some((f) => f.path === clean) ? clean : null;
  }, [noteQuery, routePageId, vaultState.config?.vaultId, vaultState.files]);

  const hasActiveRouteNote = Boolean(noteQuery || routePageSlug);

  const activeFile = React.useMemo(() => {
    if (!activeNotePath) return null;
    return vaultState.files.find((f) => f.path === activeNotePath) ?? null;
  }, [activeNotePath, vaultState.files]);

  const favoriteFiles = React.useMemo(
    () => vaultState.files.filter((f) => f.pinned),
    [vaultState.files],
  );
  const canvasFiles = React.useMemo(
    () => vaultState.files.filter((f) => isCanvasFilePath(f.path)),
    [vaultState.files],
  );
  const displayedEditorFile = React.useMemo(
    () => activeFile ?? (routeMode === "canvas" ? (canvasFiles[0] ?? null) : null),
    [activeFile, routeMode, canvasFiles],
  );
  const displayedEditorPathRef = React.useRef<string | null>(null);
  const confirmBeforeDeleteRef = React.useRef(globalConfig.confirmBeforeDelete);
  const [liveIconOverride, setLiveIconOverride] = React.useState<{
    path: string;
    icon: string | null;
  } | null>(null);
  const [liveTitleOverride, setLiveTitleOverride] = React.useState<{
    path: string;
    title: string;
  } | null>(null);
  const originalFaviconsRef = React.useRef<Array<{
    el: HTMLLinkElement;
    href: string;
    type: string | null;
    sizes: string | null;
  }> | null>(null);

  const activePageFaviconIcon = React.useMemo(() => {
    if (!displayedEditorFile) return null;
    if (liveIconOverride && liveIconOverride.path === displayedEditorFile.path) {
      return liveIconOverride.icon;
    }
    return displayedEditorFile.icon ?? null;
  }, [displayedEditorFile, liveIconOverride]);

  const activeDocumentTitle = React.useMemo(() => {
    if (displayedEditorFile) {
      const rawTitle =
        liveTitleOverride && liveTitleOverride.path === displayedEditorFile.path
          ? liveTitleOverride.title
          : displayedEditorFile.title;
      return `${getVisiblePageTitle(rawTitle)} | Threadboard`;
    }
    if (routeMode === "recent") {
      return "Library — Recent & Favorite Markdown Pages | Threadboard";
    }
    if (routeMode === "canvas") {
      return "Canvas — Infinite Excalidraw Workspace | Threadboard";
    }
    if (routeMode === "map") {
      return "Map — Interactive Vault Knowledge Graph | Threadboard";
    }
    if (hasActiveRouteNote) return null;
    return "Home — Local Markdown Vault & Block Workspace | Threadboard";
  }, [displayedEditorFile, hasActiveRouteNote, liveTitleOverride, routeMode]);

  React.useEffect(() => {
    if (typeof document === "undefined" || !activeDocumentTitle) return;
    if (document.title !== activeDocumentTitle) {
      document.title = activeDocumentTitle;
    }
  }, [activeDocumentTitle]);

  const handleActiveIconChange = React.useCallback(
    (nextIcon: string | null, sourcePath?: string) => {
      const targetPath = sourcePath ?? displayedEditorPathRef.current;
      if (!targetPath) return;
      setLiveIconOverride({ path: targetPath, icon: nextIcon });
    },
    [],
  );

  const activeSectionFavicon = React.useMemo<string>(() => {
    if (displayedEditorFile) {
      if (isCanvasFilePath(displayedEditorFile.path)) return SECTION_FAVICON_DATA_URLS.canvas;
      if (isDatabaseFilePath(displayedEditorFile.path)) return SECTION_FAVICON_DATA_URLS.database;
      return SECTION_FAVICON_DATA_URLS.file;
    }
    if (routeMode === "recent") return SECTION_FAVICON_DATA_URLS.library;
    if (routeMode === "canvas") return SECTION_FAVICON_DATA_URLS.canvas;
    if (routeMode === "map") return SECTION_FAVICON_DATA_URLS.map;
    if (hasActiveRouteNote) return SECTION_FAVICON_DATA_URLS.file;
    return SECTION_FAVICON_DATA_URLS.home;
  }, [displayedEditorFile, hasActiveRouteNote, routeMode]);

  // Sync browser tab favicon: custom page emoji/image -> section icon -> default logo.
  React.useEffect(() => {
    if (typeof document === "undefined") return;

    const getIconLinks = (): HTMLLinkElement[] => {
      const existing = Array.from(
        document.head.querySelectorAll<HTMLLinkElement>(
          'link[rel="icon"], link[rel="shortcut icon"]',
        ),
      );
      if (existing.length > 0) return existing;
      const created = document.createElement("link");
      created.rel = "icon";
      created.href = "/logo-128.webp";
      document.head.appendChild(created);
      return [created];
    };

    if (!originalFaviconsRef.current) {
      originalFaviconsRef.current = getIconLinks().map((el) => ({
        el,
        href: el.getAttribute("href") ?? "/logo-128.webp",
        type: el.getAttribute("type"),
        sizes: el.getAttribute("sizes"),
      }));
    }

    const restoreDefaultLogo = () => {
      const originals = originalFaviconsRef.current ?? [];
      for (const entry of originals) {
        entry.el.setAttribute("href", entry.href);
        if (entry.type !== null) entry.el.setAttribute("type", entry.type);
        else entry.el.removeAttribute("type");
        if (entry.sizes !== null) entry.el.setAttribute("sizes", entry.sizes);
        else entry.el.removeAttribute("sizes");
      }
    };

    const setCustomFavicon = (href: string, type?: string) => {
      const links = originalFaviconsRef.current?.map((entry) => entry.el) ?? getIconLinks();
      for (const link of links) {
        link.setAttribute("href", href);
        if (type) link.setAttribute("type", type);
        else link.removeAttribute("type");
        link.removeAttribute("sizes");
      }
    };

    const display = getPageIconDisplay(activePageFaviconIcon);
    if (!display) {
      if (activeSectionFavicon) {
        setCustomFavicon(activeSectionFavicon, "image/svg+xml");
      } else {
        restoreDefaultLogo();
      }
      return;
    }

    if (display.kind === "glyph") {
      setCustomFavicon(buildEmojiFaviconDataUrl(display.value), "image/svg+xml");
      return;
    }

    let cancelled = false;
    void Promise.resolve(
      isModusAssetUrl(display.source) ? resolveVaultAssetUrl(display.source) : display.source,
    ).then((url) => {
      if (!cancelled) {
        setCustomFavicon(url);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activePageFaviconIcon, activeSectionFavicon]);

  React.useEffect(() => {
    return () => {
      const originals = originalFaviconsRef.current;
      if (!originals) return;
      for (const entry of originals) {
        entry.el.setAttribute("href", entry.href);
        if (entry.type !== null) entry.el.setAttribute("type", entry.type);
        else entry.el.removeAttribute("type");
        if (entry.sizes !== null) entry.el.setAttribute("sizes", entry.sizes);
        else entry.el.removeAttribute("sizes");
      }
    };
  }, []);

  React.useEffect(() => {
    saveStateRef.current = saveState;
    vaultStatusRef.current = vaultState.status;
    filesRef.current = vaultState.files;
    autoSaveMsRef.current = effectiveSettings.autoSaveMs;
    displayedEditorPathRef.current = displayedEditorFile?.path ?? null;
    confirmBeforeDeleteRef.current = globalConfig.confirmBeforeDelete;
  }, [
    saveState,
    vaultState.status,
    vaultState.files,
    effectiveSettings.autoSaveMs,
    displayedEditorFile,
    globalConfig.confirmBeforeDelete,
  ]);

  const vaultTree = React.useMemo(
    () => buildVaultTree(vaultState.files, vaultState.folders),
    [vaultState.files, vaultState.folders],
  );

  React.useEffect(() => {
    if (vaultState.status !== "ready" || !activeFile) return;
    if (typeof window === "undefined") return;
    if (routeMode === "overview" && noteQuery && !routePageSlug && !isStaticAppTarget()) {
      const canonical = buildVaultPagePath({
        vaultName: vaultState.vaultName || "workspace",
        title: activeFile.title,
        pageId: getVaultPageId(activeFile, vaultState.config?.vaultId),
      });
      router.replace(canonical);
    }
  }, [
    activeFile,
    noteQuery,
    routeMode,
    routePageSlug,
    router,
    vaultState.config?.vaultId,
    vaultState.status,
    vaultState.vaultName,
  ]);

  // Keep native document-app history: remember Home base and flush edits on browser Back
  React.useEffect(() => {
    if (routeMode === "overview" && !hasActiveRouteNote && typeof window !== "undefined") {
      window.sessionStorage.setItem("modus:home-history", "1");
    }
  }, [hasActiveRouteNote, routeMode]);

  const resolvePageUrl = React.useCallback(
    (notePath: string, titleOverride?: string) => {
      if (isStaticAppTarget()) {
        return `/home/?note=${encodeURIComponent(notePath)}`;
      }
      const file =
        filesRef.current.find((f) => f.path === notePath) ??
        getCachedVaultSnapshot()?.files.find((f) => f.path === notePath);
      const vaultId = vaultState.config?.vaultId;
      const vaultName = vaultState.vaultName || routeWorkspaceSlug || "workspace";
      const pageId = getVaultPageId(file ?? { path: notePath }, vaultId);
      const title = titleOverride !== undefined ? titleOverride : (file?.title ?? "");
      return buildVaultPagePath({ vaultName, title, pageId });
    },
    [routeWorkspaceSlug, vaultState.config?.vaultId, vaultState.vaultName],
  );

  const openFileInWorkspace = React.useCallback(
    (
      notePath: string,
      titleOverride?: string,
      query?: { showMoveTo?: boolean; saveParent?: boolean },
    ) => {
      let url = resolvePageUrl(notePath, titleOverride);
      if (query?.showMoveTo || query?.saveParent) {
        if (isStaticAppTarget()) {
          const params = new URLSearchParams({ note: notePath });
          if (query.showMoveTo) params.set("showMoveTo", "true");
          if (query.saveParent) params.set("saveParent", "true");
          url = `/home/?${params.toString()}`;
        } else {
          const vaultName = vaultState.vaultName || routeWorkspaceSlug || "workspace";
          const file =
            filesRef.current.find((f) => f.path === notePath) ??
            getCachedVaultSnapshot()?.files.find((f) => f.path === notePath);
          const pageId = getVaultPageId(file ?? { path: notePath }, vaultState.config?.vaultId);
          const title = titleOverride !== undefined ? titleOverride : (file?.title ?? "");
          url = buildVaultPagePath({
            vaultName,
            title,
            pageId,
            query: {
              showMoveTo: query.showMoveTo ? "true" : undefined,
              saveParent: query.saveParent ? "true" : undefined,
            },
          });
        }
      }
      const hasHomeBase =
        typeof window !== "undefined" &&
        window.sessionStorage.getItem("modus:home-history") === "1";
      // Never stack open files in browser history; Back should close the file and return Home
      if (hasActiveRouteNote || (routeMode !== "overview" && hasHomeBase)) {
        router.replace(url);
      } else {
        router.push(url);
      }
    },
    [
      hasActiveRouteNote,
      resolvePageUrl,
      routeMode,
      routeWorkspaceSlug,
      router,
      vaultState.config?.vaultId,
      vaultState.vaultName,
    ],
  );

  // Sync the active URL slug and browser tab title seamlessly when the user edits the page title
  const handleActiveTitleChange = React.useCallback(
    (nextTitle: string, sourcePath?: string) => {
      const targetPath = sourcePath ?? displayedEditorPathRef.current;
      if (!targetPath || typeof window === "undefined") return;
      setLiveTitleOverride({ path: targetPath, title: nextTitle });
      let nextUrl = resolvePageUrl(targetPath, nextTitle);
      const existingParams = new URLSearchParams(window.location.search);
      const preserved = new URLSearchParams();
      if (existingParams.get("showMoveTo") === "true") preserved.set("showMoveTo", "true");
      if (existingParams.get("saveParent") === "true") preserved.set("saveParent", "true");
      const suffix = preserved.toString();
      if (suffix) nextUrl = `${nextUrl}?${suffix}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== nextUrl && window.location.pathname.startsWith("/p/")) {
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    },
    [resolvePageUrl],
  );

  const handleCloseActiveFile = React.useCallback(async () => {
    await flushPendingSave();
    const hasHomeBase =
      typeof window !== "undefined" && window.sessionStorage.getItem("modus:home-history") === "1";
    if (hasActiveRouteNote && hasHomeBase && routeMode === "overview") {
      router.back();
      return;
    }
    router.replace("/home");
  }, [flushPendingSave, hasActiveRouteNote, routeMode, router]);

  const navigateToNote = React.useCallback(
    async (notePath: string) => {
      await flushPendingSave();
      const target = filesRef.current.find((f) => f.path === notePath);
      if (target) {
        try {
          const nextCfg = await recordRecentNoteOpen(target);
          if (nextCfg) {
            setVaultState((prev) => ({ ...prev, config: nextCfg }));
          }
        } catch {
          // Recording recents is non-blocking; still open the note cleanly
        }
      }
      openFileInWorkspace(notePath);
    },
    [flushPendingSave, openFileInWorkspace],
  );

  const handleMarkdownChange = React.useCallback(
    (nextContent: string, sourcePath?: string) => {
      const targetPath = sourcePath ?? displayedEditorPathRef.current;
      if (!targetPath) return;

      pendingWriteRef.current = { path: targetPath, content: nextContent };
      setSaveState((prev) => (prev === "dirty" ? prev : "dirty"));

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      const delay = autoSaveMsRef.current || 500;
      saveTimerRef.current = window.setTimeout(() => {
        void flushPendingSave();
      }, delay);
    },
    [flushPendingSave],
  );

  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (
        pendingWriteRef.current ||
        saveStateRef.current === "dirty" ||
        saveStateRef.current === "saving"
      ) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onFocusSync = () => {
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 5000) return;
      if (
        vaultStatusRef.current === "ready" &&
        !pendingWriteRef.current &&
        saveStateRef.current === "saved"
      ) {
        lastFocusSyncRef.current = now;
        void loadVaultSnapshot()
          .then((next) => {
            if (next.status === "ready" && !pendingWriteRef.current) {
              setVaultState(next);
            }
          })
          .catch(() => {
            // Non-blocking background sync; user can manually refresh if disk access fails.
          });
      }
    };
    const onPopState = () => {
      void flushPendingSave();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("focus", onFocusSync);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("focus", onFocusSync);
      window.removeEventListener("popstate", onPopState);
    };
  }, [flushPendingSave]);

  React.useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const handleOpenWikiLink = async (rawTarget: string) => {
    try {
      const found = resolveVaultTarget(vaultState.files, rawTarget);
      if (found) {
        await navigateToNote(found.path);
        return;
      }
      const isCanvasTarget = isCanvasFilePath(rawTarget);
      const cleanStem = stripVaultExtension(normalizeVaultPath(rawTarget));
      await flushPendingSave();
      const createdPath = await createVaultNote("", cleanStem, undefined, {
        kind: isCanvasTarget ? "canvas" : "note",
      });
      await syncLocalSnapshot();
      setWorkspaceError(null);
      openFileInWorkspace(createdPath, cleanStem);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not open or create linked note.",
      );
    }
  };

  const handleCreateFileDirect = React.useCallback(
    async (kind: "note" | "canvas" | "database", folder = "") => {
      try {
        await flushPendingSave();
        const targetFolder = folder || (saveParent ? readSavedParentFolder() : "");
        const createdPath = await createVaultNote(targetFolder, "", undefined, { kind });
        await syncLocalSnapshot();
        setWorkspaceError(null);
        openFileInWorkspace(createdPath, kind === "note" ? "" : undefined, {
          showMoveTo: true,
          saveParent: true,
        });
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : "Could not create file.");
      }
    },
    [flushPendingSave, openFileInWorkspace, saveParent, syncLocalSnapshot],
  );

  const handleOpenOrCreateCanvas = async (sourceFile: VaultFileRecord) => {
    try {
      await flushPendingSave();
      const linkedOutgoing = getOutgoingLinksForFile(vaultState.files, sourceFile).find((f) =>
        isCanvasFilePath(f.path),
      );
      if (linkedOutgoing) {
        await navigateToNote(linkedOutgoing.path);
        return;
      }
      const linkedIncoming = getBacklinksForFile(vaultState.files, sourceFile.path).find((f) =>
        isCanvasFilePath(f.path),
      );
      if (linkedIncoming) {
        await navigateToNote(linkedIncoming.path);
        return;
      }

      const sourceLabel = sourceFile.title.trim() || "New page";
      const createdPath = await createVaultNote(
        sourceFile.folder,
        `${sourceLabel} Canvas`,
        undefined,
        {
          kind: "canvas",
          linkedTargets: sourceFile.title.trim() ? [sourceFile.title] : [],
        },
      );
      await syncLocalSnapshot();
      setWorkspaceError(null);
      openFileInWorkspace(createdPath);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not open or create linked canvas.",
      );
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderModal.name.trim()) return;
    try {
      await createVaultFolder(newFolderModal.name);
      setNewFolderModal({ open: false, name: "" });
      await syncLocalSnapshot();
      setWorkspaceError(null);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not create folder on disk.");
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameModal.file || !renameModal.targetPath.trim()) return;
    try {
      await flushPendingSave();
      const oldPath = renameModal.file.path;
      const nextPath = await renameOrMoveVaultNote(oldPath, renameModal.targetPath);
      setRenameModal({ file: null, targetPath: "" });
      await syncLocalSnapshot();
      setWorkspaceError(null);
      if (activeNotePath === oldPath) {
        openFileInWorkspace(nextPath);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not rename or move page.");
    }
  };

  const handleMoveNoteToFolder = React.useCallback(
    async (targetFile: VaultFileRecord, targetFolder: string) => {
      const cleanFolder = targetFolder.trim().replace(/^\/+|\/+$/g, "");
      if (cleanFolder === targetFile.folder) return;
      try {
        await flushPendingSave();
        const oldPath = targetFile.path;
        const targetPath = cleanFolder ? `${cleanFolder}/${targetFile.name}` : targetFile.name;
        const nextPath = await renameOrMoveVaultNote(oldPath, targetPath);
        if (saveParent) {
          writeSavedParentFolder(cleanFolder);
        }
        await syncLocalSnapshot();
        setWorkspaceError(null);
        if (activeNotePath === oldPath) {
          openFileInWorkspace(nextPath, undefined, saveParent ? { saveParent: true } : undefined);
        }
      } catch (err) {
        setWorkspaceError(
          err instanceof Error ? err.message : "Could not move page to selected folder.",
        );
      }
    },
    [activeNotePath, flushPendingSave, openFileInWorkspace, saveParent, syncLocalSnapshot],
  );

  const executeDeleteNote = React.useCallback(
    async (target: VaultFileRecord) => {
      try {
        const targetPath = target.path;
        if (pendingWriteRef.current?.path === targetPath) {
          pendingWriteRef.current = null;
        }
        await deleteVaultNote(targetPath);
        setDeleteTarget(null);
        await syncLocalSnapshot();
        setWorkspaceError(null);
        if (activeNotePath === targetPath) {
          setSaveState("saved");
          void handleCloseActiveFile();
        }
      } catch (err) {
        setDeleteTarget(null);
        setWorkspaceError(err instanceof Error ? err.message : "Could not delete page from disk.");
      }
    },
    [activeNotePath, handleCloseActiveFile, syncLocalSnapshot],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await executeDeleteNote(deleteTarget);
  };

  const executeDeleteFolder = React.useCallback(
    async (targetFolder: string) => {
      try {
        if (
          pendingWriteRef.current &&
          pendingWriteRef.current.path.startsWith(`${targetFolder}/`)
        ) {
          pendingWriteRef.current = null;
        }
        await deleteVaultFolder(targetFolder);
        setDeleteFolderTarget(null);
        await syncLocalSnapshot();
        setWorkspaceError(null);
        if (
          activeNotePath &&
          (activeNotePath === targetFolder || activeNotePath.startsWith(`${targetFolder}/`))
        ) {
          setSaveState("saved");
          void handleCloseActiveFile();
        }
      } catch (err) {
        setDeleteFolderTarget(null);
        setWorkspaceError(
          err instanceof Error ? err.message : "Could not delete folder from local disk.",
        );
      }
    },
    [activeNotePath, handleCloseActiveFile, syncLocalSnapshot],
  );

  const handleConfirmDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    await executeDeleteFolder(deleteFolderTarget);
  };

  const requestDeleteNote = React.useCallback(
    (target: VaultFileRecord) => {
      if (!confirmBeforeDeleteRef.current) {
        void executeDeleteNote(target);
        return;
      }
      setDeleteTarget(target);
    },
    [executeDeleteNote],
  );

  const requestDeleteFolder = React.useCallback(
    (folderPath: string) => {
      if (!confirmBeforeDeleteRef.current) {
        void executeDeleteFolder(folderPath);
        return;
      }
      setDeleteFolderTarget(folderPath);
    },
    [executeDeleteFolder],
  );

  const handleImportFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    try {
      let lastImported = "";
      for (const f of Array.from(fileList)) {
        if (!f.name.toLowerCase().endsWith(".md") && !f.type.includes("markdown")) continue;
        const text = await f.text();
        const targetName = await findAvailableNotePath(normalizeVaultPath(f.name));
        await saveVaultFile(targetName, text, { requestPermission: true });
        lastImported = targetName;
      }
      await syncLocalSnapshot();
      setWorkspaceError(null);
      if (lastImported) {
        openFileInWorkspace(lastImported);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not import Markdown files.");
    }
  };

  const handleConfigUpdated = (nextCfg: ModusVaultConfig) => {
    setVaultState((prev) => ({
      ...prev,
      vaultPath: nextCfg.vaultPath,
      vaultName: nextCfg.vaultName,
      config: nextCfg,
    }));
  };

  const handleSyncDiskPermission = async () => {
    try {
      const next = await grantSavedVaultPermission();
      await applyConnectedVaultState(next, false);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not grant disk access permission.",
      );
    }
  };

  const applyConnectedVaultState = async (next: VaultConnectionState, resetActiveNote = false) => {
    setVaultState(next);
    setSaveState("saved");
    setWorkspaceError(null);
    setGlobalConfig(readGlobalConfig());
    if (next.config) {
      const eff = resolveEffectiveSettings(next.config);
      setTheme(eff.theme);
    }
    const list = await listSavedVaults();
    setSavedVaults(list);
    setVaultSwitcherOpen(false);
    setRevisitOnboarding(false);
    if (resetActiveNote && hasActiveRouteNote) {
      router.replace(routeMode === "overview" ? "/home" : "/library");
    }
  };

  const handleSwitchSavedVault = async (vaultId: string) => {
    setVaultSwitcherBusyId(vaultId);
    try {
      await flushPendingSave();
      const next = await switchSavedVault(vaultId);
      await applyConnectedVaultState(next, true);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not switch to the selected vault.",
      );
    } finally {
      setVaultSwitcherBusyId(null);
    }
  };

  const handleCreateOrOpenVaultInWorkspace = async () => {
    setVaultSwitcherBusyId("__NEW__");
    try {
      await flushPendingSave();
      const next = await connectDiskVault();
      await applyConnectedVaultState(next, true);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setWorkspaceError(
          err instanceof Error ? err.message : "Could not connect or create vault folder.",
        );
      }
    } finally {
      setVaultSwitcherBusyId(null);
    }
  };

  const handleToggleFavorite = React.useCallback(async (target: VaultFileRecord) => {
    try {
      const updated = await togglePinnedNote(target.path);
      const cached = getCachedVaultSnapshot();
      const next = cached ?? (await loadVaultSnapshot());
      setVaultState({ ...next, config: updated ?? next.config });
      setWorkspaceError(null);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not update Favorites.");
    }
  }, []);

  const handleToggleFolder = React.useCallback((fp: string) => {
    setExpandedFolders((prev) => ({ ...prev, [fp]: !(prev[fp] ?? true) }));
  }, []);

  const handleSelectNote = React.useCallback(
    (np: string) => {
      void navigateToNote(np);
    },
    [navigateToNote],
  );

  const handleNewNoteInFolder = React.useCallback(
    (fp: string) => {
      void handleCreateFileDirect("note", fp);
    },
    [handleCreateFileDirect],
  );

  const handleOpenRenameModal = React.useCallback((target: VaultFileRecord) => {
    setRenameModal({ file: target, targetPath: target.path });
  }, []);

  const handleDuplicatePage = React.useCallback(
    async (target: VaultFileRecord) => {
      try {
        await flushPendingSave();
        const latestContent =
          pendingWriteRef.current?.path === target.path
            ? pendingWriteRef.current.content
            : (filesRef.current.find((f) => f.path === target.path)?.content ?? target.content);
        const newId = generatePageId();
        let nextContent = latestContent;
        const fmMatch = nextContent.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        if (fmMatch) {
          if (/^id:\s*.*$/im.test(fmMatch[1])) {
            const updatedFm = fmMatch[1].replace(/^id:\s*.*$/im, `id: ${newId}`);
            nextContent = `---\n${updatedFm}\n---${nextContent.slice(fmMatch[0].length)}`;
          } else {
            nextContent = `---\nid: ${newId}\n${fmMatch[1]}\n---${nextContent.slice(fmMatch[0].length)}`;
          }
        } else {
          nextContent = `---\nid: ${newId}\n---\n\n${nextContent}`;
        }
        const trimmedTitle = target.title.trim();
        const copyTitle = trimmedTitle ? `${trimmedTitle} (copy)` : "";
        if (copyTitle) {
          const h1Re = /^[ \t]*#[ \t]+[^\r\n]*/m;
          if (h1Re.test(nextContent)) {
            nextContent = nextContent.replace(h1Re, `# ${copyTitle}`);
          }
        }
        const createdPath = await createVaultNote(target.folder, copyTitle, nextContent, {
          kind: isCanvasFilePath(target.path)
            ? "canvas"
            : isDatabaseFilePath(target.path)
              ? "database"
              : "note",
        });
        await syncLocalSnapshot();
        setWorkspaceError(null);
        openFileInWorkspace(createdPath, copyTitle);
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : "Could not duplicate page.");
      }
    },
    [flushPendingSave, openFileInWorkspace, syncLocalSnapshot],
  );

  const handleRetrySave = React.useCallback(() => {
    void flushPendingSave();
  }, [flushPendingSave]);

  const handleOpenGraphMap = React.useCallback(() => {
    if (hasActiveRouteNote || routeMode !== "overview") {
      router.replace("/map");
    } else {
      router.push("/map");
    }
  }, [hasActiveRouteNote, routeMode, router]);

  const handleDownloadActiveFile = React.useCallback(() => {
    if (!displayedEditorFile) return;
    const latestContent =
      pendingWriteRef.current?.path === displayedEditorFile.path
        ? pendingWriteRef.current.content
        : displayedEditorFile.content;
    downloadMarkdownFile({ ...displayedEditorFile, content: latestContent });
  }, [displayedEditorFile]);

  if (hydrating) {
    return (
      <VaultWorkspaceSkeleton
        mode={routeMode === "overview" ? "home" : routeMode === "recent" ? "library" : routeMode}
      />
    );
  }

  if (vaultState.status !== "ready" || !vaultState.config || revisitOnboarding) {
    return (
      <div className="min-h-dvh overflow-x-clip bg-background text-foreground">
        <VaultOnboarding
          state={revisitOnboarding ? { ...vaultState, status: "uninitialized" } : vaultState}
          onCancel={revisitOnboarding ? () => setRevisitOnboarding(false) : undefined}
          onConnected={(next) => {
            setRevisitOnboarding(false);
            void applyConnectedVaultState(next, false);
          }}
        />
      </div>
    );
  }

  const isCanvasActive = displayedEditorFile ? isCanvasFilePath(displayedEditorFile.path) : false;
  const isDatabaseActive = displayedEditorFile
    ? isDatabaseFilePath(displayedEditorFile.path)
    : false;
  const usesViewportCanvasShell = Boolean(
    displayedEditorFile || routeMode === "map" || routeMode === "canvas",
  );

  const deleteFolderStats = deleteFolderTarget
    ? {
        notes: vaultState.files.filter(
          (f) => f.folder === deleteFolderTarget || f.folder.startsWith(`${deleteFolderTarget}/`),
        ).length,
        subfolders: vaultState.folders.filter(
          (dir) => dir !== deleteFolderTarget && dir.startsWith(`${deleteFolderTarget}/`),
        ).length,
      }
    : null;

  return (
    <SidebarProvider>
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-foreground focus:outline-2 focus:outline-brand-purple"
      >
        Skip to main content
      </a>
      <Sidebar collapsible="icon">
        <SidebarHeader className="gap-2 p-2.5 pb-1.5">
          <div className="flex items-center justify-between gap-1 group-data-[collapsible=icon]:flex-col">
            <SidebarTrigger className="size-7 shrink-0 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
            <div className="flex items-center gap-0.5 group-data-[collapsible=icon]:flex-col">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={
                  p2pConnectedCount > 0
                    ? `Device sync (${p2pConnectedCount} connected)`
                    : "Device sync"
                }
                title={
                  p2pConnectedCount > 0
                    ? `Device sync (${p2pConnectedCount} connected)`
                    : "Device-to-device sync (Beta)"
                }
                onClick={() => setP2pDialogOpen(true)}
                className="relative size-7 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
              >
                <PikaIcon icon={LaptopIcon} className="size-4" aria-hidden="true" />
                {p2pConnectedCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 size-1.5 rounded-full bg-brand-purple"
                  />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Sync vault from disk"
                title="Sync vault from disk"
                onClick={() => void refreshVault()}
                className="size-7 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
              >
                <PikaIcon icon={RefreshIcon} className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="New page"
                title="New page"
                onClick={() => void handleCreateFileDirect("note")}
                className="size-7 shrink-0 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <PikaIcon icon={PencilEditIcon} className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 w-full cursor-pointer items-center justify-between rounded-md border border-sidebar-border bg-background/55 px-2.5 text-[12.5px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
          >
            <span className="flex min-w-0 items-center gap-2">
              <PikaIcon icon={SearchIcon} className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search pages</span>
            </span>
            <kbd className="rounded bg-sidebar-accent px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              Ctrl+K
            </kbd>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Search pages"
            title="Search pages (Ctrl+K)"
            onClick={() => setSearchOpen(true)}
            className="hidden size-8 self-center text-muted-foreground hover:text-foreground group-data-[collapsible=icon]:flex"
          >
            <PikaIcon
              data-icon="inline-start"
              icon={SearchIcon}
              className="size-4"
              aria-hidden="true"
            />
          </Button>

          <label htmlFor="import-markdown-files" className="sr-only">
            Import Markdown files
          </label>
          <input
            ref={importInputRef}
            id="import-markdown-files"
            type="file"
            accept=".md,text/markdown"
            multiple
            tabIndex={-1}
            className="hidden"
            onChange={(e) => {
              void handleImportFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </SidebarHeader>

        <SidebarContent>
          {/* Primary Notion-Style Navigation */}
          <SidebarGroup className="py-1">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "overview" && !activeFile}
                    aria-current={routeMode === "overview" && !activeFile ? "page" : undefined}
                    render={
                      <Link
                        href="/home"
                        replace={hasActiveRouteNote || routeMode !== "overview"}
                        aria-label="Home"
                      />
                    }
                  >
                    <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
                    <span>Home</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "recent" && !activeFile}
                    aria-current={routeMode === "recent" && !activeFile ? "page" : undefined}
                    render={
                      <Link
                        href="/library"
                        replace={hasActiveRouteNote || routeMode !== "overview"}
                        aria-label="Library"
                      />
                    }
                  >
                    <PikaIcon
                      icon={LayoutGridStackLeftIcon}
                      className="size-4"
                      aria-hidden="true"
                    />
                    <span>Library</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "canvas" || isCanvasActive}
                    aria-current={routeMode === "canvas" && !activeFile ? "page" : undefined}
                    render={
                      <Link
                        href="/canvas"
                        replace={hasActiveRouteNote || routeMode !== "overview"}
                        aria-label="Canvas"
                      />
                    }
                  >
                    <PikaIcon icon={LayerThreeIcon} className="size-4" aria-hidden="true" />
                    <span>Canvas</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "map" && !activeFile}
                    aria-current={routeMode === "map" && !activeFile ? "page" : undefined}
                    render={
                      <Link
                        href="/map"
                        replace={hasActiveRouteNote || routeMode !== "overview"}
                        aria-label="Vault Map"
                      />
                    }
                  >
                    <PikaIcon icon={MapIcon} className="size-4" aria-hidden="true" />
                    <span>Map</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
                  <SidebarMenuButton
                    type="button"
                    onClick={() =>
                      void handleCreateFileDirect(routeMode === "canvas" ? "canvas" : "note")
                    }
                  >
                    <PikaIcon icon={PencilEditIcon} className="size-4" aria-hidden="true" />
                    <span>New page</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
                  <SidebarMenuButton
                    type="button"
                    onClick={() => void handleCreateFileDirect("database")}
                  >
                    <PikaIcon icon={DatabaseIcon} className="size-4" aria-hidden="true" />
                    <span>New database</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Favorites Section */}
          {favoriteFiles.length > 0 && (
            <SidebarGroup className="py-1.5">
              <SidebarGroupLabel className="text-[11px] font-medium text-muted-foreground">
                Favorites
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {favoriteFiles.map((file) => (
                    <SidebarMenuItem key={`fav:${file.path}`}>
                      <SidebarMenuButton
                        type="button"
                        isActive={activeNotePath === file.path}
                        aria-current={activeNotePath === file.path ? "page" : undefined}
                        onClick={() => void navigateToNote(file.path)}
                      >
                        <VaultPageGlyph
                          icon={file.icon}
                          className="size-3.5 text-xs"
                          fallback={
                            <PikaIcon
                              icon={
                                isCanvasFilePath(file.path)
                                  ? LayerThreeIcon
                                  : isDatabaseFilePath(file.path)
                                    ? DatabaseIcon
                                    : StarIcon
                              }
                              className="size-3.5 shrink-0 text-brand-purple"
                              aria-hidden="true"
                            />
                          }
                        />
                        <span
                          className={cn("truncate", !file.title.trim() && "text-muted-foreground")}
                        >
                          {getVisiblePageTitle(file.title)}
                        </span>
                      </SidebarMenuButton>
                      <SidebarFileActionsMenu
                        file={file}
                        onTogglePin={handleToggleFavorite}
                        onRenameMove={handleOpenRenameModal}
                        onExportFile={downloadMarkdownFile}
                        onDeleteNote={requestDeleteNote}
                      />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Vault root folder tree */}
          <SidebarGroup className="py-1.5 group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel className="text-[11px] font-medium text-muted-foreground">
              Vault root
            </SidebarGroupLabel>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Vault root folder options"
                title="Create folder or import notes"
                className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground absolute top-2.5 right-8 flex size-7 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden focus-visible:ring-2 group-data-[collapsible=icon]:hidden"
              >
                <PikaIcon
                  icon={ThreeDotsMenuHorizontalIcon}
                  className="size-3.5"
                  aria-hidden="true"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => setNewFolderModal({ open: true, name: "" })}>
                  <PikaIcon icon={FolderIcon} className="size-3.5" aria-hidden="true" />
                  <span>New folder</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => importInputRef.current?.click()}>
                  <PikaIcon icon={UploadBarUpIcon} className="size-3.5" aria-hidden="true" />
                  <span>Import Markdown</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <SidebarGroupAction
              title="New file"
              aria-label="New file in vault root"
              onClick={() => void handleCreateFileDirect("note")}
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            </SidebarGroupAction>
            <SidebarGroupContent>
              {vaultTree.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  No pages yet. Click + to create one.
                </p>
              ) : (
                <VaultTreeBranch
                  nodes={vaultTree}
                  activeNotePath={activeNotePath}
                  expandedFolders={expandedFolders}
                  onToggleFolder={handleToggleFolder}
                  onSelectNote={handleSelectNote}
                  onNewNoteInFolder={handleNewNoteInFolder}
                  onDeleteFolder={requestDeleteFolder}
                  onTogglePin={handleToggleFavorite}
                  onRenameMove={handleOpenRenameModal}
                  onExportFile={downloadMarkdownFile}
                  onDeleteNote={requestDeleteNote}
                />
              )}
              <button
                type="button"
                onClick={() => void handleCreateFileDirect("note")}
                className="mt-0.5 flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Add new</span>
              </button>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="gap-1.5 border-t border-sidebar-border p-2 group-data-[collapsible=icon]:p-1.5">
          {(vaultState.syncSource === "browser-cache" || vaultState.pendingDiskSync) && (
            <button
              type="button"
              onClick={() => void handleSyncDiskPermission()}
              title="Loaded from browser storage cache. Click to sync edits with your local disk folder."
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-brand-purple/25 bg-brand-purple-soft/65 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:bg-brand-purple-soft group-data-[collapsible=icon]:hidden"
            >
              <span className="truncate">
                {vaultState.pendingDiskSync ? "Pending disk sync" : "Cached in browser"}
              </span>
              <span className="shrink-0 font-semibold text-brand-purple">Sync</span>
            </button>
          )}

          {/* Bottom utility links matching calm sidebar rhythm */}
          <div className="flex flex-col gap-0.5 group-data-[collapsible=icon]:hidden">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={Settings01Icon} className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Vault settings</span>
            </button>
          </div>

          {/* Bottom-left Vault Switcher + compact theme/help/home icons */}
          <div className="flex items-center justify-between gap-1 border-t border-sidebar-border/70 pt-1.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:border-t-0 group-data-[collapsible=icon]:pt-0">
            <DropdownMenu
              open={vaultSwitcherOpen}
              onOpenChange={(open) => {
                setVaultSwitcherOpen(open);
                if (open) {
                  void listSavedVaults().then(setSavedVaults);
                }
              }}
            >
              <DropdownMenuTrigger
                aria-label={`Switch vault (current: ${vaultState.vaultName})`}
                title="Switch vault or add a new vault"
                className="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left font-sans text-[13px] font-medium text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-brand-purple group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              >
                <BrandLogo size={18} priority className="size-4.5 shrink-0 rounded" />
                <span className="truncate group-data-[collapsible=icon]:hidden">
                  {vaultState.vaultName}
                </span>
                <PikaIcon
                  icon={ChevronDownIcon}
                  className="size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                  aria-hidden="true"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-60 p-1.5">
                <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  Vaults
                </div>
                {(savedVaults.length > 0
                  ? savedVaults
                  : [
                      {
                        id: vaultState.config?.vaultId ?? "current",
                        vaultName: vaultState.vaultName,
                        vaultPath: vaultState.vaultPath,
                        lastOpenedAt: 0,
                        permission: "granted" as const,
                      },
                    ]
                ).map((entry) => {
                  const isCurrent =
                    entry.id === vaultState.config?.vaultId ||
                    (savedVaults.length === 0 && entry.vaultName === vaultState.vaultName);
                  const busyThis = vaultSwitcherBusyId === entry.id;
                  return (
                    <DropdownMenuItem
                      key={entry.id}
                      disabled={vaultSwitcherBusyId !== null}
                      onClick={() => {
                        if (!isCurrent) {
                          void handleSwitchSavedVault(entry.id);
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`flex size-5 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold ${
                            isCurrent
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {(entry.vaultName.trim()[0] ?? "V").toUpperCase()}
                        </span>
                        <span
                          className={`truncate text-sm ${
                            isCurrent ? "font-medium text-foreground" : "text-foreground/90"
                          }`}
                        >
                          {busyThis ? `Opening ${entry.vaultName}...` : entry.vaultName}
                        </span>
                      </div>
                      {isCurrent && (
                        <PikaIcon
                          icon={CheckTickCircleIcon}
                          className="size-4 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                      )}
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={vaultSwitcherBusyId !== null}
                  onClick={() => void handleCreateOrOpenVaultInWorkspace()}
                  className="flex cursor-pointer items-center gap-2 px-2 py-1.5 font-medium"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-md bg-brand-purple-soft text-brand-purple"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="truncate text-sm">
                    {vaultSwitcherBusyId === "__NEW__" ? "Connecting folder..." : "Add New Vault"}
                  </span>
                </DropdownMenuItem>
                {!isStaticAppTarget() && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem render={<Link href="/" />}>
                      <PikaIcon icon={HomeSimpleIcon} className="size-3.5" aria-hidden="true" />
                      <span>Landing page</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="flex shrink-0 items-center gap-0.5 group-data-[collapsible=icon]:flex-col">
              <ThemeToggle
                onThemeChange={(nextTheme) => {
                  void updateConfigOverrides({ theme: nextTheme })
                    .then((cfg) => {
                      setVaultState((prev) => ({ ...prev, config: cfg }));
                    })
                    .catch(() => {
                      // Non-blocking fallback when storage permission is interrupted
                    });
                }}
              />
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Help and keyboard shortcuts"
                      title="Help and keyboard shortcuts"
                      className="size-7 text-muted-foreground hover:text-foreground pointer-coarse:size-10"
                    />
                  }
                >
                  <PikaIcon
                    data-icon="inline-start"
                    icon={InformationCircleIcon}
                    className="size-4"
                    aria-hidden="true"
                  />
                </PopoverTrigger>
                <PopoverContent
                  side="right"
                  align="end"
                  sideOffset={8}
                  className="w-[min(20rem,calc(100vw-2rem))] gap-3 p-4"
                >
                  <div className="space-y-1">
                    <h2 className="font-heading text-sm font-semibold text-foreground">
                      Workspace help
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Quick ways to search, link, and edit your local notes.
                    </p>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">Search pages</p>
                        <p className="mt-0.5 text-muted-foreground">
                          Find notes and canvases across this vault.
                        </p>
                      </div>
                      <kbd className="shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        Ctrl / ⌘ K
                      </kbd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">Toggle the sidebar</p>
                        <p className="mt-0.5 text-muted-foreground">
                          Collapse it for more writing space.
                        </p>
                      </div>
                      <kbd className="shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        Ctrl / ⌘ B
                      </kbd>
                    </div>
                    <div>
                      <p className="font-medium text-foreground">Link related notes</p>
                      <p className="mt-0.5 text-muted-foreground">
                        Type <code className="rounded bg-surface px-1 font-mono">[[</code> in an
                        editor to find another vault note.
                      </p>
                    </div>
                    <div>
                      <p className="font-medium text-foreground">Reorder blocks</p>
                      <p className="mt-0.5 text-muted-foreground">
                        Use the block handle to drag, or press Alt + ↑ / ↓ to move a block.
                      </p>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset
        className={`relative flex flex-col bg-background ${
          effectiveSettings.fontStyle === "mono"
            ? "font-mono"
            : effectiveSettings.fontStyle === "serif"
              ? "font-serif"
              : "font-sans"
        } ${usesViewportCanvasShell ? "h-dvh overflow-hidden" : "min-h-dvh overflow-x-clip"}`}
      >
        {/* One-click disk sync resume banner when browser reset folder permission */}
        {(vaultState.syncSource === "browser-cache" || vaultState.pendingDiskSync) && (
          <div
            role="status"
            aria-live="polite"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/45 px-3 py-1.5 text-xs text-foreground sm:px-4"
          >
            <span className="min-w-0 truncate text-muted-foreground">
              {vaultState.pendingDiskSync
                ? `Unsynced edits cached for ${vaultState.vaultName}.`
                : `Disk sync paused for ${vaultState.vaultName} — loaded from browser cache.`}
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleSyncDiskPermission()}
              className="shrink-0"
            >
              Resume sync
            </Button>
          </div>
        )}

        {/* Mobile top navigation bar (bottom bar is used only inside the notes editor) */}
        {!displayedEditorFile && (
          <header
            aria-label="Mobile navigation"
            className="sticky top-0 z-30 shrink-0 border-b border-border/80 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden"
          >
            <div className="flex h-14 items-center gap-2 px-2 sm:px-3">
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <SidebarTrigger className="size-10 shrink-0 rounded-lg text-muted-foreground hover:bg-surface hover:text-foreground" />
                <div className="min-w-0 flex-1 px-1">
                  <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                    {routeMode === "map"
                      ? "Map"
                      : routeMode === "canvas"
                        ? "Canvas"
                        : routeMode === "recent"
                          ? "Library"
                          : "Home"}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {vaultState.vaultName || "Vault"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={
                    p2pConnectedCount > 0
                      ? `Device sync (${p2pConnectedCount} connected)`
                      : "Device sync"
                  }
                  title={
                    p2pConnectedCount > 0
                      ? `Device sync (${p2pConnectedCount} connected)`
                      : "Device-to-device sync (Beta)"
                  }
                  onClick={() => setP2pDialogOpen(true)}
                  className="relative size-10 rounded-lg text-muted-foreground hover:bg-surface hover:text-foreground"
                >
                  <PikaIcon icon={LaptopIcon} className="size-4 shrink-0" aria-hidden="true" />
                  {p2pConnectedCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 size-1.5 rounded-full bg-brand-purple"
                    />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Search pages"
                  title="Search pages (Ctrl+K)"
                  onClick={() => setSearchOpen(true)}
                  className="h-10 gap-2 rounded-lg px-2.5 text-muted-foreground hover:bg-surface hover:text-foreground sm:px-3"
                >
                  <PikaIcon icon={SearchIcon} className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden text-[13px] sm:inline">Search</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  aria-label="New file"
                  title="New file"
                  onClick={() =>
                    void handleCreateFileDirect(routeMode === "canvas" ? "canvas" : "note")
                  }
                  className="h-10 gap-1.5 rounded-lg bg-brand-purple px-3 text-[13px] font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
                >
                  <PikaIcon icon={PlusIcon} className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">New</span>
                </Button>
              </div>
            </div>
          </header>
        )}

        {workspaceError && (
          <div
            role="alert"
            className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive sm:mx-6"
          >
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <PikaIcon
                icon={AlertCircleIcon}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0 wrap-break-word">{workspaceError}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {vaultState.syncSource === "browser-cache" ||
              vaultState.pendingDiskSync ||
              /permission|access/i.test(workspaceError) ? (
                <button
                  type="button"
                  onClick={() => void handleSyncDiskPermission()}
                  className="min-h-7 cursor-pointer rounded px-1.5 font-medium underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                >
                  Reconnect disk
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void refreshVault()}
                  className="min-h-7 cursor-pointer rounded px-1.5 font-medium underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                >
                  {workspaceError.toLowerCase().includes("does not support deleting")
                    ? "Refresh"
                    : "Sync disk"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setWorkspaceError(null)}
                className="min-h-7 cursor-pointer rounded px-1.5 font-medium text-foreground/85 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Route Content: Active Canvas / Block Editor / Project Graph Map / Library */}
        {displayedEditorFile ? (
          isCanvasActive ? (
            <VaultCanvasEditor
              file={displayedEditorFile}
              allFiles={vaultState.files}
              saveState={saveState}
              onRetrySave={handleRetrySave}
              onChangeMarkdown={handleMarkdownChange}
              onTogglePin={() => void handleToggleFavorite(displayedEditorFile)}
              onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
              onOpenGraphMap={handleOpenGraphMap}
              onDownloadMarkdown={handleDownloadActiveFile}
              onCloseFile={() => void handleCloseActiveFile()}
            />
          ) : isDatabaseActive ? (
            <VaultDatabaseView
              file={displayedEditorFile}
              allFiles={vaultState.files}
              settings={effectiveSettings}
              saveState={saveState}
              onRetrySave={handleRetrySave}
              onChangeMarkdown={handleMarkdownChange}
              onTogglePin={() => void handleToggleFavorite(displayedEditorFile)}
              onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
              onDownloadMarkdown={handleDownloadActiveFile}
              onCloseFile={() => void handleCloseActiveFile()}
              onCreateStandaloneNote={async (title, body, folder) => {
                try {
                  const created = await createVaultNote(folder, title, body, { kind: "note" });
                  await syncLocalSnapshot();
                  return created;
                } catch {
                  return null;
                }
              }}
              onUpdateExternalFile={async (relPath, nextMarkdown) => {
                await saveVaultFile(relPath, nextMarkdown, { requestPermission: true });
                await syncLocalSnapshot();
              }}
            />
          ) : (
            <BlockEditor
              file={displayedEditorFile}
              allFiles={vaultState.files}
              folders={vaultState.folders}
              settings={effectiveSettings}
              saveState={saveState}
              onRetrySave={handleRetrySave}
              onChangeMarkdown={handleMarkdownChange}
              onTitleChange={handleActiveTitleChange}
              onIconChange={handleActiveIconChange}
              onTogglePin={() => void handleToggleFavorite(displayedEditorFile)}
              onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
              onOpenOrCreateCanvas={(src) => void handleOpenOrCreateCanvas(src)}
              vaultName={vaultState.vaultName}
              onDownloadMarkdown={handleDownloadActiveFile}
              onCloseFile={() => void handleCloseActiveFile()}
              onImportMarkdown={() => importInputRef.current?.click()}
              onDuplicatePage={(target) => void handleDuplicatePage(target)}
              onRenameMovePage={handleOpenRenameModal}
              onMoveToFolder={handleMoveNoteToFolder}
              autoOpenMoveTo={showMoveTo}
              onDeletePage={requestDeleteNote}
              onCreateStandaloneNote={async (title, body, folder) => {
                try {
                  const created = await createVaultNote(folder, title, body, { kind: "note" });
                  await syncLocalSnapshot();
                  return created;
                } catch {
                  return null;
                }
              }}
              onUpdateExternalFile={async (relPath, nextMarkdown) => {
                await saveVaultFile(relPath, nextMarkdown, { requestPermission: true });
                await syncLocalSnapshot();
              }}
            />
          )
        ) : routeMode === "map" ? (
          <VaultGraphMap
            vaultName={vaultState.vaultName}
            files={vaultState.files}
            activeNotePath={activeNotePath}
            onOpenFile={(path) => void navigateToNote(path)}
            onNewPage={() => void handleCreateFileDirect("note")}
            onNewCanvas={() => void handleCreateFileDirect("canvas")}
          />
        ) : routeMode === "canvas" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={LayerThreeIcon} className="size-6" aria-hidden="true" />
            </span>
            <div className="max-w-md space-y-1.5">
              <h1
                id="workspace-content"
                tabIndex={-1}
                className="font-heading text-xl font-semibold tracking-tight text-foreground outline-none"
              >
                Excalidraw Infinite Canvas
              </h1>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Create a visual canvas stored cleanly as an{" "}
                <code className="font-mono text-foreground">.excalidraw.md</code> Markdown file
                inside{" "}
                <strong className="font-medium text-foreground">{vaultState.vaultName}</strong> and
                link notes bidirectionally.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                onClick={() => void handleCreateFileDirect("canvas")}
                className="gap-1.5 rounded-full bg-brand-purple px-5 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
              >
                <PikaIcon
                  data-icon="inline-start"
                  icon={PlusIcon}
                  className="size-4"
                  aria-hidden="true"
                />
                <span>Create Infinite Canvas</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenGraphMap}
                className="gap-1.5 text-xs"
              >
                <PikaIcon
                  data-icon="inline-start"
                  icon={MapIcon}
                  className="size-4 text-brand-purple"
                  aria-hidden="true"
                />
                <span>Open Vault Map</span>
              </Button>
            </div>
          </div>
        ) : (
          <VaultLibraryView
            mode={routeMode === "overview" ? "home" : "library"}
            files={vaultState.files}
            folders={vaultState.folders}
            recentEntries={vaultState.config.recentFiles}
            onOpenNote={(path) => void navigateToNote(path)}
            onNewPage={(folder = "") => {
              void handleCreateFileDirect("note", folder);
            }}
            onToggleFavorite={(target) => void handleToggleFavorite(target)}
            onRenameMove={(target) => setRenameModal({ file: target, targetPath: target.path })}
            onExportFile={downloadMarkdownFile}
            onDeleteNote={(target) => setDeleteTarget(target)}
          />
        )}
      </SidebarInset>

      {/* Quick Search Command Palette (Clean Titles & Locations, No Raw Paths) */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} title="Search Files">
        <Command>
          <CommandInput placeholder="Search pages and canvases by title or folder..." />
          <CommandList>
            <CommandEmpty>No matching files found.</CommandEmpty>
            <CommandGroup heading="Vault Files">
              {vaultState.files.map((file) => {
                const canvas = isCanvasFilePath(file.path);
                const database = isDatabaseFilePath(file.path);
                return (
                  <CommandItem
                    key={file.path}
                    value={`${getVisiblePageTitle(file.title)} ${file.folder || "Vault root"} ${canvas ? "canvas" : database ? "database" : "page"}`}
                    onSelect={() => {
                      setSearchOpen(false);
                      void navigateToNote(file.path);
                    }}
                  >
                    <VaultPageGlyph
                      icon={file.icon}
                      className="size-4 text-sm"
                      fallback={
                        <PikaIcon
                          icon={
                            canvas
                              ? LayerThreeIcon
                              : database
                                ? DatabaseIcon
                                : file.pinned
                                  ? StarIcon
                                  : File02Icon
                          }
                          className={`size-4 ${
                            canvas || database || file.pinned
                              ? "text-brand-purple"
                              : "text-muted-foreground"
                          }`}
                          aria-hidden="true"
                        />
                      }
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate font-medium",
                        !file.title.trim() && "text-muted-foreground",
                      )}
                    >
                      {getVisiblePageTitle(file.title)}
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
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>

      {/* Create Folder Modal */}
      <Dialog
        open={newFolderModal.open}
        onOpenChange={(open) => setNewFolderModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent initialFocus={newFolderInputRef} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">New Vault Folder</DialogTitle>
            <DialogDescription className="text-xs">
              Organize Markdown pages into local subdirectories.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFolderSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-folder-name" className="text-xs">
                Folder Path
              </Label>
              <Input
                ref={newFolderInputRef}
                id="new-folder-name"
                name="folderPath"
                minLength={1}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Research/Drafts"
                value={newFolderModal.name}
                onChange={(e) => setNewFolderModal((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewFolderModal({ open: false, name: "" })}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-brand-purple text-brand-purple-foreground"
              >
                Create Folder
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename / Move Modal */}
      <Dialog
        open={renameModal.file !== null}
        onOpenChange={(open) => {
          if (!open) setRenameModal({ file: null, targetPath: "" });
        }}
      >
        <DialogContent initialFocus={renamePathInputRef} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">Rename or Move File</DialogTitle>
            <DialogDescription className="text-xs">
              Update page name or subfolder path inside the local vault.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rename-path-input" className="text-xs">
                Target Path (.md)
              </Label>
              <Input
                ref={renamePathInputRef}
                id="rename-path-input"
                name="targetPath"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                value={renameModal.targetPath}
                onChange={(e) =>
                  setRenameModal((prev) => ({ ...prev, targetPath: e.target.value }))
                }
                className="font-mono text-xs"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameModal({ file: null, targetPath: "" })}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-brand-purple text-brand-purple-foreground"
              >
                Save Path
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Note Confirmation */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent initialFocus={deleteNoteCancelRef}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deleteTarget ? getVisiblePageTitle(deleteTarget.title) : "New page"}
              &rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes this page from your local drive (bypassing OS Trash/Recycle
              Bin). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel ref={deleteNoteCancelRef}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void handleConfirmDelete()}>
              Delete Page
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Folder Confirmation */}
      <AlertDialog
        open={deleteFolderTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteFolderTarget(null);
        }}
      >
        <AlertDialogContent initialFocus={deleteFolderCancelRef}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete folder &ldquo;{deleteFolderTarget}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteFolderStats &&
              (deleteFolderStats.notes > 0 || deleteFolderStats.subfolders > 0)
                ? `This will permanently delete ${deleteFolderStats.notes} ${
                    deleteFolderStats.notes === 1 ? "page" : "pages"
                  }${
                    deleteFolderStats.subfolders > 0
                      ? ` and ${deleteFolderStats.subfolders} ${
                          deleteFolderStats.subfolders === 1 ? "subfolder" : "subfolders"
                        }`
                      : ""
                  } from your local drive, bypassing OS Trash/Recycle Bin.`
                : "This empty folder will be removed from your local drive."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel ref={deleteFolderCancelRef}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDeleteFolder()}
            >
              Delete Folder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Vault & Global Settings (`Project .modus/config.json` vs `Browser Storage`) */}
      <VaultSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={vaultState.config}
        globalConfig={globalConfig}
        vaultState={vaultState}
        onConfigUpdated={handleConfigUpdated}
        onGlobalConfigUpdated={setGlobalConfig}
        onSyncDisk={() => void handleSyncDiskPermission()}
        onOpenOnboarding={() => {
          setSettingsOpen(false);
          setRevisitOnboarding(true);
        }}
      />

      {p2pDialogOpen && (
        <VaultP2PSyncDialog
          open={p2pDialogOpen}
          onOpenChange={setP2pDialogOpen}
          vaultId={activeVaultIdForP2p}
        />
      )}
    </SidebarProvider>
  );
}
