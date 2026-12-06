import { extractDocumentStats, parseMarkdownToDocument } from "@/lib/markdown-blocks";

export type VaultStorageMode = "filesystem";

export type VaultThemePreference = "system" | "light" | "dark";
export type VaultFontStyle = "sans" | "serif" | "mono";
export type VaultFontSize = "sm" | "md" | "lg";
export type VaultEditorWidth = "readable" | "wide";

export interface VaultEditorSettings {
  theme: VaultThemePreference;
  fontStyle: VaultFontStyle;
  fontSize: VaultFontSize;
  editorWidth: VaultEditorWidth;
  showWordCount: boolean;
  showOutline: boolean;
  autoSaveMs: number;
}

export interface VaultRecentEntry {
  path: string;
  title: string;
  updatedAt: string;
  blockCount: number;
  wordCount: number;
}

export interface ModusVaultConfig {
  schemaVersion: 1;
  managedBy: "modus-web";
  vaultName: string;
  vaultPath: string;
  storageMode: VaultStorageMode;
  createdAt: string;
  updatedAt: string;
  defaults: VaultEditorSettings;
  overrides: Partial<VaultEditorSettings>;
  pinnedPaths: string[];
  recentFiles: VaultRecentEntry[];
}

export interface VaultFileRecord {
  path: string;
  name: string;
  title: string;
  folder: string;
  content: string;
  updatedAt: string;
  size: number;
  wordCount: number;
  blockCount: number;
  pinned: boolean;
}

export interface VaultTreeNode {
  kind: "folder" | "file";
  name: string;
  path: string;
  children?: VaultTreeNode[];
  file?: VaultFileRecord;
}

export const CONFIG_DIR_NAME = ".modus";
export const CONFIG_FILE_NAME = "config.json";
export const CONFIG_DISPLAY_PATH = ".modus/config.json";

export const DEFAULT_VAULT_SETTINGS: VaultEditorSettings = {
  theme: "system",
  fontStyle: "sans",
  fontSize: "md",
  editorWidth: "readable",
  showWordCount: true,
  showOutline: true,
  autoSaveMs: 600,
};

export function resolveEffectiveSettings(config: ModusVaultConfig): VaultEditorSettings {
  return {
    ...config.defaults,
    ...config.overrides,
  };
}

export function createInitialConfig(
  vaultName: string,
  vaultPath: string,
  storageMode: VaultStorageMode,
): ModusVaultConfig {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultName,
    vaultPath,
    storageMode,
    createdAt: now,
    updatedAt: now,
    defaults: { ...DEFAULT_VAULT_SETTINGS },
    overrides: {},
    pinnedPaths: ["Welcome to Modus.md"],
    recentFiles: [],
  };
}

interface DirHandleWithPermissions extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
}

const IDB_NAME = "modus-vault-db";
const IDB_VERSION = 2;
const STORE_SESSION = "session";
const ACTIVE_VAULT_KEY = "active-vault";

interface PersistedSessionRecord {
  key: string;
  storageMode: VaultStorageMode;
  vaultName: string;
  vaultPath: string;
  dirHandle?: DirHandleWithPermissions;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable in this browser environment."));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION, { keyPath: "key" });
      }
      if (db.objectStoreNames.contains("virtual_files")) {
        db.deleteObjectStore("virtual_files");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "showDirectoryPicker" in window &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      "function"
  );
}

export function normalizeVaultPath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..")
    .join("/");
}

export function getParentFolder(filePath: string): string {
  const norm = normalizeVaultPath(filePath);
  const idx = norm.lastIndexOf("/");
  return idx === -1 ? "" : norm.slice(0, idx);
}

