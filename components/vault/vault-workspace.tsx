"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FolderIcon,
  HomeSimpleIcon,
  LayoutGridStackLeftIcon,
  PencilEditIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  Settings01Icon,
  StarIcon,
  ThreeDotsMenuHorizontalIcon,
  UploadBarUpIcon,
} from "@pikaicons/core-free";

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
import { VaultLibraryView } from "@/components/vault/vault-library-view";
import { VaultOnboarding } from "@/components/vault/vault-onboarding";
import { VaultSettingsDialog } from "@/components/vault/vault-settings-dialog";
import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import {
  buildVaultTree,
  createVaultFolder,
  createVaultNote,
  DEFAULT_VAULT_SETTINGS,
  deleteVaultFolder,
  deleteVaultNote,
  disconnectVault,
  findAvailableNotePath,
  loadVaultSnapshot,
  type ModusVaultConfig,
  normalizeVaultPath,
  recordRecentNoteOpen,
  renameOrMoveVaultNote,
  resolveEffectiveSettings,
  restoreSavedVault,
  saveVaultFile,
  togglePinnedNote,
  updateConfigOverrides,
  type VaultConnectionState,
  type VaultFileRecord,
  type VaultTreeNode,
} from "@/lib/modus-vault";

interface VaultWorkspaceProps {
  routeMode: "overview" | "recent";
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
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 absolute top-0.5 right-0.5 flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:outline-2 focus-visible:outline-brand-purple [@media(hover:hover)]:opacity-0 [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:min-w-9"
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
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 absolute top-0.5 right-0.5 flex min-h-7 min-w-7 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:outline-2 focus-visible:outline-brand-purple [@media(hover:hover)]:opacity-0 [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:min-w-9"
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
function VaultTreeBranch({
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
              onClick={() => onSelectNote(node.path)}
              style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
            >
              <PikaIcon
                icon={node.file?.pinned ? StarIcon : File02Icon}
                className={`size-4 shrink-0 ${
                  isActive || node.file?.pinned ? "text-brand-purple" : "text-muted-foreground"
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                {node.file?.title || node.name.replace(/\.md$/i, "")}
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
}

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

  // Modals: New Note / New Folder / Rename-Move / Delete Confirmation
  const [newNoteModal, setNewNoteModal] = React.useState<{
    open: boolean;
    folder: string;
    title: string;
  }>({ open: false, folder: "", title: "" });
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

  // Restore saved Obsidian-like vault handle / browser vault on mount
  React.useEffect(() => {
    let cancelled = false;
    void restoreSavedVault().then((next) => {
      if (cancelled) return;
      setVaultState(next);
      setHydrating(false);
      if (next.config) {
        const eff = resolveEffectiveSettings(next.config);
        if (next.config.overrides.theme) {
          setTheme(eff.theme);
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
      pendingWriteRef.current = null;
      const next = await loadVaultSnapshot();
      setVaultState({
        ...next,
        config: updatedConfig ?? next.config,
      });
      setSaveState("saved");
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

  const activeNotePath = React.useMemo(() => {
    if (!noteQuery) return null;
    const clean = normalizeVaultPath(noteQuery);
    return vaultState.files.some((f) => f.path === clean) ? clean : null;
  }, [noteQuery, vaultState.files]);

  const activeFile = React.useMemo(() => {
    if (!activeNotePath) return null;
    return vaultState.files.find((f) => f.path === activeNotePath) ?? null;
  }, [activeNotePath, vaultState.files]);

  const vaultTree = React.useMemo(
    () => buildVaultTree(vaultState.files, vaultState.folders),
    [vaultState.files, vaultState.folders],
  );

  const navigateToNote = React.useCallback(
    async (notePath: string) => {
      await flushPendingSave();
      const target = vaultState.files.find((f) => f.path === notePath);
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
      router.push(`/dashboard/recent?note=${encodeURIComponent(notePath)}`);
    },
    [flushPendingSave, router, vaultState.files],
  );

  const handleMarkdownChange = React.useCallback(
    (nextContent: string) => {
      if (!activeFile) return;
      const targetPath = activeFile.path;

      // Optimistic local state update so UI stays instant
      setVaultState((prev) => ({
        ...prev,
        files: prev.files.map((f) =>
          f.path === targetPath
            ? { ...f, content: nextContent, updatedAt: new Date().toISOString() }
            : f,
        ),
      }));
      pendingWriteRef.current = { path: targetPath, content: nextContent };
      setSaveState("dirty");

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      const delay = effectiveSettings.autoSaveMs || 500;
      saveTimerRef.current = window.setTimeout(() => {
        void flushPendingSave();
      }, delay);
    },
    [activeFile, effectiveSettings.autoSaveMs, flushPendingSave],
  );

  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingWriteRef.current || saveState === "dirty" || saveState === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onFocusSync = () => {
      if (vaultState.status === "ready" && !pendingWriteRef.current && saveState === "saved") {
        void loadVaultSnapshot().then((next) => {
          if (next.status === "ready") {
            setVaultState(next);
          }
        });
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("focus", onFocusSync);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("focus", onFocusSync);
    };
  }, [saveState, vaultState.status]);

  React.useEffect(() => {
    return () => {
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const handleOpenWikiLink = async (rawTarget: string) => {
    try {
      const cleanTarget = normalizeVaultPath(rawTarget).replace(/\.md$/i, "");
      const found = vaultState.files.find(
        (f) =>
          f.path.replace(/\.md$/i, "").toLowerCase() === cleanTarget.toLowerCase() ||
          f.name.replace(/\.md$/i, "").toLowerCase() === cleanTarget.toLowerCase(),
      );
      if (found) {
        await navigateToNote(found.path);
        return;
      }
      await flushPendingSave();
      const createdPath = await createVaultNote("", cleanTarget);
      await refreshVault();
      setWorkspaceError(null);
      router.push(`/dashboard/recent?note=${encodeURIComponent(createdPath)}`);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not open or create linked note.",
      );
    }
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await flushPendingSave();
      const createdPath = await createVaultNote(newNoteModal.folder, newNoteModal.title);
      setNewNoteModal({ open: false, folder: "", title: "" });
      await refreshVault();
      setWorkspaceError(null);
      router.push(`/dashboard/recent?note=${encodeURIComponent(createdPath)}`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not create note on disk.");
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
        router.push(`/dashboard/recent?note=${encodeURIComponent(nextPath)}`);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not rename or move page.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const targetPath = deleteTarget.path;
      if (pendingWriteRef.current?.path === targetPath) {
        pendingWriteRef.current = null;
      }
      await deleteVaultNote(targetPath);
      setDeleteTarget(null);
      await refreshVault();
      setWorkspaceError(null);
      if (activeNotePath === targetPath) {
        setSaveState("saved");
        router.push("/dashboard/recent");
      }
    } catch (err) {
      setDeleteTarget(null);
      setWorkspaceError(err instanceof Error ? err.message : "Could not delete page from disk.");
    }
  };

  const handleConfirmDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    try {
      const targetFolder = deleteFolderTarget;
      if (pendingWriteRef.current && pendingWriteRef.current.path.startsWith(`${targetFolder}/`)) {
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
        router.push("/dashboard/recent");
      }
    } catch (err) {
      setDeleteFolderTarget(null);
      setWorkspaceError(
        err instanceof Error ? err.message : "Could not delete folder from local disk.",
      );
    }
  };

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
        router.push(`/dashboard/recent?note=${encodeURIComponent(lastImported)}`);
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

  if (hydrating) {
    return <VaultWorkspaceSkeleton mode={routeMode === "overview" ? "home" : "library"} />;
  }

  if (vaultState.status !== "ready" || !vaultState.config) {
    return (
      <div className="min-h-dvh overflow-x-clip bg-background text-foreground">
        <VaultOnboarding
          state={vaultState}
          onConnected={(next) => {
            setVaultState(next);
            if (routeMode === "overview" && next.status === "ready") {
              router.push("/dashboard/recent");
            }
          }}
        />
      </div>
    );
  }

  const favoriteFiles = vaultState.files.filter((f) => f.pinned);
  const handleToggleFavorite = async (target: VaultFileRecord) => {
    try {
      const updated = await togglePinnedNote(target.path);
      const next = await loadVaultSnapshot();
      setVaultState({ ...next, config: updated ?? next.config });
      setWorkspaceError(null);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Could not update Favorites.");
    }
  };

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
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2">
              <SidebarTrigger className="size-7 shrink-0 text-muted-foreground hover:text-foreground" />
              <Link
                href="/dashboard"
                className="truncate font-sans text-sm font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden"
              >
                {vaultState.vaultName}
              </Link>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="New page"
              title="New page"
              onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
              className="size-7 shrink-0 text-muted-foreground hover:text-foreground group-data-[collapsible=icon]:hidden"
            >
              <PikaIcon icon={PencilEditIcon} className="size-4" aria-hidden="true" />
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
            <PikaIcon icon={SearchIcon} className="size-4" aria-hidden="true" />
          </Button>

          <input
            ref={importInputRef}
            type="file"
            accept=".md,text/markdown"
            multiple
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
                    render={<Link href="/dashboard" />}
                  >
                    <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
                    <span>Home</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "recent" && !activeFile}
                    render={<Link href="/dashboard/recent" />}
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
                    type="button"
                    onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
                  >
                    <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
                    <span>New page</span>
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
                        onClick={() => void navigateToNote(file.path)}
                      >
                        <PikaIcon
                          icon={StarIcon}
                          className="size-3.5 shrink-0 text-brand-purple"
                          aria-hidden="true"
                        />
                        <span className="truncate">{file.title}</span>
                      </SidebarMenuButton>
                      <SidebarFileActionsMenu
                        file={file}
                        onTogglePin={handleToggleFavorite}
                        onRenameMove={(target) =>
                          setRenameModal({ file: target, targetPath: target.path })
                        }
                        onExportFile={downloadMarkdownFile}
                        onDeleteNote={(target) => setDeleteTarget(target)}
                      />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Private Vault Folder Tree */}
          <SidebarGroup className="py-1.5 group-data-[collapsible=icon]:hidden">
            <SidebarGroupLabel className="text-[11px] font-medium text-muted-foreground">
              Private
            </SidebarGroupLabel>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Private folder options"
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
              title="New page"
              aria-label="New page in Private"
              onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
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
                  onToggleFolder={(fp) =>
                    setExpandedFolders((prev) => ({ ...prev, [fp]: !(prev[fp] ?? true) }))
                  }
                  onSelectNote={(np) => void navigateToNote(np)}
                  onNewNoteInFolder={(fp) => setNewNoteModal({ open: true, folder: fp, title: "" })}
                  onDeleteFolder={(fp) => setDeleteFolderTarget(fp)}
                  onTogglePin={handleToggleFavorite}
                  onRenameMove={(target) =>
                    setRenameModal({ file: target, targetPath: target.path })
                  }
                  onExportFile={downloadMarkdownFile}
                  onDeleteNote={(f) => setDeleteTarget(f)}
                />
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border/80 p-2.5 group-data-[collapsible=icon]:p-2">
          <div className="flex items-center justify-between gap-1 group-data-[collapsible=icon]:flex-col">
            <div className="flex min-w-0 items-center gap-1 group-data-[collapsible=icon]:flex-col">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Back to landing page"
                title="Modus landing page"
                nativeButton={false}
                render={<Link href="/" />}
              >
                <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
              </Button>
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
                <PikaIcon icon={RefreshIcon} className="size-4" aria-hidden="true" />
              </Button>
              <button
                type="button"
                onClick={async () => {
                  await flushPendingSave();
                  await disconnectVault();
                  setVaultState({
                    status: "uninitialized",
                    storageMode: null,
                    vaultName: "",
                    vaultPath: "",
                    config: null,
                    files: [],
                    folders: [],
                  });
                }}
                className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
              >
                Switch vault
              </button>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Open Vault Settings"
              title="Vault Settings"
              onClick={() => setSettingsOpen(true)}
            >
              <PikaIcon icon={Settings01Icon} className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset
        className={`relative flex flex-col bg-background ${
          activeFile ? "h-dvh overflow-hidden" : "min-h-dvh overflow-x-clip"
        }`}
      >
        {/* Mobile-Only Top Navigation Bar (<768px) */}
        <header
          aria-label="Mobile navigation"
          className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-background/95 px-3 backdrop-blur-md md:hidden"
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <SidebarTrigger className="size-9 shrink-0 rounded-lg text-foreground hover:bg-surface" />
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              {activeFile ? activeFile.title : routeMode === "overview" ? "Home" : "Library"}
            </span>
          </div>

          <nav aria-label="Workspace quick links" className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Home"
              aria-current={routeMode === "overview" && !activeFile ? "page" : undefined}
              nativeButton={false}
              render={<Link href="/dashboard" />}
              className={`size-9 rounded-lg ${
                routeMode === "overview" && !activeFile
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Library"
              aria-current={routeMode === "recent" && !activeFile ? "page" : undefined}
              nativeButton={false}
              render={<Link href="/dashboard/recent" />}
              className={`size-9 rounded-lg ${
                routeMode === "recent" && !activeFile
                  ? "bg-surface text-foreground"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              <PikaIcon icon={LayoutGridStackLeftIcon} className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Search pages"
              onClick={() => setSearchOpen(true)}
              className="size-9 rounded-lg text-muted-foreground hover:bg-surface hover:text-foreground"
            >
              <PikaIcon icon={SearchIcon} className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              aria-label="New page"
              onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
              className="size-9 rounded-lg bg-brand-purple text-brand-purple-foreground hover:bg-brand-purple/90"
            >
              <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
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
                className="cursor-pointer font-medium underline underline-offset-2 hover:text-foreground"
              >
                Sync disk
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceError(null)}
                className="cursor-pointer font-medium text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Route Content: Active Block Editor OR Clean Notion Home / Library */}
        {activeFile ? (
          <BlockEditor
            file={activeFile}
            settings={effectiveSettings}
            saveState={saveState}
            onRetrySave={() => void flushPendingSave()}
            onChangeMarkdown={handleMarkdownChange}
            onTogglePin={() => void handleToggleFavorite(activeFile)}
            onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
            onDownloadMarkdown={() => downloadMarkdownFile(activeFile)}
          />
        ) : (
          <VaultLibraryView
            mode={routeMode === "overview" ? "home" : "library"}
            files={vaultState.files}
            folders={vaultState.folders}
            recentEntries={vaultState.config.recentFiles}
            onOpenNote={(path) => void navigateToNote(path)}
            onNewPage={(folder = "") => setNewNoteModal({ open: true, folder, title: "" })}
            onToggleFavorite={(target) => void handleToggleFavorite(target)}
            onRenameMove={(target) => setRenameModal({ file: target, targetPath: target.path })}
            onExportFile={downloadMarkdownFile}
            onDeleteNote={(target) => setDeleteTarget(target)}
          />
        )}
      </SidebarInset>

      {/* Quick Search Command Palette (Clean Titles & Locations, No Raw Paths) */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} title="Search Pages">
        <Command>
          <CommandInput placeholder="Search pages by title or folder..." />
          <CommandList>
            <CommandEmpty>No matching pages found.</CommandEmpty>
            <CommandGroup heading="Pages">
              {vaultState.files.map((file) => (
                <CommandItem
                  key={file.path}
                  value={`${file.title} ${file.folder || "Private"}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    void navigateToNote(file.path);
                  }}
                >
                  <PikaIcon
                    icon={file.pinned ? StarIcon : File02Icon}
                    className={`size-4 ${file.pinned ? "text-brand-purple" : "text-muted-foreground"}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{file.title}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {file.folder || "Private"}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>

      {/* Create Note Modal */}
      <Dialog
        open={newNoteModal.open}
        onOpenChange={(open) => setNewNoteModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">New Markdown Note</DialogTitle>
            <DialogDescription className="text-xs">
              Creates a real <code className="font-mono">.md</code> file inside your local vault.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateNoteSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-note-title" className="text-xs">
                Note Title
              </Label>
              <Input
                id="new-note-title"
                name="noteTitle"
                enterKeyHint="next"
                placeholder="Project Ideas"
                value={newNoteModal.title}
                onChange={(e) => setNewNoteModal((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-note-folder-select" className="text-xs">
                Location
              </Label>
              <select
                id="new-note-folder-select"
                name="noteFolderLocation"
                value={
                  newNoteModal.folder === ""
                    ? ""
                    : vaultState.folders.includes(newNoteModal.folder)
                      ? newNoteModal.folder
                      : "__CUSTOM__"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setNewNoteModal((prev) => ({
                    ...prev,
                    folder: val === "__CUSTOM__" ? prev.folder || "Notes" : val,
                  }));
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <option value="">Private (Vault Root)</option>
                {vaultState.folders.map((folder) => (
                  <option key={folder} value={folder}>
                    {folder}
                  </option>
                ))}
                <option value="__CUSTOM__">Custom folder path...</option>
              </select>
              {(newNoteModal.folder !== "" && !vaultState.folders.includes(newNoteModal.folder)) ||
              newNoteModal.folder ? (
                <Input
                  id="new-note-folder"
                  name="noteFolder"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label="Folder path"
                  placeholder="Planning (leave empty for root)"
                  value={newNoteModal.folder}
                  onChange={(e) => setNewNoteModal((prev) => ({ ...prev, folder: e.target.value }))}
                  className="text-xs"
                />
              ) : null}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewNoteModal({ open: false, folder: "", title: "" })}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-brand-purple text-brand-purple-foreground"
              >
                Create Note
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
        <DialogContent className="sm:max-w-md">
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
                id="new-folder-name"
                name="folderPath"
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
        <DialogContent className="sm:max-w-md">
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
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{deleteTarget?.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes this page from your local drive (bypassing OS Trash/Recycle
              Bin). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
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
        <AlertDialogContent>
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
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDeleteFolder()}
            >
              Delete Folder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Vault Settings & Site-Managed `.modus/config.json` Overrides */}
      <VaultSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={vaultState.config}
        onConfigUpdated={handleConfigUpdated}
      />
    </SidebarProvider>
  );
}
