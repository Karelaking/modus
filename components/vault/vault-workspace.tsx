"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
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
import { Button, buttonVariants } from "@/components/ui/button";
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
import { BlockEditor } from "@/components/vault/block-editor";
import { VaultPageGlyph } from "@/components/vault/page-customization";
import { VaultCanvasEditor } from "@/components/vault/vault-canvas-editor";
import { VaultDatabaseView } from "@/components/vault/vault-database-view";
import { VaultGraphMap } from "@/components/vault/vault-graph-map";
import { VaultLibraryView } from "@/components/vault/vault-library-view";
import { VaultOnboarding } from "@/components/vault/vault-onboarding";
import { VaultSettingsDialog } from "@/components/vault/vault-settings-dialog";
import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { isCanvasFilePath, stripVaultExtension } from "@/lib/modus-canvas";
import { isDatabaseFilePath } from "@/lib/modus-db";
import {
  getBacklinksForFile,
  getOutgoingLinksForFile,
  resolveVaultTarget,
} from "@/lib/modus-graph";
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

interface VaultWorkspaceProps {
  routeMode: "overview" | "recent" | "canvas" | "map";
}

function downloadMarkdownFile(file: VaultFileRecord) {
  const blob = new Blob([file.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name.endsWith(".md") ? file.name : `${file.name}.md`;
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
        aria-label={`Manage ${file.title}`}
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
              <span className="truncate">{node.file?.title || stripVaultExtension(node.name)}</span>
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
 * Full Notion/Obsidian-style Vault Workspace shared by `/dashboard` and `/dashboard/recent`.
 * Syncs `.md` files and `.modus/config.json` overrides seamlessly with the user's local vault.
 */
export function VaultWorkspace({ routeMode }: VaultWorkspaceProps) {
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
  const [revisitOnboarding, setRevisitOnboarding] = React.useState(false);
  const [globalConfig, setGlobalConfig] = React.useState<ModusGlobalConfig>(
    () => DEFAULT_GLOBAL_CONFIG,
  );
  const [vaultSwitcherOpen, setVaultSwitcherOpen] = React.useState(false);
  const [savedVaults, setSavedVaults] = React.useState<SavedVaultSummary[]>([]);
  const [vaultSwitcherBusyId, setVaultSwitcherBusyId] = React.useState<string | null>(null);
  const [isSubmitting, setSubmitting] = React.useState(false);

  // Modals: New Note / Database / Canvas / New Folder / Rename-Move / Delete Confirmation
  const [newNoteModal, setNewNoteModal] = React.useState<{
    open: boolean;
    folder: string;
    title: string;
    kind: "note" | "canvas" | "database";
  }>({ open: false, folder: "", title: "", kind: "note" });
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
  const newNoteTitleRef = React.useRef<HTMLInputElement | null>(null);
  const newFolderInputRef = React.useRef<HTMLInputElement | null>(null);
  const renamePathInputRef = React.useRef<HTMLInputElement | null>(null);
  const deleteNoteCancelRef = React.useRef<HTMLButtonElement | null>(null);
  const deleteFolderCancelRef = React.useRef<HTMLButtonElement | null>(null);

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
      return next;
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not read files from local vault.",
      );
      return null;
    }
  }, []);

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
      const next = await loadVaultSnapshot();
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

  const autoSaveMsRef = React.useRef(effectiveSettings.autoSaveMs);

  const activeNotePath = React.useMemo(() => {
    if (!noteQuery) return null;
    const clean = normalizeVaultPath(noteQuery);
    return vaultState.files.some((f) => f.path === clean) ? clean : null;
  }, [noteQuery, vaultState.files]);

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

  // Keep native document-app history: remember Home base and flush edits on browser Back
  React.useEffect(() => {
    if (routeMode === "overview" && !noteQuery && typeof window !== "undefined") {
      window.sessionStorage.setItem("modus:home-history", "1");
    }
  }, [noteQuery, routeMode]);

  const openFileInWorkspace = React.useCallback(
    (notePath: string) => {
      const url = `/dashboard?note=${encodeURIComponent(notePath)}`;
      const hasHomeBase =
        typeof window !== "undefined" &&
        window.sessionStorage.getItem("modus:home-history") === "1";
      // Never stack open files in browser history; Back should close the file and return Home
      if (noteQuery || (routeMode !== "overview" && hasHomeBase)) {
        router.replace(url);
      } else {
        router.push(url);
      }
    },
    [noteQuery, routeMode, router],
  );

  const handleCloseActiveFile = React.useCallback(async () => {
    await flushPendingSave();
    const hasHomeBase =
      typeof window !== "undefined" && window.sessionStorage.getItem("modus:home-history") === "1";
    if (noteQuery && hasHomeBase && routeMode === "overview") {
      router.back();
      return;
    }
    router.replace("/dashboard");
  }, [flushPendingSave, noteQuery, routeMode, router]);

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
    (nextContent: string) => {
      const targetPath = displayedEditorPathRef.current;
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
      if (
        vaultStatusRef.current === "ready" &&
        !pendingWriteRef.current &&
        saveStateRef.current === "saved"
      ) {
        void loadVaultSnapshot().then((next) => {
          if (next.status === "ready") {
            setVaultState(next);
          }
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
      const cleanStem = stripVaultExtension(normalizeVaultPath(rawTarget)) || "Untitled Note";
      await flushPendingSave();
      const createdPath = await createVaultNote("", cleanStem, undefined, {
        kind: isCanvasTarget ? "canvas" : "note",
      });
      await refreshVault();
      setWorkspaceError(null);
      openFileInWorkspace(createdPath);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not open or create linked note.",
      );
    }
  };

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

      const createdPath = await createVaultNote(
        sourceFile.folder,
        `${sourceFile.title} Canvas`,
        undefined,
        {
          kind: "canvas",
          linkedTargets: [sourceFile.title],
        },
      );
      await refreshVault();
      setWorkspaceError(null);
      openFileInWorkspace(createdPath);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not open or create linked canvas.",
      );
    }
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await flushPendingSave();
      const targetFolder = newNoteModal.folder === "__CUSTOM__" ? "" : newNoteModal.folder;
      const createdPath = await createVaultNote(targetFolder, newNoteModal.title, undefined, {
        kind: newNoteModal.kind,
      });
      setNewNoteModal({ open: false, folder: "", title: "", kind: "note" });
      await refreshVault();
      setWorkspaceError(null);
      openFileInWorkspace(createdPath);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not create note on disk.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderModal.name.trim()) return;
    try {
      await createVaultFolder(newFolderModal.name);
      setNewFolderModal({ open: false, name: "" });
      await refreshVault();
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
      await refreshVault();
      setWorkspaceError(null);
      if (activeNotePath === oldPath) {
        openFileInWorkspace(nextPath);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not rename or move page.");
    }
  };

  const executeDeleteNote = React.useCallback(
    async (target: VaultFileRecord) => {
      try {
        const targetPath = target.path;
        if (pendingWriteRef.current?.path === targetPath) {
          pendingWriteRef.current = null;
        }
        await deleteVaultNote(targetPath);
        setDeleteTarget(null);
        await refreshVault();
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
    [activeNotePath, handleCloseActiveFile, refreshVault],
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
        await refreshVault();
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
    [activeNotePath, handleCloseActiveFile, refreshVault],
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
        await saveVaultFile(targetName, text);
        lastImported = targetName;
      }
      await refreshVault();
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
    if (resetActiveNote && noteQuery) {
      router.replace(routeMode === "overview" ? "/dashboard" : "/dashboard/recent");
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
      const next = await loadVaultSnapshot();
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

  const handleNewNoteInFolder = React.useCallback((fp: string) => {
    setNewNoteModal({ open: true, folder: fp, title: "", kind: "note" });
  }, []);

  const handleOpenRenameModal = React.useCallback((target: VaultFileRecord) => {
    setRenameModal({ file: target, targetPath: target.path });
  }, []);

  const handleRetrySave = React.useCallback(() => {
    void flushPendingSave();
  }, [flushPendingSave]);

  const handleOpenGraphMap = React.useCallback(() => {
    if (noteQuery || routeMode !== "overview") {
      router.replace("/dashboard/map");
    } else {
      router.push("/dashboard/map");
    }
  }, [noteQuery, routeMode, router]);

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
        <SidebarHeader className="gap-2 p-2.5">
          <div className="flex items-center justify-between gap-2 px-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-0">
            <div className="flex min-w-0 items-center gap-2 group-data-[collapsible=icon]:flex-col">
              <SidebarTrigger className="size-7 shrink-0 text-muted-foreground hover:text-foreground" />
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
                  className="inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left font-sans text-sm font-medium text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-brand-purple group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                >
                  <BrandLogo size={20} priority className="size-5 rounded-md" />
                  <span className="truncate group-data-[collapsible=icon]:hidden">
                    {vaultState.vaultName}
                  </span>
                  <PikaIcon
                    icon={ChevronDownIcon}
                    className="size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                    aria-hidden="true"
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" sideOffset={6} className="w-60 p-1.5">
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
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="New file"
              title="New note or canvas"
              onClick={() =>
                setNewNoteModal({
                  open: true,
                  folder: "",
                  title: "",
                  kind: routeMode === "canvas" ? "canvas" : "note",
                })
              }
              className="hidden size-8 shrink-0 text-muted-foreground hover:text-foreground group-data-[collapsible=icon]:flex"
            >
              <PikaIcon
                data-icon="inline-start"
                icon={PencilEditIcon}
                className="size-4"
                aria-hidden="true"
              />
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 w-full cursor-pointer items-center justify-between rounded-lg border border-sidebar-border/80 bg-background/70 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
          >
            <span className="flex min-w-0 items-center gap-2">
              <PikaIcon icon={SearchIcon} className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Search pages</span>
            </span>
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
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
                        href="/dashboard"
                        replace={Boolean(noteQuery) || routeMode !== "overview"}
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
                        href="/dashboard/recent"
                        replace={Boolean(noteQuery) || routeMode !== "overview"}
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
                        href="/dashboard/canvas"
                        replace={Boolean(noteQuery) || routeMode !== "overview"}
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
                        href="/dashboard/map"
                        replace={Boolean(noteQuery) || routeMode !== "overview"}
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
                      setNewNoteModal({
                        open: true,
                        folder: "",
                        title: "",
                        kind: routeMode === "canvas" ? "canvas" : "note",
                      })
                    }
                  >
                    <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
                    <span>New file</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    type="button"
                    onClick={() => setNewFolderModal({ open: true, name: "" })}
                  >
                    <PikaIcon icon={FolderIcon} className="size-4" aria-hidden="true" />
                    <span>Create folder</span>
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
                        <span className="truncate">{file.title}</span>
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
              onClick={() => setNewNoteModal({ open: true, folder: "", title: "", kind: "note" })}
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
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border/80 p-2.5 group-data-[collapsible=icon]:p-2">
          {(vaultState.syncSource === "browser-cache" || vaultState.pendingDiskSync) && (
            <button
              type="button"
              onClick={() => void handleSyncDiskPermission()}
              title="Loaded from browser storage cache. Click to sync edits with your local disk folder."
              className="mb-1.5 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-brand-purple/25 bg-brand-purple-soft/65 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:bg-brand-purple-soft group-data-[collapsible=icon]:hidden"
            >
              <span className="truncate">
                {vaultState.pendingDiskSync ? "Pending disk sync" : "Cached in browser"}
              </span>
              <span className="shrink-0 font-semibold text-brand-purple">Sync</span>
            </button>
          )}
          <div className="flex items-center justify-between gap-1 group-data-[collapsible=icon]:flex-col">
            <div className="flex min-w-0 items-center gap-1 group-data-[collapsible=icon]:flex-col">
              <Link
                href="/"
                aria-label="Back to landing page"
                title="Threadboard landing page"
                className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}
              >
                <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
              </Link>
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
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Sync vault from disk"
                title="Sync vault from disk"
                onClick={() => void refreshVault()}
              >
                <PikaIcon
                  data-icon="inline-start"
                  icon={RefreshIcon}
                  className="size-4"
                  aria-hidden="true"
                />
              </Button>
            </div>
            <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Help and keyboard shortcuts"
                      title="Help and keyboard shortcuts"
                      className="size-8 pointer-coarse:size-11"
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
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Open Vault Settings"
                title="Vault Settings"
                onClick={() => setSettingsOpen(true)}
                className="size-8 pointer-coarse:size-11"
              >
                <PikaIcon
                  data-icon="inline-start"
                  icon={Settings01Icon}
                  className="size-4"
                  aria-hidden="true"
                />
              </Button>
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
        {/* Mobile-Only Top Navigation Bar (<768px) */}
        <header
          aria-label="Mobile navigation"
          className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-background/95 px-3 backdrop-blur-md md:hidden"
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {displayedEditorFile ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Back to Home"
                title="Close file (Back to Home)"
                onClick={() => void handleCloseActiveFile()}
                className="size-9 shrink-0 rounded-lg text-foreground hover:bg-surface"
              >
                <PikaIcon icon={ArrowLeftIcon} className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
            <SidebarTrigger className="size-9 shrink-0 rounded-lg text-foreground hover:bg-surface" />
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              {displayedEditorFile
                ? displayedEditorFile.title
                : routeMode === "map"
                  ? "Map"
                  : routeMode === "canvas"
                    ? "Canvas"
                    : routeMode === "overview"
                      ? "Home"
                      : "Library"}
            </span>
          </div>

          <nav aria-label="Workspace quick links" className="flex shrink-0 items-center gap-1">
            <Link
              href="/dashboard"
              replace={Boolean(noteQuery) || routeMode !== "overview"}
              aria-label="Home"
              aria-current={routeMode === "overview" && !activeFile ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                `size-9 rounded-lg ${
                  routeMode === "overview" && !activeFile
                    ? "bg-surface text-foreground"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                }`,
              )}
            >
              <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/recent"
              replace={Boolean(noteQuery) || routeMode !== "overview"}
              aria-label="Library"
              aria-current={routeMode === "recent" && !activeFile ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                `size-9 rounded-lg ${
                  routeMode === "recent" && !activeFile
                    ? "bg-surface text-foreground"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                }`,
              )}
            >
              <PikaIcon icon={LayoutGridStackLeftIcon} className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/canvas"
              replace={Boolean(noteQuery) || routeMode !== "overview"}
              aria-label="Canvas"
              aria-current={routeMode === "canvas" ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                `size-9 rounded-lg ${
                  routeMode === "canvas" || isCanvasActive
                    ? "bg-surface text-brand-purple"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                }`,
              )}
            >
              <PikaIcon icon={LayerThreeIcon} className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/map"
              replace={Boolean(noteQuery) || routeMode !== "overview"}
              aria-label="Vault Map"
              aria-current={routeMode === "map" ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                `size-9 rounded-lg ${
                  routeMode === "map"
                    ? "bg-surface text-brand-purple"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                }`,
              )}
            >
              <PikaIcon icon={MapIcon} className="size-4" aria-hidden="true" />
            </Link>
            <Button
              type="button"
              size="icon-sm"
              aria-label="New file"
              onClick={() =>
                setNewNoteModal({
                  open: true,
                  folder: "",
                  title: "",
                  kind: routeMode === "canvas" ? "canvas" : "note",
                })
              }
              className="size-9 rounded-lg bg-brand-purple text-brand-purple-foreground hover:bg-brand-purple/90"
            >
              <PikaIcon
                data-icon="inline-start"
                icon={PlusIcon}
                className="size-4"
                aria-hidden="true"
              />
            </Button>
          </nav>
        </header>

        {workspaceError && (
          <div
            role="alert"
            className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive sm:mx-6"
          >
            <div className="flex min-w-0 items-center gap-2">
              <PikaIcon icon={AlertCircleIcon} className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{workspaceError}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshVault()}
                className="min-h-7 cursor-pointer rounded px-1.5 font-medium underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                Sync disk
              </button>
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
                  await refreshVault();
                  return created;
                } catch {
                  return null;
                }
              }}
              onUpdateExternalFile={async (relPath, nextMarkdown) => {
                await saveVaultFile(relPath, nextMarkdown);
                await refreshVault();
              }}
            />
          ) : (
            <BlockEditor
              file={displayedEditorFile}
              allFiles={vaultState.files}
              settings={effectiveSettings}
              saveState={saveState}
              onRetrySave={handleRetrySave}
              onChangeMarkdown={handleMarkdownChange}
              onTogglePin={() => void handleToggleFavorite(displayedEditorFile)}
              onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
              onOpenOrCreateCanvas={(src) => void handleOpenOrCreateCanvas(src)}
              onDownloadMarkdown={handleDownloadActiveFile}
              onCloseFile={() => void handleCloseActiveFile()}
              onCreateStandaloneNote={async (title, body, folder) => {
                try {
                  const created = await createVaultNote(folder, title, body, { kind: "note" });
                  await refreshVault();
                  return created;
                } catch {
                  return null;
                }
              }}
              onUpdateExternalFile={async (relPath, nextMarkdown) => {
                await saveVaultFile(relPath, nextMarkdown);
                await refreshVault();
              }}
            />
          )
        ) : routeMode === "map" ? (
          <VaultGraphMap
            vaultName={vaultState.vaultName}
            files={vaultState.files}
            activeNotePath={activeNotePath}
            onOpenFile={(path) => void navigateToNote(path)}
            onNewPage={() => setNewNoteModal({ open: true, folder: "", title: "", kind: "note" })}
            onNewCanvas={() =>
              setNewNoteModal({ open: true, folder: "", title: "", kind: "canvas" })
            }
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
                onClick={() =>
                  setNewNoteModal({ open: true, folder: "", title: "", kind: "canvas" })
                }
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
            onNewPage={(folder = "") =>
              setNewNoteModal({ open: true, folder, title: "", kind: "note" })
            }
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
                    value={`${file.title} ${file.folder || "Vault root"} ${canvas ? "canvas" : database ? "database" : "page"}`}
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
                    <span className="min-w-0 flex-1 truncate font-medium">{file.title}</span>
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

      {/* Create Markdown Page or Excalidraw Canvas Modal */}
      <Dialog
        open={newNoteModal.open}
        onOpenChange={(open) => setNewNoteModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent initialFocus={newNoteTitleRef} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">
              {newNoteModal.kind === "canvas"
                ? "New Infinite Canvas"
                : newNoteModal.kind === "database"
                  ? "New Structured Database"
                  : "New Markdown Page"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {newNoteModal.kind === "canvas" ? (
                <>
                  Creates an Excalidraw board stored as{" "}
                  <code className="font-mono">.excalidraw.md</code> in your vault.
                </>
              ) : newNoteModal.kind === "database" ? (
                <>
                  Creates a portable <code className="font-mono">.db.md</code> database file in your
                  vault.
                </>
              ) : (
                <>
                  Creates a real <code className="font-mono">.md</code> file inside your local
                  vault.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={handleCreateNoteSubmit}
            aria-busy={isSubmitting}
            className="flex flex-col gap-4"
          >
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-xs font-medium text-foreground">File Type</legend>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-surface p-1">
                {(
                  [
                    { id: "note", label: "Page", icon: File02Icon },
                    { id: "database", label: "Database", icon: DatabaseIcon },
                    { id: "canvas", label: "Canvas", icon: LayerThreeIcon },
                  ] as const
                ).map((opt) => {
                  const active = newNoteModal.kind === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setNewNoteModal((prev) => ({ ...prev, kind: opt.id }))}
                      className={`inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple pointer-coarse:min-h-10 ${
                        active
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <PikaIcon
                        icon={opt.icon}
                        className={`size-3.5 ${active ? "text-brand-purple" : ""}`}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-note-title" className="text-xs">
                {newNoteModal.kind === "canvas"
                  ? "Canvas Title"
                  : newNoteModal.kind === "database"
                    ? "Database Title"
                    : "Page Title"}
              </Label>
              <Input
                ref={newNoteTitleRef}
                id="new-note-title"
                name="noteTitle"
                enterKeyHint="next"
                minLength={1}
                placeholder={
                  newNoteModal.kind === "canvas"
                    ? "System Architecture"
                    : newNoteModal.kind === "database"
                      ? "Launch Tasks"
                      : "Project Ideas"
                }
                value={newNoteModal.title}
                onChange={(e) => setNewNoteModal((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>
            {newNoteModal.kind === "database" && (
              <p className="rounded-lg border border-border bg-surface/40 px-3 py-2 text-[11px] text-muted-foreground">
                Creates an empty database with a clean table and no starter rows.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-note-folder-select" className="text-xs">
                Location
              </Label>
              <select
                id="new-note-folder-select"
                name="noteFolderLocation"
                value={
                  newNoteModal.folder === "__CUSTOM__"
                    ? "__CUSTOM__"
                    : newNoteModal.folder !== "" &&
                        !vaultState.folders.includes(newNoteModal.folder)
                      ? "__CUSTOM__"
                      : newNoteModal.folder
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setNewNoteModal((prev) => ({
                    ...prev,
                    folder: val,
                  }));
                }}
                aria-label="Folder for new page"
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 pointer-coarse:min-h-11"
              >
                <option value="" className="bg-popover text-popover-foreground">
                  Vault root
                </option>
                {vaultState.folders.map((folder) => (
                  <option
                    key={folder}
                    value={folder}
                    className="bg-popover text-popover-foreground"
                  >
                    {folder}
                  </option>
                ))}
                <option value="__CUSTOM__" className="bg-popover text-popover-foreground">
                  Custom folder path...
                </option>
              </select>
              {newNoteModal.folder === "__CUSTOM__" ||
              (newNoteModal.folder !== "" && !vaultState.folders.includes(newNoteModal.folder)) ? (
                <Input
                  id="new-note-folder"
                  name="noteFolder"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label="Custom folder path"
                  placeholder="e.g. Planning/Week 1 (leave empty for vault root)"
                  value={newNoteModal.folder === "__CUSTOM__" ? "" : newNoteModal.folder}
                  onChange={(e) =>
                    setNewNoteModal((prev) => ({
                      ...prev,
                      folder: e.target.value === "" ? "__CUSTOM__" : e.target.value,
                    }))
                  }
                  className="text-xs"
                />
              ) : null}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setNewNoteModal({ open: false, folder: "", title: "", kind: "note" })
                }
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-full bg-brand-purple text-brand-purple-foreground"
              >
                {isSubmitting
                  ? "Creating…"
                  : newNoteModal.kind === "canvas"
                    ? "Create Canvas"
                    : newNoteModal.kind === "database"
                      ? "Create Database"
                      : "Create Page"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
            <AlertDialogTitle>Delete &ldquo;{deleteTarget?.title}&rdquo;?</AlertDialogTitle>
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
    </SidebarProvider>
  );
}