export function getDisplayTitle(fileName: string, content?: string): string {
  if (content) {
    const h1 = content.match(/^#\s+(.+)$/m);
    if (h1?.[1]?.trim()) return h1[1].trim();
  }
  return fileName.replace(/\.md$/i, "");
}

const STARTER_NOTES: Record<string, string> = {
  "Welcome to Modus.md": `---
created: 2026-12-06
tags: [vault, modus, guide]
---

# Welcome to Modus

Modus saves every note inside your local vault as clean, portable Markdown (\`.md\`), while giving you Notion-style blocks you can edit, transform, and rearrange freely.

> [!NOTE]
> Your vault settings live in \`.modus/config.json\`, managed automatically by the site so your overrides follow your local vault cleanly.

## Try block rearrangement & tools

- [ ] Drag the \`⋮⋮\` handle on the left of any block to reorder your note
- [ ] Type \`/\` on a new line to insert headings, callouts, toggles, tables, or code blocks
- [x] Connect your local disk folder like an Obsidian vault

<details>
<summary>Keyboard & Markdown shortcuts inside blocks</summary>

Press \`Enter\` to create a new block below, \`Alt + ↑ / ↓\` to nudge blocks up or down cleanly, or select any text to open the inline formatting bar for **bold**, *italic*, \`code\`, and [[WikiLinks]].

</details>

| Capability | File Format | Portability |
| --- | --- | --- |
| Block Editor | Standard .md | Opens in Obsidian & VS Code |
| Vault Config | .modus/config.json | Site-managed overrides |
`,
  "Planning/Weekly Roadmap.md": `# Weekly Roadmap

Capture weekly priorities in plain checklists and rearrange blocks as focus shifts.

## Top Priorities

- [ ] Outline lecture notes in [[Ideas/Canvas & Blocks]]
- [ ] Review modular blocks workflow
- [ ] Sync local vault backup to drive

> Progress compounds when structure stays lightweight.

\`\`\`ts
export const vaultPortability = {
  format: "markdown",
  managedConfig: ".modus/config.json",
  vendorLockIn: false,
};
\`\`\`
`,
  "Ideas/Canvas & Blocks.md": `# Canvas & Blocks

Every paragraph, heading, checklist, callout, and table inside this note is parsed straight from Markdown.

## Linking Ideas

Link related notes seamlessly with [[Welcome to Modus]] or [[Planning/Weekly Roadmap]].

> [!TIP]
> You can switch any block into another type using the left \`⋮⋮\` menu without losing your text.
`,
};

export interface VaultConnectionState {
  status: "uninitialized" | "needs-permission" | "ready";
  storageMode: VaultStorageMode | null;
  vaultName: string;
  vaultPath: string;
  config: ModusVaultConfig | null;
  files: VaultFileRecord[];
  folders: string[];
}

interface ActiveRuntime {
  storageMode: VaultStorageMode;
  vaultName: string;
  vaultPath: string;
  dirHandle?: DirHandleWithPermissions;
}

let runtime: ActiveRuntime | null = null;

async function ensureDirectoryPath(
  root: DirHandleWithPermissions,
  folderPath: string,
  create: boolean,
): Promise<DirHandleWithPermissions> {
  const clean = normalizeVaultPath(folderPath);
  if (!clean) return root;
  let current: DirHandleWithPermissions = root;
  for (const part of clean.split("/")) {
    current = (await current.getDirectoryHandle(part, { create })) as DirHandleWithPermissions;
  }
  return current;
}

async function readTextFileFromDisk(
  root: DirHandleWithPermissions,
  relPath: string,
): Promise<{ content: string; updatedAt: string; size: number } | null> {
  try {
    const clean = normalizeVaultPath(relPath);
    const parent = getParentFolder(clean);
    const fileName = clean.split("/").pop() ?? clean;
    const dir = await ensureDirectoryPath(root, parent, false);
    const fh = await dir.getFileHandle(fileName, { create: false });
    const file = await fh.getFile();
    const content = await file.text();
    return {
      content,
      updatedAt: new Date(file.lastModified || Date.now()).toISOString(),
      size: file.size,
    };
  } catch {
    return null;
  }
}

async function writeTextFileToDisk(
  root: DirHandleWithPermissions,
  relPath: string,
  content: string,
): Promise<void> {
  const clean = normalizeVaultPath(relPath);
  const parent = getParentFolder(clean);
  const fileName = clean.split("/").pop() ?? clean;
  const dir = await ensureDirectoryPath(root, parent, true);
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

async function scanDiskVault(
  dir: DirHandleWithPermissions,
  prefix = "",
  pinnedSet: Set<string>,
): Promise<{ files: VaultFileRecord[]; folders: string[] }> {
  const files: VaultFileRecord[] = [];
  const folders: string[] = [];

  const iterableDir = dir as unknown as {
    entries?: () => AsyncIterable<[string, FileSystemHandle]>;
  };
  const iterator = iterableDir.entries?.();
  if (!iterator) return { files, folders };

  for await (const [name, handle] of iterator) {
    if (name === CONFIG_DIR_NAME || name.startsWith(".")) continue;
    const relPath = prefix ? `${prefix}/${name}` : name;

    if (handle.kind === "directory") {
      folders.push(relPath);
      const nested = await scanDiskVault(handle as DirHandleWithPermissions, relPath, pinnedSet);
      files.push(...nested.files);
      folders.push(...nested.folders);
    } else if (handle.kind === "file" && name.toLowerCase().endsWith(".md")) {
      const file = await (handle as FileSystemFileHandle).getFile();
      const content = await file.text();
      const parsed = parseMarkdownToDocument(content);
      const stats = extractDocumentStats(parsed.blocks);
      files.push({
        path: relPath,
        name,
        title: getDisplayTitle(name, content),
        folder: prefix,
        content,
        updatedAt: new Date(file.lastModified || Date.now()).toISOString(),
        size: file.size,
        wordCount: stats.wordCount,
        blockCount: stats.blockCount,
        pinned: pinnedSet.has(relPath),
      });
    }
  }

  return { files, folders };
}

function mergeWithDefaults(
  raw: Partial<ModusVaultConfig>,
  fallback: ModusVaultConfig,
): ModusVaultConfig {
  return {
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultName: raw.vaultName || fallback.vaultName,
    vaultPath: raw.vaultPath || fallback.vaultPath,
    storageMode: raw.storageMode || fallback.storageMode,
    createdAt: raw.createdAt || fallback.createdAt,
    updatedAt: raw.updatedAt || new Date().toISOString(),
    defaults: {
      ...DEFAULT_VAULT_SETTINGS,
      ...raw.defaults,
    },
    overrides: {
      ...raw.overrides,
    },
    pinnedPaths: Array.isArray(raw.pinnedPaths) ? raw.pinnedPaths : fallback.pinnedPaths,
    recentFiles: Array.isArray(raw.recentFiles) ? raw.recentFiles : fallback.recentFiles,
  };
}

export async function readManagedConfig(): Promise<ModusVaultConfig | null> {
  if (!runtime?.dirHandle) return null;
  const fallback = createInitialConfig(runtime.vaultName, runtime.vaultPath, "filesystem");

  const existing = await readTextFileFromDisk(
    runtime.dirHandle,
    `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`,
  );
  if (!existing) {
    await writeTextFileToDisk(
      runtime.dirHandle,
      `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`,
      JSON.stringify(fallback, null, 2),
    );
    return fallback;
  }
  try {
    const parsed = JSON.parse(existing.content) as Partial<ModusVaultConfig>;
    return mergeWithDefaults(parsed, fallback);
  } catch {
    return fallback;
  }
}

async function writeManagedConfig(next: ModusVaultConfig): Promise<ModusVaultConfig> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const stamped: ModusVaultConfig = {
    ...next,
    schemaVersion: 1,
    managedBy: "modus-web",
    storageMode: "filesystem",
    updatedAt: new Date().toISOString(),
  };
  const json = JSON.stringify(stamped, null, 2);
  await writeTextFileToDisk(runtime.dirHandle, `${CONFIG_DIR_NAME}/${CONFIG_FILE_NAME}`, json);
  return stamped;
}

export async function updateConfigOverrides(
  patch: Partial<VaultEditorSettings>,
): Promise<ModusVaultConfig> {
  const current = await readManagedConfig();
  if (!current) throw new Error("No active vault config available.");
  const nextOverrides: Partial<VaultEditorSettings> = {
    ...current.overrides,
    ...patch,
  };
  return writeManagedConfig({
    ...current,
    overrides: nextOverrides,
  });
}

export async function resetConfigOverrides(): Promise<ModusVaultConfig> {
  const current = await readManagedConfig();
  if (!current) throw new Error("No active vault config available.");
  return writeManagedConfig({
    ...current,
    overrides: {},
  });
}

export async function updateVaultPathLabel(newPath: string): Promise<ModusVaultConfig> {
  const current = await readManagedConfig();
  if (!current) throw new Error("No active vault config available.");
  if (runtime) {
    runtime.vaultPath = newPath;
    await idbPut<PersistedSessionRecord>(STORE_SESSION, {
      key: ACTIVE_VAULT_KEY,
      storageMode: runtime.storageMode,
      vaultName: runtime.vaultName,
      vaultPath: newPath,
      dirHandle: runtime.dirHandle,
    });
  }
  return writeManagedConfig({
    ...current,
    vaultPath: newPath,
  });
}

export async function loadVaultSnapshot(): Promise<VaultConnectionState> {
  if (!runtime?.dirHandle) {
    return {
      status: "uninitialized",
      storageMode: null,
      vaultName: "",
      vaultPath: "",
      config: null,
      files: [],
      folders: [],
    };
  }

  const config = await readManagedConfig();
  const pinnedSet = new Set(config?.pinnedPaths ?? []);
  const scanned = await scanDiskVault(runtime.dirHandle, "", pinnedSet);
  const files = scanned.files.toSorted(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
  const folders = scanned.folders.toSorted((a, b) => a.localeCompare(b));

  return {
    status: "ready",
    storageMode: "filesystem",
    vaultName: config?.vaultName || runtime.vaultName,
    vaultPath: config?.vaultPath || runtime.vaultPath,
    config,
    files,
    folders,
  };
}

export async function restoreSavedVault(): Promise<VaultConnectionState> {
  try {
    const saved = await idbGet<PersistedSessionRecord>(STORE_SESSION, ACTIVE_VAULT_KEY);
    if (!saved || saved.storageMode !== "filesystem" || !saved.dirHandle) {
      if (saved) {
        await idbDelete(STORE_SESSION, ACTIVE_VAULT_KEY);
      }
      runtime = null;
      return loadVaultSnapshot();
    }

    const perm = (await saved.dirHandle.queryPermission?.({ mode: "readwrite" })) ?? "prompt";
    runtime = {
      storageMode: "filesystem",
      vaultName: saved.vaultName,
      vaultPath: saved.vaultPath,
      dirHandle: saved.dirHandle,
    };
    if (perm !== "granted") {
      return {
        status: "needs-permission",
        storageMode: "filesystem",
        vaultName: saved.vaultName,
        vaultPath: saved.vaultPath,
        config: null,
        files: [],
        folders: [],
      };
    }
    return loadVaultSnapshot();
  } catch {
    return {
      status: "uninitialized",
      storageMode: null,
      vaultName: "",
      vaultPath: "",
      config: null,
      files: [],
      folders: [],
    };
  }
}

export async function grantSavedVaultPermission(): Promise<VaultConnectionState> {
  if (!runtime?.dirHandle) {
    return restoreSavedVault();
  }
  const state = (await runtime.dirHandle.requestPermission?.({ mode: "readwrite" })) ?? "denied";
  if (state !== "granted") {
    throw new Error("Local drive folder permission was not granted.");
  }
  return loadVaultSnapshot();
}

export async function connectDiskVault(customPathLabel?: string): Promise<VaultConnectionState> {
  if (!isFileSystemAccessSupported()) {
    throw new Error("File System Access API is not supported in this browser.");
  }
  const picker = (
    window as unknown as {
      showDirectoryPicker: (options?: {
        id?: string;
        mode?: "read" | "readwrite";
      }) => Promise<FileSystemDirectoryHandle>;
    }
  ).showDirectoryPicker;

  const dirHandle = (await picker({
    id: "modus-local-vault",
    mode: "readwrite",
  })) as DirHandleWithPermissions;

  const perm = (await dirHandle.requestPermission?.({ mode: "readwrite" })) ?? "granted";
  if (perm !== "granted") {
    throw new Error("Read & write access is required to store notes and .modus/config.json.");
  }

  const vaultName = dirHandle.name || "Modus Vault";
  const vaultPath = customPathLabel?.trim() || `local://${vaultName}`;

  runtime = {
    storageMode: "filesystem",
    vaultName,
    vaultPath,
    dirHandle,
  };

  await idbPut<PersistedSessionRecord>(STORE_SESSION, {
    key: ACTIVE_VAULT_KEY,
    storageMode: "filesystem",
    vaultName,
    vaultPath,
    dirHandle,
  });

  // Ensure site-managed config exists inside .modus/config.json
  const config = await readManagedConfig();
  const existingSnapshot = await scanDiskVault(dirHandle, "", new Set(config?.pinnedPaths ?? []));

  // Populate starter Markdown files only if the local folder has no .md notes yet
  if (existingSnapshot.files.length === 0) {
    for (const [relPath, content] of Object.entries(STARTER_NOTES)) {
      await writeTextFileToDisk(dirHandle, relPath, content);
    }
  }

  if (config) {
    await writeManagedConfig({
      ...config,
      vaultName,
      vaultPath,
      storageMode: "filesystem",
    });
  }

  return loadVaultSnapshot();
}

export async function disconnectVault(): Promise<void> {
  runtime = null;
  await idbDelete(STORE_SESSION, ACTIVE_VAULT_KEY);
}

export async function saveVaultFile(
  relPath: string,
  content: string,
): Promise<ModusVaultConfig | null> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const clean = normalizeVaultPath(relPath);
  const now = new Date().toISOString();

  await writeTextFileToDisk(runtime.dirHandle, clean, content);

  // Record in managed .modus/config.json recentFiles
  const config = await readManagedConfig();
  if (!config) return null;
  const parsed = parseMarkdownToDocument(content);
  const stats = extractDocumentStats(parsed.blocks);
  const name = clean.split("/").pop() ?? clean;
  const entry: VaultRecentEntry = {
    path: clean,
    title: getDisplayTitle(name, content),
    updatedAt: now,
    blockCount: stats.blockCount,
    wordCount: stats.wordCount,
  };
  const nextRecent = [entry, ...config.recentFiles.filter((item) => item.path !== clean)].slice(
    0,
    25,
  );
  return writeManagedConfig({
    ...config,
    recentFiles: nextRecent,
  });
}

export async function recordRecentNoteOpen(
  file: VaultFileRecord,
): Promise<ModusVaultConfig | null> {
  const config = await readManagedConfig();
  if (!config) return null;
  const entry: VaultRecentEntry = {
    path: file.path,
    title: file.title,
    updatedAt: new Date().toISOString(),
    blockCount: file.blockCount,
    wordCount: file.wordCount,
  };
  const nextRecent = [entry, ...config.recentFiles.filter((item) => item.path !== file.path)].slice(
    0,
    25,
  );
  return writeManagedConfig({
    ...config,
    recentFiles: nextRecent,
  });
}

export async function createVaultNote(
  folderPath: string,
  title: string,
  initialBody?: string,
): Promise<string> {
  const safeBase =
    title
      .trim()
      .replace(/[<>:"/\\|?*]+/g, "-")
      .replace(/\.md$/i, "") || "Untitled Note";
  const folderClean = normalizeVaultPath(folderPath);
  const fileName = `${safeBase}.md`;
  const targetPath = folderClean ? `${folderClean}/${fileName}` : fileName;

  const content =
    initialBody ?? `# ${safeBase}\n\nStart writing in Markdown or type \`/\` for blocks.\n`;

  await saveVaultFile(targetPath, content);
  return targetPath;
}

export async function createVaultFolder(folderPath: string): Promise<string> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const clean = normalizeVaultPath(folderPath);
  if (!clean) throw new Error("Folder name cannot be empty.");

  await ensureDirectoryPath(runtime.dirHandle, clean, true);
  return clean;
}

export async function deleteVaultNote(relPath: string): Promise<void> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const clean = normalizeVaultPath(relPath);

  const parent = getParentFolder(clean);
  const fileName = clean.split("/").pop() ?? clean;
  const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
  await dir.removeEntry(fileName);

  const config = await readManagedConfig();
  if (config) {
    await writeManagedConfig({
      ...config,
      pinnedPaths: config.pinnedPaths.filter((p) => p !== clean),
      recentFiles: config.recentFiles.filter((r) => r.path !== clean),
    });
  }
}

export async function deleteVaultFolder(folderPath: string): Promise<void> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const clean = normalizeVaultPath(folderPath);
  if (!clean) throw new Error("Cannot delete the vault root folder.");

  const parent = getParentFolder(clean);
  const folderName = clean.split("/").pop() ?? clean;
  const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
  await dir.removeEntry(folderName, { recursive: true });

  const prefix = `${clean}/`;
  const config = await readManagedConfig();
  if (config) {
    await writeManagedConfig({
      ...config,
      pinnedPaths: config.pinnedPaths.filter((p) => p !== clean && !p.startsWith(prefix)),
      recentFiles: config.recentFiles.filter((r) => r.path !== clean && !r.path.startsWith(prefix)),
    });
  }
}

