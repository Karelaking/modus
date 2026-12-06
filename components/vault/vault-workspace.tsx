"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  DeleteDustbin01Icon,
  DownloadBarDownIcon,
  File02Icon,
  FolderIcon,
  GridDashboard02Icon,
  HomeSimpleIcon,
  PencilEditIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  Settings01Icon,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { BlockEditor } from "@/components/vault/block-editor";
import { VaultOnboarding } from "@/components/vault/vault-onboarding";
import { VaultSettingsDialog } from "@/components/vault/vault-settings-dialog";
import {
  buildVaultTree,
  createVaultFolder,
  createVaultNote,
  DEFAULT_VAULT_SETTINGS,
  deleteVaultFolder,
  deleteVaultNote,
  disconnectVault,
  loadVaultSnapshot,
  type ModusVaultConfig,
  normalizeVaultPath,
  recordRecentNoteOpen,
  renameOrMoveVaultNote,
  resolveEffectiveSettings,
  restoreSavedVault,
  saveVaultFile,
  togglePinnedNote,
  type VaultConnectionState,
  type VaultFileRecord,
  type VaultTreeNode,
} from "@/lib/modus-vault";

interface VaultWorkspaceProps {
  routeMode: "overview" | "recent";
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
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
        aria-label={`Manage ${file.name}`}
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 absolute top-1.5 right-1 flex aspect-square w-5 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:ring-2 md:opacity-0"
      >
        <PikaIcon icon={ThreeDotsMenuHorizontalIcon} className="size-3.5" aria-hidden="true" />
        <span className="sr-only">Manage {file.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => onTogglePin(file)}>
          <PikaIcon icon={PinIcon} className="size-3.5" aria-hidden="true" />
          <span>{file.pinned ? "Unpin note" : "Pin note"}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onRenameMove(file)}>
          <PikaIcon icon={PencilEditIcon} className="size-3.5" aria-hidden="true" />
          <span>Rename / Move</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExportFile(file)}>
          <PikaIcon icon={DownloadBarDownIcon} className="size-3.5" aria-hidden="true" />
          <span>Export .md</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => onDeleteNote(file)}>
          <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
          <span>Delete file</span>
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
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground peer-hover/menu-button:opacity-100 group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 absolute top-1.5 right-1 flex aspect-square w-5 cursor-pointer items-center justify-center rounded-md p-0 outline-hidden transition-opacity focus-visible:ring-2 md:opacity-0"
      >
        <PikaIcon icon={ThreeDotsMenuHorizontalIcon} className="size-3.5" aria-hidden="true" />
        <span className="sr-only">Manage folder {folderName}</span>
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
                icon={node.file?.pinned ? PinIcon : File02Icon}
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

  const [saveState, setSaveState] = React.useState<"saved" | "saving" | "dirty">("saved");
  const [expandedFolders, setExpandedFolders] = React.useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  // Recent & File Manager filters
  const [filterText, setFilterText] = React.useState("");
  const [folderFilter, setFolderFilter] = React.useState<string>("ALL");
  const [sortBy, setSortBy] = React.useState<"recent" | "title" | "blocks" | "size">("recent");
  const [recentViewMode, setRecentViewMode] = React.useState<"list" | "gallery">("list");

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
    const next = await loadVaultSnapshot();
    setVaultState(next);
    return next;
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
      const target = vaultState.files.find((f) => f.path === notePath);
      if (target) {
        const nextCfg = await recordRecentNoteOpen(target);
        if (nextCfg) {
          setVaultState((prev) => ({ ...prev, config: nextCfg }));
        }
      }
      router.push(`/dashboard/recent?note=${encodeURIComponent(notePath)}`);
    },
    [router, vaultState.files],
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
      setSaveState("dirty");

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      const delay = effectiveSettings.autoSaveMs || 500;
      saveTimerRef.current = window.setTimeout(async () => {
        setSaveState("saving");
        try {
          const updatedConfig = await saveVaultFile(targetPath, nextContent);
          const next = await loadVaultSnapshot();
          setVaultState({
            ...next,
            config: updatedConfig ?? next.config,
          });
          setSaveState("saved");
        } catch {
          setSaveState("dirty");
        }
      }, delay);
    },
    [activeFile, effectiveSettings.autoSaveMs],
  );

  React.useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleOpenWikiLink = async (rawTarget: string) => {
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
    const createdPath = await createVaultNote("", cleanTarget);
    await refreshVault();
    router.push(`/dashboard/recent?note=${encodeURIComponent(createdPath)}`);
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const createdPath = await createVaultNote(newNoteModal.folder, newNoteModal.title);
    setNewNoteModal({ open: false, folder: "", title: "" });
    await refreshVault();
    router.push(`/dashboard/recent?note=${encodeURIComponent(createdPath)}`);
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderModal.name.trim()) return;
    await createVaultFolder(newFolderModal.name);
    setNewFolderModal({ open: false, name: "" });
    await refreshVault();
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameModal.file || !renameModal.targetPath.trim()) return;
    const oldPath = renameModal.file.path;
    const nextPath = await renameOrMoveVaultNote(oldPath, renameModal.targetPath);
    setRenameModal({ file: null, targetPath: "" });
    await refreshVault();
    if (activeNotePath === oldPath) {
      router.push(`/dashboard/recent?note=${encodeURIComponent(nextPath)}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetPath = deleteTarget.path;
    await deleteVaultNote(targetPath);
    setDeleteTarget(null);
    await refreshVault();
    if (activeNotePath === targetPath) {
      router.push("/dashboard/recent");
    }
  };

  const handleConfirmDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    const targetFolder = deleteFolderTarget;
    await deleteVaultFolder(targetFolder);
    setDeleteFolderTarget(null);
    if (folderFilter === targetFolder || folderFilter.startsWith(`${targetFolder}/`)) {
      setFolderFilter("ALL");
    }
    await refreshVault();
    if (
      activeNotePath &&
      (activeNotePath === targetFolder || activeNotePath.startsWith(`${targetFolder}/`))
    ) {
      router.push("/dashboard/recent");
    }
  };

  const handleImportFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    let lastImported = "";
    for (const f of Array.from(fileList)) {
      if (!f.name.toLowerCase().endsWith(".md") && !f.type.includes("markdown")) continue;
      const text = await f.text();
      const targetName = normalizeVaultPath(f.name);
      await saveVaultFile(targetName, text);
      lastImported = targetName;
    }
    await refreshVault();
    if (lastImported) {
      router.push(`/dashboard/recent?note=${encodeURIComponent(lastImported)}`);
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

  const filteredRecentFiles = React.useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = vaultState.files.filter((f) => {
      if (folderFilter === "ROOT" && f.folder !== "") return false;
      if (folderFilter !== "ALL" && folderFilter !== "ROOT" && f.folder !== folderFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q) ||
        f.content.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "blocks") return b.blockCount - a.blockCount;
      if (sortBy === "size") return b.size - a.size;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return list;
  }, [vaultState.files, filterText, folderFilter, sortBy]);

  if (hydrating) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-background text-sm text-muted-foreground">
        Loading local Modus vault...
      </div>
    );
  }

  if (vaultState.status !== "ready" || !vaultState.config) {
    return (
      <div className="h-dvh overflow-hidden bg-background text-foreground">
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

  const totalWords = vaultState.files.reduce((sum, f) => sum + f.wordCount, 0);
  const totalBlocks = vaultState.files.reduce((sum, f) => sum + f.blockCount, 0);
  const pinnedFiles = vaultState.files.filter((f) => f.pinned);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b border-sidebar-border p-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/dashboard"
              className="flex min-w-0 items-center gap-2.5 font-heading text-sm font-semibold tracking-tight text-sidebar-foreground group-data-[collapsible=icon]:hidden"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
                <PikaIcon icon={File02Icon} className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="truncate">{vaultState.vaultName}</div>
                <div className="truncate font-mono text-[10px] font-normal text-muted-foreground">
                  {vaultState.vaultPath}
                </div>
              </div>
            </Link>
            <SidebarTrigger className="size-7 shrink-0" />
          </div>

          <div className="mt-2 flex flex-col gap-1.5 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between rounded-lg border border-sidebar-border bg-background/80 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <PikaIcon icon={SearchIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Search...</span>
                </span>
                <kbd className="rounded bg-surface px-1 py-0.5 font-mono text-[10px]">Ctrl+K</kbd>
              </button>
              <Button
                type="button"
                size="icon-sm"
                aria-label="New Markdown note"
                title="New note"
                onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
                className="size-8 shrink-0 rounded-lg bg-brand-purple text-brand-purple-foreground hover:bg-brand-purple/90"
              >
                <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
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
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNewFolderModal({ open: true, name: "" })}
                className="h-7 justify-start gap-1.5 bg-background/70 px-2 text-[11px]"
              >
                <PikaIcon icon={FolderIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">New Folder</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => importInputRef.current?.click()}
                className="h-7 justify-start gap-1.5 bg-background/70 px-2 text-[11px]"
              >
                <PikaIcon icon={UploadBarUpIcon} className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Import .md</span>
              </Button>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "overview" && !activeFile}
                    render={<Link href="/dashboard" />}
                  >
                    <PikaIcon icon={GridDashboard02Icon} className="size-4" aria-hidden="true" />
                    <span>Dashboard Overview</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={routeMode === "recent" && !activeFile}
                    render={<Link href="/dashboard/recent" />}
                  >
                    <PikaIcon icon={ClockIcon} className="size-4" aria-hidden="true" />
                    <span>Recent Files</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton type="button" onClick={() => setSettingsOpen(true)}>
                    <PikaIcon icon={Settings01Icon} className="size-4" aria-hidden="true" />
                    <span>Vault Config</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarSeparator />

          {pinnedFiles.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel>Pinned</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {pinnedFiles.map((file) => (
                    <SidebarMenuItem key={`pin:${file.path}`}>
                      <SidebarMenuButton
                        type="button"
                        isActive={activeNotePath === file.path}
                        onClick={() => void navigateToNote(file.path)}
                      >
                        <PikaIcon
                          icon={PinIcon}
                          className="size-3.5 text-brand-purple"
                          aria-hidden="true"
                        />
                        <span className="truncate">{file.title}</span>
                      </SidebarMenuButton>
                      <SidebarFileActionsMenu
                        file={file}
                        onTogglePin={async (target) => {
                          const updated = await togglePinnedNote(target.path);
                          const next = await loadVaultSnapshot();
                          setVaultState({ ...next, config: updated ?? next.config });
                        }}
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

          <SidebarGroup>
            <SidebarGroupLabel>Local Disk Vault</SidebarGroupLabel>
            <SidebarGroupAction
              title="New note"
              aria-label="New Markdown note"
              onClick={() => setNewNoteModal({ open: true, folder: "", title: "" })}
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            </SidebarGroupAction>
            <SidebarGroupContent>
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
                onTogglePin={async (target) => {
                  const updated = await togglePinnedNote(target.path);
                  const next = await loadVaultSnapshot();
                  setVaultState({ ...next, config: updated ?? next.config });
                }}
                onRenameMove={(target) => setRenameModal({ file: target, targetPath: target.path })}
                onExportFile={downloadMarkdownFile}
                onDeleteNote={(f) => setDeleteTarget(f)}
              />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
            <span className="flex min-w-0 items-center gap-1.5 font-mono">
              <PikaIcon
                icon={FolderIcon}
                className="size-3 shrink-0 text-brand-purple"
                aria-hidden="true"
              />
              <span className="truncate">{vaultState.vaultName}</span>
            </span>
            <button
              type="button"
              onClick={async () => {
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
              className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] hover:bg-surface hover:text-foreground"
            >
              Switch
            </button>
          </div>
          <div className="flex items-center justify-between gap-1 group-data-[collapsible=icon]:flex-col">
            <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Back to landing page"
                nativeButton={false}
                render={<Link href="/" />}
              >
                <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
              </Button>
              <ThemeToggle />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Open Vault Config"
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
        {!activeFile && (
          <>
            <div
              aria-hidden="true"
              className="faq-ellipse-glow pointer-events-none absolute inset-0"
            />
            <div
              aria-hidden="true"
              className="notion-grid-corner pointer-events-none absolute inset-0 opacity-30"
            />
          </>
        )}
        <div className="fixed top-3 left-3 z-30 md:hidden">
          <SidebarTrigger className="size-9 rounded-lg border border-border bg-card/90 shadow-xs backdrop-blur" />
        </div>

        {/* Route Content: Active Block Editor OR `/dashboard` Overview OR `/dashboard/recent` Manager */}
        {activeFile ? (
          <BlockEditor
            file={activeFile}
            settings={effectiveSettings}
            saveState={saveState}
            onChangeMarkdown={handleMarkdownChange}
            onTogglePin={async () => {
              const updated = await togglePinnedNote(activeFile.path);
              const next = await loadVaultSnapshot();
              setVaultState({ ...next, config: updated ?? next.config });
            }}
            onOpenWikiLink={(target) => void handleOpenWikiLink(target)}
            onDownloadMarkdown={() => downloadMarkdownFile(activeFile)}
          />
        ) : routeMode === "overview" ? (
          <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-10 sm:px-8 sm:py-12">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
              <div className="flex flex-col gap-1.5">
                <span className="type-eyebrow text-brand-purple">Local Vault Connected</span>
                <h1 className="type-heading text-foreground">{vaultState.vaultName}</h1>
                <p className="font-mono text-xs text-muted-foreground">
                  Path: {vaultState.vaultPath}
                </p>
              </div>
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/dashboard/recent" />}
                className="min-h-11 gap-2 rounded-full bg-brand-purple px-5 text-sm font-medium text-brand-purple-foreground shadow-[0_10px_28px_-10px_color-mix(in_oklab,var(--brand-purple)_65%,transparent)] hover:bg-brand-purple/92"
              >
                <span>Open Recent Notes</span>
                <PikaIcon icon={ArrowRightIcon} className="size-4" aria-hidden="true" />
              </Button>
            </div>

            {/* Landing-Page Hairline Split-Grid Vault Stats */}
            <div className="split-grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-4">
              <div className="flex flex-col gap-1 p-5">
                <span className="type-eyebrow text-muted-foreground">Markdown Notes</span>
                <span className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                  {vaultState.files.length}
                </span>
              </div>
              <div className="flex flex-col gap-1 p-5">
                <span className="type-eyebrow text-muted-foreground">Folders</span>
                <span className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                  {vaultState.folders.length}
                </span>
              </div>
              <div className="flex flex-col gap-1 p-5">
                <span className="type-eyebrow text-muted-foreground">Total Blocks</span>
                <span className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                  {totalBlocks}
                </span>
              </div>
              <div className="flex flex-col gap-1 p-5">
                <span className="type-eyebrow text-muted-foreground">Total Words</span>
                <span className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                  {totalWords}
                </span>
              </div>
            </div>

            {/* Quick Start Recent Notes Grid */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="type-subheading text-foreground">Recent Notes</h2>
                <Link
                  href="/dashboard/recent"
                  className="text-xs font-medium text-brand-purple hover:underline"
                >
                  View recent files →
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {vaultState.files.slice(0, 6).map((file) => (
                  <Card
                    key={file.path}
                    className="group cursor-pointer rounded-xl border border-border bg-card shadow-none ring-0 transition-colors hover:border-brand-purple/45 hover:bg-surface/55"
                    onClick={() => void navigateToNote(file.path)}
                  >
                    <CardHeader className="gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          {file.folder || "Root"}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatRelativeTime(file.updatedAt)}
                        </span>
                      </div>
                      <CardTitle className="font-heading text-base tracking-[-0.015em] group-hover:text-brand-purple">
                        {file.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-2 text-xs">
                        {file.content.replace(/^---[\s\S]*?---\s*/, "").slice(0, 120)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span>{file.blockCount} blocks</span>
                      <span>·</span>
                      <span>{file.wordCount} words</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* `/dashboard/recent` — Authentic Notion Home / Recently Visited & Pages Database View */
          <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col gap-9 px-5 py-10 sm:px-8 sm:py-12">
            {/* Calm Notion-Style Page Header */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <PikaIcon
                  icon={FolderIcon}
                  className="size-3.5 text-brand-purple"
                  aria-hidden="true"
                />
                <span className="font-mono">{vaultState.vaultName}</span>
                <span aria-hidden="true">·</span>
                <span>{vaultState.files.length} pages</span>
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                Home
              </h1>
            </div>

            {/* 1. Notion-Style "Recently visited" Page Card Shelf */}
            {vaultState.files.length > 0 && (
              <section aria-labelledby="recently-visited-heading" className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <PikaIcon icon={ClockIcon} className="size-3.5" aria-hidden="true" />
                  <h2 id="recently-visited-heading">Recently visited</h2>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {vaultState.files.slice(0, 8).map((file, idx) => (
                    <button
                      key={`recent-card:${file.path}`}
                      type="button"
                      onClick={() => void navigateToNote(file.path)}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-brand-purple/40 hover:bg-surface/65"
                    >
                      {/* Notion Cover Header Strip */}
                      <div
                        className={`h-11 w-full border-b border-border/60 ${
                          file.pinned
                            ? "bg-gradient-to-br from-brand-purple-soft via-brand-purple-soft/45 to-surface"
                            : idx % 2 === 0
                              ? "bg-surface"
                              : "bg-surface/65"
                        }`}
                      />
                      {/* Overlapping Square Page Icon Badge */}
                      <div className="px-3.5 pb-3.5">
                        <div className="-mt-3.5 mb-2 flex size-7 items-center justify-center rounded-md border border-border bg-card text-foreground">
                          <PikaIcon
                            icon={file.pinned ? PinIcon : File02Icon}
                            className={`size-3.5 ${
                              file.pinned ? "text-brand-purple" : "text-muted-foreground"
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="truncate text-[13px] font-medium text-foreground group-hover:text-brand-purple">
                          {file.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="truncate font-mono">{file.folder || "Root"}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{formatRelativeTime(file.updatedAt)}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 2. Notion-Style Inline Database ("All pages" List / Gallery) */}
            <section aria-labelledby="all-pages-heading" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
                <div className="flex items-center gap-4">
                  <h2
                    id="all-pages-heading"
                    className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                  >
                    <PikaIcon icon={File02Icon} className="size-3.5" aria-hidden="true" />
                    <span>All pages</span>
                  </h2>

                  {/* Notion View Switcher Tabs */}
                  <div
                    className="flex items-center gap-1 text-xs"
                    role="tablist"
                    aria-label="View layout"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={recentViewMode === "list"}
                      onClick={() => setRecentViewMode("list")}
                      className={`cursor-pointer rounded-md px-2 py-1 font-medium transition-colors ${
                        recentViewMode === "list"
                          ? "bg-surface text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      List
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={recentViewMode === "gallery"}
                      onClick={() => setRecentViewMode("gallery")}
                      className={`cursor-pointer rounded-md px-2 py-1 font-medium transition-colors ${
                        recentViewMode === "gallery"
                          ? "bg-surface text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Gallery
                    </button>
                  </div>
                </div>

                {/* Borderless Inline Notion Controls: Filter, Folder, Sort */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <PikaIcon
                      icon={SearchIcon}
                      className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      value={filterText}
                      onChange={(e) => setFilterText(e.target.value)}
                      placeholder="Filter..."
                      aria-label="Filter Markdown pages"
                      className="h-7 w-36 border-transparent bg-transparent pl-6.5 text-xs shadow-none hover:bg-surface focus-visible:border-border focus-visible:bg-background"
                    />
                  </div>

                  <select
                    aria-label="Filter by folder"
                    value={folderFilter}
                    onChange={(e) => setFolderFilter(e.target.value)}
                    className="h-7 cursor-pointer rounded-md border border-transparent bg-transparent px-2 text-xs text-muted-foreground outline-none hover:bg-surface hover:text-foreground"
                  >
                    <option value="ALL">All folders</option>
                    <option value="ROOT">Root</option>
                    {vaultState.folders.map((folder) => (
                      <option key={folder} value={folder}>
                        {folder}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sort pages"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="h-7 cursor-pointer rounded-md border border-transparent bg-transparent px-2 text-xs text-muted-foreground outline-none hover:bg-surface hover:text-foreground"
                  >
                    <option value="recent">Recent</option>
                    <option value="title">A-Z</option>
                    <option value="blocks">Most blocks</option>
                    <option value="size">File size</option>
                  </select>
                </div>
              </div>

              {filteredRecentFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface/35 px-6 py-12 text-center">
                  <PikaIcon
                    icon={File02Icon}
                    className="size-7 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-foreground">No matching pages</p>
                  <p className="text-xs text-muted-foreground">
                    Create a new page from the left sidebar or clear your filter.
                  </p>
                </div>
              ) : recentViewMode === "list" ? (
                <ul className="flex flex-col gap-0.5">
                  {filteredRecentFiles.map((file) => (
                    <li key={file.path}>
                      <button
                        type="button"
                        onClick={() => void navigateToNote(file.path)}
                        className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-surface/80"
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2.5">
                          <PikaIcon
                            icon={file.pinned ? PinIcon : File02Icon}
                            className={`size-4 shrink-0 ${
                              file.pinned ? "text-brand-purple" : "text-muted-foreground"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-foreground group-hover:text-brand-purple">
                            {file.title}
                          </span>
                          {file.folder && (
                            <span className="hidden shrink-0 rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                              {file.folder}
                            </span>
                          )}
                        </span>

                        <span className="flex shrink-0 items-center gap-4 text-xs text-muted-foreground">
                          <span className="hidden sm:inline">{file.blockCount} blocks</span>
                          <span className="w-16 text-right whitespace-nowrap">
                            {formatRelativeTime(file.updatedAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRecentFiles.map((file) => (
                    <button
                      key={`gal:${file.path}`}
                      type="button"
                      aria-label={`Open ${file.title}`}
                      onClick={() => void navigateToNote(file.path)}
                      className="group flex cursor-pointer flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-brand-purple/40 hover:bg-surface/65"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground group-hover:text-brand-purple">
                            <PikaIcon
                              icon={file.pinned ? PinIcon : File02Icon}
                              className={`size-3.5 shrink-0 ${
                                file.pinned ? "text-brand-purple" : "text-muted-foreground"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{file.title}</span>
                          </span>
                        </div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {file.content
                            .replace(/^---[\s\S]*?---\s*/, "")
                            .replace(/^#+\s+/gm, "")
                            .trim()
                            .slice(0, 110) || "Empty Markdown page"}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="rounded bg-surface px-1.5 py-0.5 font-mono">
                          {file.folder || "Root"}
                        </span>
                        <span>
                          {file.blockCount} blocks · {formatRelativeTime(file.updatedAt)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </SidebarInset>

      {/* Quick Search Command Palette */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} title="Search Vault Notes">
        <Command>
          <CommandInput placeholder="Search Markdown notes by title or path..." />
          <CommandList>
            <CommandEmpty>No matching Markdown files found.</CommandEmpty>
            <CommandGroup heading="Vault Notes">
              {vaultState.files.map((file) => (
                <CommandItem
                  key={file.path}
                  value={`${file.title} ${file.path}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    void navigateToNote(file.path);
                  }}
                >
                  <PikaIcon
                    icon={File02Icon}
                    className="size-4 text-brand-purple"
                    aria-hidden="true"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{file.title}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                      {file.path}
                    </span>
                  </div>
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
                placeholder="Project Ideas"
                value={newNoteModal.title}
                onChange={(e) => setNewNoteModal((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-note-folder" className="text-xs">
                Folder (optional)
              </Label>
              <Input
                id="new-note-folder"
                placeholder="Planning (leave empty for root)"
                value={newNoteModal.folder}
                onChange={(e) => setNewNoteModal((prev) => ({ ...prev, folder: e.target.value }))}
              />
            </div>
            <DialogFooter>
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
              Organize `.md` notes into local subdirectories.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateFolderSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-folder-name" className="text-xs">
                Folder Path
              </Label>
              <Input
                id="new-folder-name"
                placeholder="Research/Drafts"
                value={newFolderModal.name}
                onChange={(e) => setNewFolderModal((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </div>
            <DialogFooter>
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
              Update filename or subfolder path inside the local vault.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rename-path-input" className="text-xs">
                Target Path (.md)
              </Label>
              <Input
                id="rename-path-input"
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
            <AlertDialogTitle>Delete Markdown file?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes <code className="font-mono text-foreground">{deleteTarget?.path}</code>{" "}
              from your local vault. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void handleConfirmDelete()}>
              Delete File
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
            <AlertDialogTitle>Delete folder?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes <code className="font-mono text-foreground">{deleteFolderTarget}</code>{" "}
              and all Markdown notes or subfolders inside it from your local drive. This action
              cannot be undone.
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