export async function renameOrMoveVaultNote(oldPath: string, nextPath: string): Promise<string> {
  if (!runtime?.dirHandle) throw new Error("No active local disk vault connected.");
  const cleanOld = normalizeVaultPath(oldPath);
  let cleanNext = normalizeVaultPath(nextPath);
  if (!cleanNext.toLowerCase().endsWith(".md")) {
    cleanNext = `${cleanNext}.md`;
  }
  if (cleanOld === cleanNext) return cleanNext;

  const fileData = await readTextFileFromDisk(runtime.dirHandle, cleanOld);
  if (!fileData) throw new Error("Source note not found.");
  const content = fileData.content;
  await writeTextFileToDisk(runtime.dirHandle, cleanNext, content);
  const parent = getParentFolder(cleanOld);
  const oldName = cleanOld.split("/").pop() ?? cleanOld;
  const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
  await dir.removeEntry(oldName);

  const config = await readManagedConfig();
  if (config) {
    await writeManagedConfig({
      ...config,
      pinnedPaths: config.pinnedPaths.map((p) => (p === cleanOld ? cleanNext : p)),
      recentFiles: config.recentFiles.map((r) =>
        r.path === cleanOld
          ? {
              ...r,
              path: cleanNext,
              title: getDisplayTitle(cleanNext.split("/").pop() ?? cleanNext, content),
            }
          : r,
      ),
    });
  }

  return cleanNext;
}

export async function togglePinnedNote(relPath: string): Promise<ModusVaultConfig | null> {
  const clean = normalizeVaultPath(relPath);
  const config = await readManagedConfig();
  if (!config) return null;
  const exists = config.pinnedPaths.includes(clean);
  const nextPinned = exists
    ? config.pinnedPaths.filter((p) => p !== clean)
    : [...config.pinnedPaths, clean];
  return writeManagedConfig({
    ...config,
    pinnedPaths: nextPinned,
  });
}

export function buildVaultTree(files: VaultFileRecord[], folders: string[]): VaultTreeNode[] {
  const rootNodes: VaultTreeNode[] = [];
  const folderMap = new Map<string, VaultTreeNode>();

  const ensureFolderNode = (folderPath: string): VaultTreeNode | null => {
    const clean = normalizeVaultPath(folderPath);
    if (!clean) return null;
    if (folderMap.has(clean)) return folderMap.get(clean) ?? null;

    const segments = clean.split("/");
    let acc = "";
    let parentChildren = rootNodes;

    for (const segment of segments) {
      acc = acc ? `${acc}/${segment}` : segment;
      let node = folderMap.get(acc);
      if (!node) {
        node = { kind: "folder", name: segment, path: acc, children: [] };
        folderMap.set(acc, node);
        parentChildren.push(node);
      }
      parentChildren = node.children ?? [];
    }
    return folderMap.get(clean) ?? null;
  };

  for (const folder of folders) {
    ensureFolderNode(folder);
  }

  for (const file of files) {
    const fileNode: VaultTreeNode = {
      kind: "file",
      name: file.name,
      path: file.path,
      file,
    };
    if (file.folder) {
      const folderNode = ensureFolderNode(file.folder);
      folderNode?.children?.push(fileNode);
    } else {
      rootNodes.push(fileNode);
    }
  }

  const sortTree = (nodes: VaultTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children) sortTree(node.children);
    }
  };

  sortTree(rootNodes);
  return rootNodes;
}
