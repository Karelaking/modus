import { extractDocumentStats, parseMarkdownToDocument } from "@/lib/markdown-blocks";
import {
  computeAssetHash,
  extractModusAssetName,
  isModusAssetUrl,
  makeModusAssetUrl,
  mediaObjectUrlCache,
  optimizeMediaForVault,
} from "@/lib/modus-media";
import {
  CANVAS_FILE_EXTENSION,
  createStarterCanvasMarkdown,
  isCanvasFilePath,
  serializeCanvasMarkdown,
  stripVaultExtension,
  validateCanvasMarkdownPayload,
} from "@/lib/modus-canvas";
import {
  createBlankDatabaseMarkdown,
  createStarterDatabaseMarkdown,
  DB_FILE_EXTENSION,
  isDatabaseFilePath,
} from "@/lib/modus-db";
import { buildVaultGraph, type VaultGraphData } from "@/lib/modus-graph";
import { getPageIcon } from "@/lib/modus-page-style";
import {
  hasDisallowedBinaryControlChars,
  isSafeVaultPath,
  isSafeVaultSegment,
  safeJsonParseObject,
} from "@/lib/utils";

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
  vaultId?: string;
  vaultName: string;
  vaultPath: string;
  storageMode: VaultStorageMode;
  createdAt: string;
  updatedAt: string;
  seededDefaults?: boolean;
  deletedDefaultPaths?: string[];
  defaults: VaultEditorSettings;
  overrides: Partial<VaultEditorSettings>;
  pinnedPaths: string[];
  recentFiles: VaultRecentEntry[];
}

export interface SavedVaultSummary {
  id: string;
  vaultName: string;
  vaultPath: string;
  lastOpenedAt: string;
  permission: PermissionState;
}

export interface VaultFileRecord {
  path: string;
  name: string;
  title: string;
  icon?: string | null;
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
export const MAP_FILE_NAME = "map.json";
export const MAP_DISPLAY_PATH = ".modus/map.json";
export const GLOBAL_CONFIG_STORAGE_KEY = "modus:global-config:v1";

const MAX_NOTE_FILE_BYTES = 10 * 1024 * 1024;
const MAX_CANVAS_FILE_BYTES = 25 * 1024 * 1024;
const MAP_PERSIST_DEBOUNCE_MS = 1200;
const ALLOWED_MANAGED_FILES = new Set([CONFIG_FILE_NAME, MAP_FILE_NAME]);

export interface ModusGlobalConfig {
  schemaVersion: 1;
  onboardingCompleted: boolean;
  onboardingDismissedAt: string | null;
  lastActiveVaultId: string | null;
  confirmBeforeDelete: boolean;
  rememberVaultCacheInBrowser: boolean;
  updatedAt: string;
}

export const DEFAULT_GLOBAL_CONFIG: ModusGlobalConfig = {
  schemaVersion: 1,
  onboardingCompleted: false,
  onboardingDismissedAt: null,
  lastActiveVaultId: null,
  confirmBeforeDelete: true,
  rememberVaultCacheInBrowser: true,
  updatedAt: new Date(0).toISOString(),
};

const VALID_THEMES = new Set<VaultThemePreference>(["system", "light", "dark"]);
const VALID_FONT_STYLES = new Set<VaultFontStyle>(["sans", "serif", "mono"]);
const VALID_FONT_SIZES = new Set<VaultFontSize>(["sm", "md", "lg"]);
const VALID_EDITOR_WIDTHS = new Set<VaultEditorWidth>(["readable", "wide"]);

function sanitizeEditorSettingsPatch(raw: unknown): Partial<VaultEditorSettings> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const clean: Partial<VaultEditorSettings> = {};

  if (typeof obj.theme === "string" && VALID_THEMES.has(obj.theme as VaultThemePreference)) {
    clean.theme = obj.theme as VaultThemePreference;
  }
  if (typeof obj.fontStyle === "string" && VALID_FONT_STYLES.has(obj.fontStyle as VaultFontStyle)) {
    clean.fontStyle = obj.fontStyle as VaultFontStyle;
  }
  if (typeof obj.fontSize === "string" && VALID_FONT_SIZES.has(obj.fontSize as VaultFontSize)) {
    clean.fontSize = obj.fontSize as VaultFontSize;
  }
  if (
    typeof obj.editorWidth === "string" &&
    VALID_EDITOR_WIDTHS.has(obj.editorWidth as VaultEditorWidth)
  ) {
    clean.editorWidth = obj.editorWidth as VaultEditorWidth;
  }
  if (typeof obj.showWordCount === "boolean") {
    clean.showWordCount = obj.showWordCount;
  }
  if (typeof obj.showOutline === "boolean") {
    clean.showOutline = obj.showOutline;
  }
  if (typeof obj.autoSaveMs === "number" && Number.isFinite(obj.autoSaveMs)) {
    clean.autoSaveMs = Math.min(60_000, Math.max(200, Math.round(obj.autoSaveMs)));
  }

  return clean;
}

export function readGlobalConfig(): ModusGlobalConfig {
  if (typeof window === "undefined") {
    return { ...DEFAULT_GLOBAL_CONFIG };
  }
  try {
    const raw = window.localStorage.getItem(GLOBAL_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GLOBAL_CONFIG };
    const parsed = safeJsonParseObject(raw);
    if (!parsed) return { ...DEFAULT_GLOBAL_CONFIG };
    return {
      schemaVersion: 1,
      onboardingCompleted:
        typeof parsed.onboardingCompleted === "boolean"
          ? parsed.onboardingCompleted
          : DEFAULT_GLOBAL_CONFIG.onboardingCompleted,
      onboardingDismissedAt:
        typeof parsed.onboardingDismissedAt === "string" ? parsed.onboardingDismissedAt : null,
      lastActiveVaultId:
        typeof parsed.lastActiveVaultId === "string" ? parsed.lastActiveVaultId : null,
      confirmBeforeDelete:
        typeof parsed.confirmBeforeDelete === "boolean"
          ? parsed.confirmBeforeDelete
          : DEFAULT_GLOBAL_CONFIG.confirmBeforeDelete,
      rememberVaultCacheInBrowser:
        typeof parsed.rememberVaultCacheInBrowser === "boolean"
          ? parsed.rememberVaultCacheInBrowser
          : DEFAULT_GLOBAL_CONFIG.rememberVaultCacheInBrowser,
      updatedAt:
        typeof parsed.updatedAt === "string" ? parsed.updatedAt : DEFAULT_GLOBAL_CONFIG.updatedAt,
    };
  } catch {
    return { ...DEFAULT_GLOBAL_CONFIG };
  }
}

export function updateGlobalConfig(patch: Partial<ModusGlobalConfig>): ModusGlobalConfig {
  const current = readGlobalConfig();
  const next: ModusGlobalConfig = {
    schemaVersion: 1,
    onboardingCompleted:
      typeof patch.onboardingCompleted === "boolean"
        ? patch.onboardingCompleted
        : current.onboardingCompleted,
    onboardingDismissedAt:
      patch.onboardingDismissedAt === null || typeof patch.onboardingDismissedAt === "string"
        ? patch.onboardingDismissedAt
        : current.onboardingDismissedAt,
    lastActiveVaultId:
      patch.lastActiveVaultId === null || typeof patch.lastActiveVaultId === "string"
        ? patch.lastActiveVaultId
        : current.lastActiveVaultId,
    confirmBeforeDelete:
      typeof patch.confirmBeforeDelete === "boolean"
        ? patch.confirmBeforeDelete
        : current.confirmBeforeDelete,
    rememberVaultCacheInBrowser:
      typeof patch.rememberVaultCacheInBrowser === "boolean"
        ? patch.rememberVaultCacheInBrowser
        : current.rememberVaultCacheInBrowser,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(GLOBAL_CONFIG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / private-mode storage errors
    }
  }
  return next;
}

export function markOnboardingCompleted(vaultId?: string | null): ModusGlobalConfig {
  const current = readGlobalConfig();
  const resolvedVaultId = vaultId === undefined ? current.lastActiveVaultId : vaultId;
  if (
    current.onboardingCompleted &&
    current.lastActiveVaultId === resolvedVaultId &&
    current.onboardingDismissedAt
  ) {
    return current;
  }
  return updateGlobalConfig({
    onboardingCompleted: true,
    onboardingDismissedAt: current.onboardingDismissedAt ?? new Date().toISOString(),
    lastActiveVaultId: resolvedVaultId,
  });
}

export function resetOnboardingState(): ModusGlobalConfig {
  return updateGlobalConfig({
    onboardingCompleted: false,
    onboardingDismissedAt: null,
  });
}

export async function isOriginStoragePersisted(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persisted) {
    return false;
  }
  try {
    return await navigator.storage.persisted();
  } catch {
    return false;
  }
}

export async function requestOriginStoragePersistence(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) {
      return true;
    }
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Non-blocking fallback
  }
  return false;
}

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

function generateVaultId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `vault-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createInitialConfig(
  vaultName: string,
  vaultPath: string,
  storageMode: VaultStorageMode,
  vaultId = generateVaultId(),
): ModusVaultConfig {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultId,
    vaultName,
    vaultPath,
    storageMode,
    createdAt: now,
    updatedAt: now,
    seededDefaults: true,
    deletedDefaultPaths: [],
    defaults: { ...DEFAULT_VAULT_SETTINGS },
    overrides: {},
    pinnedPaths: ["Welcome to Threadboard.md"],
    recentFiles: [],
  };
}

interface DirHandleWithPermissions extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
}

const IDB_NAME = "modus-vault-db";
const IDB_VERSION = 5;
const STORE_SESSION = "session";
const STORE_VAULTS = "vaults";
const STORE_VAULT_CACHE = "vault_cache";
const STORE_ASSETS = "vault_assets";
const ACTIVE_VAULT_KEY = "active-vault";
const ASSETS_SUBDIR_NAME = "assets";
const MAX_ASSET_FILE_BYTES = 20 * 1024 * 1024;

interface PersistedSessionRecord {
  key: string;
  vaultId?: string;
  storageMode: VaultStorageMode;
  vaultName: string;
  vaultPath: string;
  dirHandle?: DirHandleWithPermissions;
}

interface PersistedVaultRecord {
  id: string;
  vaultName: string;
  vaultPath: string;
  lastOpenedAt: string;
  dirHandle: DirHandleWithPermissions;
}

interface PersistedAssetRecord {
  key: string;
  vaultId: string;
  assetName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: string;
}

interface CachedVaultSnapshot {
  vaultId: string;
  vaultName: string;
  vaultPath: string;
  config: ModusVaultConfig;
  files: VaultFileRecord[];
  folders: string[];
  pendingSync?: boolean;
  configDirty?: boolean;
  dirtyPaths?: string[];
  deletedPaths?: string[];
  deletedFolders?: string[];
  cachedAt: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      dbPromise = null;
      reject(new Error("IndexedDB is unavailable in this browser environment."));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_VAULTS)) {
        db.createObjectStore(STORE_VAULTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_VAULT_CACHE)) {
        db.createObjectStore(STORE_VAULT_CACHE, { keyPath: "vaultId" });
      }
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        db.createObjectStore(STORE_ASSETS, { keyPath: "key" });
      }
      if (db.objectStoreNames.contains("virtual_files")) {
        db.deleteObjectStore("virtual_files");
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Failed to open IndexedDB."));
    };
    req.onblocked = () => {
      dbPromise = null;
    };
  });

  return dbPromise;
}

export async function closeVaultDb(): Promise<void> {
  if (!dbPromise) return;
  const current = dbPromise;
  dbPromise = null;
  try {
    const db = await current;
    db.close();
  } catch {
    // Ignore already-failed or closed DB handle
  }
}

async function runIdbOp<R>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<R>,
): Promise<R> {
  const attempt = async (): Promise<R> => {
    const db = await openVaultDb();
    return new Promise<R>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = executor(store);
      let result: R;
      req.onsuccess = () => {
        result = req.result;
        if (mode === "readonly") {
          resolve(result);
        }
      };
      if (mode === "readwrite") {
        tx.oncomplete = () => resolve(result);
      }
      req.onerror = () => reject(req.error);
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
    });
  };

  try {
    return await attempt();
  } catch (err) {
    if (err instanceof DOMException && err.name === "InvalidStateError") {
      dbPromise = null;
      return attempt();
    }
    throw err;
  }
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  return runIdbOp<T | undefined>(storeName, "readonly", (store) => store.get(key));
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const res = await runIdbOp<T[]>(storeName, "readonly", (store) => store.getAll());
  return res ?? [];
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  await runIdbOp(storeName, "readwrite", (store) => store.put(value));
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  await runIdbOp(storeName, "readwrite", (store) => store.delete(key));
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
  if (typeof rawPath !== "string") return "";
  if (!isSafeVaultPath(rawPath, { allowLeadingDotSlash: true })) {
    return "";
  }
  return rawPath
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment, idx) => segment.length > 0 && !(idx === 0 && segment === "."))
    .join("/");
}

function assertSafeVaultPath(rawPath: string, options?: { requireMarkdown?: boolean }): string {
  if (typeof rawPath !== "string" || !isSafeVaultPath(rawPath)) {
    throw new Error(
      "Invalid or restricted vault path. Hidden files, .modus/, and path traversal are not allowed.",
    );
  }
  const clean = normalizeVaultPath(rawPath);
  if (!clean) {
    throw new Error(
      "Invalid or restricted vault path. Hidden files, .modus/, and path traversal are not allowed.",
    );
  }
  if (options?.requireMarkdown) {
    const lower = clean.toLowerCase();
    if (
      !lower.endsWith(".md") ||
      lower === ".md" ||
      lower === ".excalidraw.md" ||
      lower === ".db.md"
    ) {
      throw new Error("Vault notes must use a valid .md, .db.md, or .excalidraw.md filename.");
    }
  }
  return clean;
}

export interface ValidatedMarkdownImport {
  valid: boolean;
  cleanPath: string;
  content: string;
  reason?: string;
}

/**
 * Validates and sanitizes an imported `.md` or `.excalidraw.md` file before persisting to the vault.
 */
export function validateImportedMarkdownFile(
  fileName: string,
  rawContent: string,
): ValidatedMarkdownImport {
  let cleanPath: string;
  try {
    cleanPath = assertSafeVaultPath(fileName, { requireMarkdown: true });
  } catch (err) {
    return {
      valid: false,
      cleanPath: "",
      content: "",
      reason: err instanceof Error ? err.message : "Invalid Markdown filename.",
    };
  }

  if (typeof rawContent !== "string") {
    return {
      valid: false,
      cleanPath,
      content: "",
      reason: "Imported file content must be valid UTF-8 text.",
    };
  }

  const isCanvas = isCanvasFilePath(cleanPath);
  const isDb = isDatabaseFilePath(cleanPath);
  const maxBytes = isCanvas || isDb ? MAX_CANVAS_FILE_BYTES : MAX_NOTE_FILE_BYTES;
  if (rawContent.length > maxBytes) {
    return {
      valid: false,
      cleanPath,
      content: "",
      reason: `File exceeds maximum supported size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }

  if (hasDisallowedBinaryControlChars(rawContent)) {
    return {
      valid: false,
      cleanPath,
      content: "",
      reason:
        "File contains binary or disallowed control characters and cannot be imported as Markdown.",
    };
  }

  const normalizedContent = rawContent.replace(/\0/g, "");

  let finalContent = normalizedContent;

  if (isCanvas) {
    const validation = validateCanvasMarkdownPayload(normalizedContent);
    if (!validation.valid) {
      return {
        valid: false,
        cleanPath,
        content: "",
        reason: validation.reason ?? "Invalid Excalidraw canvas payload.",
      };
    }
    if (validation.sanitized) {
      const title = getDisplayTitle(cleanPath.split("/").pop() ?? cleanPath, normalizedContent);
      finalContent = serializeCanvasMarkdown(title, validation.scene);
    }
  }

  return {
    valid: true,
    cleanPath,
    content: finalContent,
  };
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
  return stripVaultExtension(fileName);
}

const STARTER_NOTES: Record<string, string> = {
  "Welcome to Threadboard.md": `---
created: 2026-12-06
tags: [vault, modus, guide]
---

# Welcome to Threadboard

Threadboard saves every note inside your local vault as clean, portable Markdown (\`.md\`), while giving you Notion-style blocks you can edit, transform, and rearrange freely.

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

Link related notes seamlessly with [[Welcome to Threadboard]] or [[Planning/Weekly Roadmap]].

> [!TIP]
> You can switch any block into another type using the left \`⋮⋮\` menu without losing your text.
`,
  "Planning/Tasks.db.md": createStarterDatabaseMarkdown("Tasks"),
};

export interface VaultConnectionState {
  status: "uninitialized" | "needs-permission" | "ready";
  storageMode: VaultStorageMode | null;
  vaultName: string;
  vaultPath: string;
  config: ModusVaultConfig | null;
  files: VaultFileRecord[];
  folders: string[];
  permissionState?: PermissionState;
  syncSource?: "disk" | "browser-cache";
  pendingDiskSync?: boolean;
}

interface DiskFileCacheEntry {
  lastModified: number;
  size: number;
  record: VaultFileRecord;
}

interface ActiveRuntime {
  vaultId: string;
  storageMode: VaultStorageMode;
  vaultName: string;
  vaultPath: string;
  dirHandle?: DirHandleWithPermissions;
  cachedConfig?: ModusVaultConfig | null;
  hasPendingCacheSync?: boolean;
  diskFileCache: Map<string, DiskFileCacheEntry>;
}

let runtime: ActiveRuntime | null = null;
let configWriteQueue: Promise<unknown> = Promise.resolve();
let mapWriteQueue: Promise<void> = Promise.resolve();
let mapPersistTimer: ReturnType<typeof setTimeout> | null = null;
let pendingMapTask: {
  vaultId: string;
  dirHandle: DirHandleWithPermissions;
  files: VaultFileRecord[];
} | null = null;
const lastMapSignatureByVault = new Map<string, string>();

function clearPendingMapPersist(): void {
  if (mapPersistTimer !== null) {
    clearTimeout(mapPersistTimer);
    mapPersistTimer = null;
  }
  pendingMapTask = null;
}

function runSerializedConfigTask<T>(task: () => Promise<T>): Promise<T> {
  const next = configWriteQueue.then(task, task);
  configWriteQueue = next.catch(() => undefined);
  return next;
}

const STARTER_NOTE_KEYS = Object.keys(STARTER_NOTES);
const STARTER_FOLDER_KEYS = Array.from(
  new Set(STARTER_NOTE_KEYS.map((p) => getParentFolder(p)).filter(Boolean)),
);

function collectStarterPathsUnder(targetPath: string, isFolder: boolean): string[] {
  const clean = normalizeVaultPath(targetPath);
  if (!clean) return [];
  if (!isFolder) {
    return STARTER_NOTE_KEYS.includes(clean) ? [clean] : [];
  }
  const prefix = `${clean}/`;
  const hits: string[] = [];
  if (STARTER_FOLDER_KEYS.some((f) => f === clean || f.startsWith(prefix))) {
    hits.push(clean);
  }
  for (const notePath of STARTER_NOTE_KEYS) {
    if (notePath.startsWith(prefix)) {
      hits.push(notePath);
    }
  }
  return hits;
}

function computeVaultFileStats(
  relPath: string,
  content: string,
): { wordCount: number; blockCount: number } {
  // Avoid splitting huge embedded excalidraw-json or modus-db payloads during keystroke autosaves and disk scans
  const contentForStats = isCanvasFilePath(relPath)
    ? content.replace(
        /(```(?:excalidraw-json|excalidraw|json)\s*\r?\n)[\s\S]*?(\r?\n```)/gi,
        "$1{}\n$2",
      )
    : isDatabaseFilePath(relPath) || content.includes("```modus-db")
      ? content.replace(/(```modus-db\s*\r?\n)[\s\S]*?(\r?\n```)/gi, "$1{}\n$2")
      : content;
  const parsed = parseMarkdownToDocument(contentForStats);
  const stats = extractDocumentStats(parsed.blocks);
  return {
    wordCount: stats.wordCount,
    blockCount: stats.blockCount,
  };
}

async function ensureDirectoryPath(
  root: DirHandleWithPermissions,
  folderPath: string,
  create: boolean,
): Promise<DirHandleWithPermissions> {
  if (!folderPath) return root;
  const clean = assertSafeVaultPath(folderPath);
  let current: DirHandleWithPermissions = root;
  for (const part of clean.split("/")) {
    current = (await current.getDirectoryHandle(part, { create })) as DirHandleWithPermissions;
  }
  return current;
}

async function readManagedInternalFile(
  root: DirHandleWithPermissions,
  fileName: string,
): Promise<{ content: string; updatedAt: string; size: number } | null> {
  if (!ALLOWED_MANAGED_FILES.has(fileName)) return null;
  try {
    const dir = (await root.getDirectoryHandle(CONFIG_DIR_NAME, {
      create: false,
    })) as DirHandleWithPermissions;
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

async function writeManagedInternalFile(
  root: DirHandleWithPermissions,
  fileName: string,
  content: string,
): Promise<void> {
  if (!ALLOWED_MANAGED_FILES.has(fileName)) {
    throw new Error(`Unsupported managed file: ${fileName}`);
  }
  const dir = (await root.getDirectoryHandle(CONFIG_DIR_NAME, {
    create: true,
  })) as DirHandleWithPermissions;
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

async function readTextFileFromDisk(
  root: DirHandleWithPermissions,
  relPath: string,
): Promise<{ content: string; updatedAt: string; size: number; lastModified: number } | null> {
  try {
    const clean = assertSafeVaultPath(relPath);
    const parent = getParentFolder(clean);
    const fileName = clean.split("/").pop() ?? clean;
    const dir = await ensureDirectoryPath(root, parent, false);
    const fh = await dir.getFileHandle(fileName, { create: false });
    const file = await fh.getFile();
    const content = await file.text();
    const lastModified = file.lastModified || Date.now();
    return {
      content,
      updatedAt: new Date(lastModified).toISOString(),
      size: file.size,
      lastModified,
    };
  } catch {
    return null;
  }
}

async function writeTextFileToDisk(
  root: DirHandleWithPermissions,
  relPath: string,
  content: string,
): Promise<{ updatedAt: string; size: number; lastModified: number }> {
  const clean = assertSafeVaultPath(relPath);
  const parent = getParentFolder(clean);
  const fileName = clean.split("/").pop() ?? clean;
  const dir = await ensureDirectoryPath(root, parent, true);
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();

  try {
    const savedFile = await fh.getFile();
    const lastModified = savedFile.lastModified || Date.now();
    return {
      updatedAt: new Date(lastModified).toISOString(),
      size: savedFile.size,
      lastModified,
    };
  } catch {
    const now = Date.now();
    return {
      updatedAt: new Date(now).toISOString(),
      size: content.length,
      lastModified: now,
    };
  }
}

async function scanDiskVault(
  dir: DirHandleWithPermissions,
  prefix = "",
  pinnedSet: Set<string>,
  prevCache?: Map<string, DiskFileCacheEntry>,
  nextCache?: Map<string, DiskFileCacheEntry>,
): Promise<{ files: VaultFileRecord[]; folders: string[] }> {
  const files: VaultFileRecord[] = [];
  const folders: string[] = [];

  const iterableDir = dir as unknown as {
    entries?: () => AsyncIterable<[string, FileSystemHandle]>;
  };
  const iterator = iterableDir.entries?.();
  if (!iterator) return { files, folders };

  const entries: Array<[string, FileSystemHandle]> = [];
  for await (const [name, handle] of iterator) {
    if (name === CONFIG_DIR_NAME || name.startsWith(".") || !isSafeVaultSegment(name)) {
      continue;
    }
    entries.push([name, handle]);
  }

  const subDirPromises: Array<Promise<{ files: VaultFileRecord[]; folders: string[] }>> = [];
  const filePromises: Array<Promise<VaultFileRecord | null>> = [];

  for (const [name, handle] of entries) {
    const relPath = prefix ? `${prefix}/${name}` : name;

    if (handle.kind === "directory") {
      folders.push(relPath);
      subDirPromises.push(
        scanDiskVault(handle as DirHandleWithPermissions, relPath, pinnedSet, prevCache, nextCache),
      );
    } else if (handle.kind === "file" && name.toLowerCase().endsWith(".md")) {
      filePromises.push(
        (async (): Promise<VaultFileRecord | null> => {
          const file = await (handle as FileSystemFileHandle).getFile();
          const maxBytes = isCanvasFilePath(relPath) ? MAX_CANVAS_FILE_BYTES : MAX_NOTE_FILE_BYTES;
          if (file.size > maxBytes) {
            return null;
          }
          const lastModified = file.lastModified || 0;
          const cached = prevCache?.get(relPath);
          if (cached && cached.lastModified === lastModified && cached.size === file.size) {
            const isPinned = pinnedSet.has(relPath);
            let record =
              cached.record.pinned === isPinned
                ? cached.record
                : { ...cached.record, pinned: isPinned };
            // Upgrade cache entries written before page icons existed.
            if (record.icon === undefined) {
              const rawText = await file.text();
              record = { ...record, icon: getPageIcon(rawText.replace(/\0/g, "")) };
            }
            nextCache?.set(relPath, { lastModified, size: file.size, record });
            return record;
          }

          const rawText = await file.text();
          const content = rawText.replace(/\0/g, "");
          const stats = computeVaultFileStats(relPath, content);
          const record: VaultFileRecord = {
            path: relPath,
            name,
            title: getDisplayTitle(name, content),
            icon: getPageIcon(content),
            folder: prefix,
            content,
            updatedAt: new Date(lastModified || Date.now()).toISOString(),
            size: file.size,
            wordCount: stats.wordCount,
            blockCount: stats.blockCount,
            pinned: pinnedSet.has(relPath),
          };
          nextCache?.set(relPath, { lastModified, size: file.size, record });
          return record;
        })(),
      );
    }
  }

  const [resolvedFiles, nestedResults] = await Promise.all([
    Promise.all(filePromises),
    Promise.all(subDirPromises),
  ]);

  for (const record of resolvedFiles) {
    if (record) files.push(record);
  }
  for (const nested of nestedResults) {
    files.push(...nested.files);
    folders.push(...nested.folders);
  }

  return { files, folders };
}

function mergeWithDefaults(
  raw: Record<string, unknown>,
  fallback: ModusVaultConfig,
): ModusVaultConfig {
  const rawDeleted = Array.isArray(raw.deletedDefaultPaths) ? raw.deletedDefaultPaths : [];
  const deletedSet = new Set(
    rawDeleted
      .filter((item): item is string => typeof item === "string")
      .map((item) => normalizeVaultPath(item))
      .filter(Boolean),
  );
  const seeded = typeof raw.seededDefaults === "boolean" ? raw.seededDefaults : true;

  const rawPinned = Array.isArray(raw.pinnedPaths)
    ? raw.pinnedPaths
        .filter((item): item is string => typeof item === "string")
        .map((item) => normalizeVaultPath(item))
        .filter(Boolean)
    : fallback.pinnedPaths;

  const rawRecent = Array.isArray(raw.recentFiles) ? raw.recentFiles : fallback.recentFiles;
  const recentFiles: VaultRecentEntry[] = [];
  for (const item of rawRecent) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const entry = item as Record<string, unknown>;
    if (typeof entry.path !== "string") continue;
    const cleanPath = normalizeVaultPath(entry.path);
    if (!cleanPath || deletedSet.has(cleanPath)) continue;
    recentFiles.push({
      path: cleanPath,
      title: typeof entry.title === "string" ? entry.title : getDisplayTitle(cleanPath),
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : new Date().toISOString(),
      blockCount:
        typeof entry.blockCount === "number" && Number.isFinite(entry.blockCount)
          ? Math.max(0, entry.blockCount)
          : 0,
      wordCount:
        typeof entry.wordCount === "number" && Number.isFinite(entry.wordCount)
          ? Math.max(0, entry.wordCount)
          : 0,
    });
  }

  return {
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultId:
      typeof raw.vaultId === "string" && raw.vaultId.trim()
        ? raw.vaultId.trim()
        : fallback.vaultId || generateVaultId(),
    vaultName:
      typeof raw.vaultName === "string" && raw.vaultName.trim()
        ? raw.vaultName.trim()
        : fallback.vaultName,
    vaultPath:
      typeof raw.vaultPath === "string" && raw.vaultPath.trim()
        ? raw.vaultPath.trim()
        : fallback.vaultPath,
    storageMode: "filesystem",
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt.trim()
        ? raw.createdAt
        : fallback.createdAt,
    updatedAt:
      typeof raw.updatedAt === "string" && raw.updatedAt.trim()
        ? raw.updatedAt
        : new Date().toISOString(),
    seededDefaults: seeded,
    deletedDefaultPaths: Array.from(deletedSet),
    defaults: {
      ...DEFAULT_VAULT_SETTINGS,
      ...sanitizeEditorSettingsPatch(raw.defaults),
    },
    overrides: sanitizeEditorSettingsPatch(raw.overrides),
    pinnedPaths: Array.from(new Set(rawPinned)).filter((p) => !deletedSet.has(p)),
    recentFiles: recentFiles.slice(0, 25),
  };
}

async function tryReadConfigFromHandle(
  dirHandle: DirHandleWithPermissions,
  vaultName: string,
  vaultPath: string,
): Promise<ModusVaultConfig | null> {
  const existing = await readManagedInternalFile(dirHandle, CONFIG_FILE_NAME);
  if (!existing) return null;
  const parsed = safeJsonParseObject(existing.content);
  if (!parsed) return null;
  const fallback = createInitialConfig(vaultName, vaultPath, "filesystem");
  return mergeWithDefaults(parsed, {
    ...fallback,
    pinnedPaths: [],
    seededDefaults: true,
  });
}

async function registerSavedVault(
  vaultId: string,
  vaultName: string,
  vaultPath: string,
  dirHandle: DirHandleWithPermissions,
): Promise<string> {
  let resolvedId = vaultId;
  try {
    const existingList = await idbGetAll<PersistedVaultRecord>(STORE_VAULTS);
    for (const entry of existingList) {
      if (entry.id === resolvedId) break;
      if (entry.dirHandle && dirHandle.isSameEntry) {
        const same = await dirHandle.isSameEntry(entry.dirHandle).catch(() => false);
        if (same) {
          resolvedId = entry.id;
          break;
        }
      }
    }
  } catch {
    // Fallback cleanly to resolvedId if IDB enumeration fails
  }

  const record: PersistedVaultRecord = {
    id: resolvedId,
    vaultName,
    vaultPath,
    lastOpenedAt: new Date().toISOString(),
    dirHandle,
  };
  await idbPut<PersistedVaultRecord>(STORE_VAULTS, record);
  await idbPut<PersistedSessionRecord>(STORE_SESSION, {
    key: ACTIVE_VAULT_KEY,
    vaultId: resolvedId,
    storageMode: "filesystem",
    vaultName,
    vaultPath,
    dirHandle,
  });
  markOnboardingCompleted(resolvedId);
  return resolvedId;
}

async function queryDiskPermission(
  handle: DirHandleWithPermissions | undefined,
  mode: "read" | "readwrite",
): Promise<PermissionState> {
  if (!handle) return "denied";
  if (!handle.queryPermission) return "granted";
  try {
    return await handle.queryPermission({ mode });
  } catch {
    return "prompt";
  }
}

async function readBrowserCacheSnapshot(vaultId: string): Promise<CachedVaultSnapshot | null> {
  try {
    const cached = await idbGet<CachedVaultSnapshot>(STORE_VAULT_CACHE, vaultId);
    if (runtime && runtime.vaultId === vaultId) {
      runtime.hasPendingCacheSync = Boolean(cached?.pendingSync);
    }
    return cached ?? null;
  } catch {
    return null;
  }
}

async function persistBrowserCacheSnapshot(
  snapshot: VaultConnectionState,
  overrides?: Partial<
    Pick<
      CachedVaultSnapshot,
      "pendingSync" | "configDirty" | "dirtyPaths" | "deletedPaths" | "deletedFolders"
    >
  >,
): Promise<void> {
  if (!snapshot.config || !readGlobalConfig().rememberVaultCacheInBrowser) return;
  const vaultId = snapshot.config.vaultId || runtime?.vaultId;
  if (!vaultId) return;
  try {
    const existing = await idbGet<CachedVaultSnapshot>(STORE_VAULT_CACHE, vaultId);
    const pendingSync = overrides?.pendingSync ?? existing?.pendingSync ?? false;
    const record: CachedVaultSnapshot = {
      vaultId,
      vaultName: snapshot.vaultName,
      vaultPath: snapshot.vaultPath,
      config: snapshot.config,
      files: snapshot.files,
      folders: snapshot.folders,
      pendingSync,
      configDirty: overrides?.configDirty ?? existing?.configDirty ?? false,
      dirtyPaths: overrides?.dirtyPaths ?? existing?.dirtyPaths ?? [],
      deletedPaths: overrides?.deletedPaths ?? existing?.deletedPaths ?? [],
      deletedFolders: overrides?.deletedFolders ?? existing?.deletedFolders ?? [],
      cachedAt: new Date().toISOString(),
    };
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, record);
    if (runtime && runtime.vaultId === vaultId) {
      runtime.hasPendingCacheSync = pendingSync;
    }
  } catch {
    // Non-blocking fallback if IndexedDB quota or privacy mode prevents caching
  }
}

async function flushCachedEditsToDisk(): Promise<void> {
  if (!runtime?.dirHandle) return;
  if (runtime.hasPendingCacheSync === false) return;

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (!cached?.pendingSync) {
    runtime.hasPendingCacheSync = false;
    return;
  }

  for (const folder of cached.deletedFolders ?? []) {
    try {
      const clean = assertSafeVaultPath(folder);
      const parent = getParentFolder(clean);
      const folderName = clean.split("/").pop() ?? clean;
      const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
      await dir.removeEntry(folderName, { recursive: true });
    } catch {
      // Already deleted on disk or invalid
    }
  }

  for (const filePath of cached.deletedPaths ?? []) {
    try {
      const clean = assertSafeVaultPath(filePath);
      const parent = getParentFolder(clean);
      const fileName = clean.split("/").pop() ?? clean;
      const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
      await dir.removeEntry(fileName);
      runtime.diskFileCache.delete(clean);
    } catch {
      // Already removed on disk or invalid
    }
  }

  for (const dirtyPath of cached.dirtyPaths ?? []) {
    const file = cached.files.find((item) => item.path === dirtyPath);
    if (file && isSafeVaultPath(file.path)) {
      const savedMeta = await writeTextFileToDisk(runtime.dirHandle, file.path, file.content);
      runtime.diskFileCache.set(file.path, {
        lastModified: savedMeta.lastModified,
        size: savedMeta.size,
        record: { ...file, updatedAt: savedMeta.updatedAt, size: savedMeta.size },
      });
    }
  }

  for (const folder of cached.folders) {
    if (folder && isSafeVaultPath(folder)) {
      await ensureDirectoryPath(runtime.dirHandle, folder, true);
    }
  }

  if (cached.configDirty && cached.config) {
    await writeManagedInternalFile(
      runtime.dirHandle,
      CONFIG_FILE_NAME,
      JSON.stringify(cached.config, null, 2),
    );
    runtime.cachedConfig = cached.config;
  }

  await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
    ...cached,
    pendingSync: false,
    configDirty: false,
    dirtyPaths: [],
    deletedPaths: [],
    deletedFolders: [],
    cachedAt: new Date().toISOString(),
  });
  runtime.hasPendingCacheSync = false;
}

export async function ensureDiskWritePermission(): Promise<boolean> {
  if (!runtime?.dirHandle) return false;
  const current = await queryDiskPermission(runtime.dirHandle, "readwrite");
  if (current === "granted") {
    await flushCachedEditsToDisk();
    return true;
  }
  try {
    const requested = await runtime.dirHandle.requestPermission?.({ mode: "readwrite" });
    if (requested === "granted") {
      await flushCachedEditsToDisk();
      return true;
    }
  } catch {
    // Expected when invoked without a user activation (e.g. debounced background auto-save)
  }
  return false;
}

export async function readManagedConfig(): Promise<ModusVaultConfig | null> {
  if (!runtime) return null;
  if (runtime.cachedConfig) {
    return runtime.cachedConfig;
  }

  const fallback = createInitialConfig(
    runtime.vaultName,
    runtime.vaultPath,
    "filesystem",
    runtime.vaultId,
  );

  if (runtime.dirHandle) {
    const readPerm = await queryDiskPermission(runtime.dirHandle, "read");
    if (readPerm === "granted") {
      const parsedExisting = await tryReadConfigFromHandle(
        runtime.dirHandle,
        runtime.vaultName,
        runtime.vaultPath,
      );
      if (parsedExisting) {
        runtime.cachedConfig = parsedExisting;
        return parsedExisting;
      }

      const writePerm = await queryDiskPermission(runtime.dirHandle, "readwrite");
      if (writePerm === "granted") {
        await writeManagedInternalFile(
          runtime.dirHandle,
          CONFIG_FILE_NAME,
          JSON.stringify(fallback, null, 2),
        );
      }
      runtime.cachedConfig = fallback;
      return fallback;
    }
  }

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached?.config) {
    runtime.cachedConfig = cached.config;
    return cached.config;
  }
  return null;
}

async function writeManagedConfig(
  next: ModusVaultConfig,
  options?: { skipCacheUpdate?: boolean },
): Promise<ModusVaultConfig> {
  if (!runtime) throw new Error("No active local disk vault connected.");
  const stamped: ModusVaultConfig = {
    ...next,
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultId: next.vaultId || runtime.vaultId || generateVaultId(),
    storageMode: "filesystem",
    seededDefaults: next.seededDefaults ?? true,
    deletedDefaultPaths: Array.from(new Set(next.deletedDefaultPaths ?? [])),
    updatedAt: new Date().toISOString(),
  };

  runtime.cachedConfig = stamped;

  const canWriteDisk = await ensureDiskWritePermission();
  if (canWriteDisk && runtime.dirHandle) {
    const json = JSON.stringify(stamped, null, 2);
    await writeManagedInternalFile(runtime.dirHandle, CONFIG_FILE_NAME, json);
    if (!options?.skipCacheUpdate) {
      const cached = await readBrowserCacheSnapshot(stamped.vaultId ?? runtime.vaultId);
      if (cached) {
        await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
          ...cached,
          vaultName: stamped.vaultName,
          vaultPath: stamped.vaultPath,
          config: stamped,
          cachedAt: new Date().toISOString(),
        });
      }
    }
    return stamped;
  }

  if (!options?.skipCacheUpdate) {
    const cached = await readBrowserCacheSnapshot(stamped.vaultId ?? runtime.vaultId);
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      vaultId: stamped.vaultId ?? runtime.vaultId,
      vaultName: stamped.vaultName,
      vaultPath: stamped.vaultPath,
      config: stamped,
      files: cached?.files ?? [],
      folders: cached?.folders ?? [],
      pendingSync: true,
      configDirty: true,
      dirtyPaths: cached?.dirtyPaths ?? [],
      deletedPaths: cached?.deletedPaths ?? [],
      deletedFolders: cached?.deletedFolders ?? [],
      cachedAt: new Date().toISOString(),
    });
    runtime.hasPendingCacheSync = true;
  }
  return stamped;
}

function computeGraphSignature(graph: VaultGraphData): string {
  const nodes = graph.nodes
    .map((n) => `${n.id}\0${n.label}\0${n.kind}\0${n.folder}\0${n.pinned ? 1 : 0}\0${n.degree}`)
    .toSorted();
  const links = graph.links.map((l) => `${l.source}\0${l.target}\0${l.kind}`).toSorted();
  return `${nodes.join("|")}::${links.join("|")}`;
}

async function persistManagedMapFile(
  files: VaultFileRecord[],
  targetVaultId = runtime?.vaultId,
  targetDirHandle = runtime?.dirHandle,
): Promise<void> {
  if (!targetDirHandle || !targetVaultId) return;
  const writePerm = await queryDiskPermission(targetDirHandle, "readwrite");
  if (writePerm !== "granted") return;

  const graph = buildVaultGraph(files);
  const signature = computeGraphSignature(graph);
  if (lastMapSignatureByVault.get(targetVaultId) === signature) {
    return;
  }

  const payload = {
    schemaVersion: 1,
    managedBy: "modus-web" as const,
    vaultId: targetVaultId,
    updatedAt: new Date().toISOString(),
    nodes: graph.nodes,
    links: graph.links,
  };
  await writeManagedInternalFile(targetDirHandle, MAP_FILE_NAME, JSON.stringify(payload, null, 2));
  lastMapSignatureByVault.set(targetVaultId, signature);
}

function enqueueMapWrite(
  vaultId: string,
  dirHandle: DirHandleWithPermissions,
  files: VaultFileRecord[],
): Promise<void> {
  const next = mapWriteQueue.then(
    () => persistManagedMapFile(files, vaultId, dirHandle),
    () => persistManagedMapFile(files, vaultId, dirHandle),
  );
  mapWriteQueue = next.catch(() => undefined);
  return mapWriteQueue;
}

function scheduleManagedMapPersist(files: VaultFileRecord[]): void {
  if (!runtime?.dirHandle) return;
  pendingMapTask = {
    vaultId: runtime.vaultId,
    dirHandle: runtime.dirHandle,
    files,
  };
  if (mapPersistTimer !== null) {
    clearTimeout(mapPersistTimer);
  }
  mapPersistTimer = setTimeout(() => {
    mapPersistTimer = null;
    const task = pendingMapTask;
    pendingMapTask = null;
    if (!task || runtime?.vaultId !== task.vaultId) return;
    void enqueueMapWrite(task.vaultId, task.dirHandle, task.files);
  }, MAP_PERSIST_DEBOUNCE_MS);
}

export interface ModusManagedMapFile {
  schemaVersion: 1;
  managedBy: "modus-web";
  vaultId: string;
  updatedAt: string;
  nodes: VaultGraphData["nodes"];
  links: VaultGraphData["links"];
}

export async function readManagedMapFile(): Promise<ModusManagedMapFile | null> {
  if (!runtime?.dirHandle) return null;
  const readPerm = await queryDiskPermission(runtime.dirHandle, "read");
  if (readPerm !== "granted") return null;

  const existing = await readManagedInternalFile(runtime.dirHandle, MAP_FILE_NAME);
  if (!existing) return null;

  const parsed = safeJsonParseObject(existing.content);
  if (!parsed || parsed.schemaVersion !== 1 || parsed.managedBy !== "modus-web") {
    return null;
  }

  const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
  const rawLinks = Array.isArray(parsed.links) ? parsed.links : [];

  const nodes: VaultGraphData["nodes"] = [];
  for (const item of rawNodes) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const node = item as Record<string, unknown>;
    if (typeof node.id !== "string" || !isSafeVaultPath(node.id)) continue;
    const cleanId = normalizeVaultPath(node.id);
    if (!cleanId) continue;
    nodes.push({
      id: cleanId,
      label: typeof node.label === "string" ? node.label : getDisplayTitle(cleanId),
      kind: node.kind === "canvas" ? "canvas" : "note",
      folder:
        typeof node.folder === "string" && isSafeVaultPath(node.folder)
          ? normalizeVaultPath(node.folder)
          : getParentFolder(cleanId),
      pinned: Boolean(node.pinned),
      degree:
        typeof node.degree === "number" && Number.isFinite(node.degree)
          ? Math.max(0, node.degree)
          : 0,
      val: typeof node.val === "number" && Number.isFinite(node.val) ? Math.max(1, node.val) : 1.5,
    });
  }

  const links: VaultGraphData["links"] = [];
  for (const item of rawLinks) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const link = item as Record<string, unknown>;
    if (
      typeof link.source !== "string" ||
      typeof link.target !== "string" ||
      !isSafeVaultPath(link.source) ||
      !isSafeVaultPath(link.target)
    ) {
      continue;
    }
    links.push({
      source: normalizeVaultPath(link.source),
      target: normalizeVaultPath(link.target),
      kind: link.kind === "canvas" ? "canvas" : "wiki",
    });
  }

  return {
    schemaVersion: 1,
    managedBy: "modus-web",
    vaultId: typeof parsed.vaultId === "string" ? parsed.vaultId : runtime.vaultId,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    nodes,
    links,
  };
}

export async function flushManagedMapPersist(): Promise<void> {
  if (mapPersistTimer !== null) {
    clearTimeout(mapPersistTimer);
    mapPersistTimer = null;
  }
  const task = pendingMapTask;
  pendingMapTask = null;
  if (task) {
    await enqueueMapWrite(task.vaultId, task.dirHandle, task.files);
  } else {
    await mapWriteQueue;
  }
}

export async function updateConfigOverrides(
  patch: Partial<VaultEditorSettings>,
): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    return writeManagedConfig({
      ...current,
      overrides: {
        ...current.overrides,
        ...sanitizeEditorSettingsPatch(patch),
      },
    });
  });
}

export async function updateConfigDefaults(
  patch: Partial<VaultEditorSettings>,
): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    return writeManagedConfig({
      ...current,
      defaults: {
        ...current.defaults,
        ...sanitizeEditorSettingsPatch(patch),
      },
    });
  });
}

export async function saveCurrentAsVaultDefaults(): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    const nextDefaults = resolveEffectiveSettings(current);
    return writeManagedConfig({
      ...current,
      defaults: nextDefaults,
      overrides: {},
    });
  });
}

export async function resetConfigOverrides(): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    return writeManagedConfig({
      ...current,
      overrides: {},
    });
  });
}

export async function restoreFactoryDefaults(): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    return writeManagedConfig({
      ...current,
      defaults: { ...DEFAULT_VAULT_SETTINGS },
      overrides: {},
    });
  });
}

export async function updateVaultPathLabel(
  newPath: string,
  newName?: string,
): Promise<ModusVaultConfig> {
  return runSerializedConfigTask(async () => {
    const current = await readManagedConfig();
    if (!current) throw new Error("No active vault config available.");
    const nextName = newName?.trim() || current.vaultName;
    const nextPath = newPath.trim() || current.vaultPath;
    if (runtime?.dirHandle) {
      runtime.vaultName = nextName;
      runtime.vaultPath = nextPath;
      await registerSavedVault(
        current.vaultId || runtime.vaultId,
        nextName,
        nextPath,
        runtime.dirHandle,
      );
    }
    return writeManagedConfig({
      ...current,
      vaultName: nextName,
      vaultPath: nextPath,
    });
  });
}

export async function loadVaultSnapshot(): Promise<VaultConnectionState> {
  if (!runtime) {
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

  const writePerm = await queryDiskPermission(runtime.dirHandle, "readwrite");
  const readPerm =
    writePerm === "granted" ? "granted" : await queryDiskPermission(runtime.dirHandle, "read");

  if (runtime.dirHandle && readPerm === "granted") {
    if (writePerm === "granted") {
      await flushCachedEditsToDisk();
    }

    const config = await readManagedConfig();
    if (config) {
      runtime.vaultId = config.vaultId || runtime.vaultId;
      runtime.vaultName = config.vaultName || runtime.vaultName;
      runtime.vaultPath = config.vaultPath || runtime.vaultPath;
    }

    const pinnedSet = new Set(config?.pinnedPaths ?? []);
    const nextDiskCache = new Map<string, DiskFileCacheEntry>();
    const scanned = await scanDiskVault(
      runtime.dirHandle,
      "",
      pinnedSet,
      runtime.diskFileCache,
      nextDiskCache,
    );
    runtime.diskFileCache = nextDiskCache;

    const files = scanned.files.toSorted(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const folders = scanned.folders.toSorted((a, b) => a.localeCompare(b));

    const cached = await readBrowserCacheSnapshot(runtime.vaultId);
    const snapshot: VaultConnectionState = {
      status: "ready",
      storageMode: "filesystem",
      vaultName: config?.vaultName || runtime.vaultName,
      vaultPath: config?.vaultPath || runtime.vaultPath,
      config,
      files,
      folders,
      permissionState: writePerm,
      syncSource: "disk",
      pendingDiskSync: Boolean(writePerm !== "granted" && cached?.pendingSync),
    };

    if (writePerm === "granted") {
      await persistBrowserCacheSnapshot(snapshot, {
        pendingSync: false,
        configDirty: false,
        dirtyPaths: [],
        deletedPaths: [],
        deletedFolders: [],
      });
      scheduleManagedMapPersist(files);
    } else if (!cached) {
      await persistBrowserCacheSnapshot(snapshot);
    }

    return snapshot;
  }

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached && readGlobalConfig().rememberVaultCacheInBrowser) {
    return {
      status: "ready",
      storageMode: "filesystem",
      vaultName: cached.vaultName || runtime.vaultName,
      vaultPath: cached.vaultPath || runtime.vaultPath,
      config: cached.config,
      files: cached.files,
      folders: cached.folders,
      permissionState: writePerm,
      syncSource: "browser-cache",
      pendingDiskSync: Boolean(cached.pendingSync),
    };
  }

  return {
    status: runtime.dirHandle ? "needs-permission" : "uninitialized",
    storageMode: runtime.dirHandle ? "filesystem" : null,
    vaultName: runtime.vaultName,
    vaultPath: runtime.vaultPath,
    config: null,
    files: [],
    folders: [],
    permissionState: writePerm,
  };
}

export async function restoreSavedVault(): Promise<VaultConnectionState> {
  try {
    // Reuse active in-tab directory handle immediately across route/Back navigations
    if (runtime?.dirHandle) {
      const snapshot = await loadVaultSnapshot();
      if (snapshot.status === "ready") {
        markOnboardingCompleted(snapshot.config?.vaultId || runtime.vaultId);
        return snapshot;
      }
    }

    let saved = await idbGet<PersistedSessionRecord>(STORE_SESSION, ACTIVE_VAULT_KEY);
    if (!saved || saved.storageMode !== "filesystem" || !saved.dirHandle) {
      const lastVaultId = readGlobalConfig().lastActiveVaultId;
      if (lastVaultId) {
        const lastRecord = await idbGet<PersistedVaultRecord>(STORE_VAULTS, lastVaultId);
        if (lastRecord?.dirHandle) {
          saved = {
            key: ACTIVE_VAULT_KEY,
            vaultId: lastRecord.id,
            storageMode: "filesystem",
            vaultName: lastRecord.vaultName,
            vaultPath: lastRecord.vaultPath,
            dirHandle: lastRecord.dirHandle,
          };
        }
      }
    }

    if (!saved || saved.storageMode !== "filesystem" || !saved.dirHandle) {
      if (saved) {
        await idbDelete(STORE_SESSION, ACTIVE_VAULT_KEY);
      }
      clearPendingMapPersist();
      runtime = null;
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

    const vaultId = saved.vaultId || generateVaultId();
    clearPendingMapPersist();
    runtime = {
      vaultId,
      storageMode: "filesystem",
      vaultName: saved.vaultName,
      vaultPath: saved.vaultPath,
      dirHandle: saved.dirHandle,
      cachedConfig: null,
      diskFileCache: new Map(),
    };

    const snapshot = await loadVaultSnapshot();
    if (snapshot.status === "ready") {
      markOnboardingCompleted(snapshot.config?.vaultId || vaultId);
      if (snapshot.syncSource === "disk" && snapshot.config) {
        await registerSavedVault(
          snapshot.config.vaultId || vaultId,
          snapshot.vaultName,
          snapshot.vaultPath,
          saved.dirHandle,
        );
      }
    }
    return snapshot;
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
  void requestOriginStoragePersistence();
  await flushCachedEditsToDisk();
  runtime.cachedConfig = null;
  const snapshot = await loadVaultSnapshot();
  if (snapshot.config && runtime.dirHandle) {
    await registerSavedVault(
      snapshot.config.vaultId || runtime.vaultId,
      snapshot.vaultName,
      snapshot.vaultPath,
      runtime.dirHandle,
    );
  }
  return snapshot;
}

export async function listSavedVaults(): Promise<SavedVaultSummary[]> {
  try {
    const records = await idbGetAll<PersistedVaultRecord>(STORE_VAULTS);
    const items = await Promise.all(
      records.map(async (entry): Promise<SavedVaultSummary> => {
        const perm: PermissionState =
          (await entry.dirHandle
            ?.queryPermission?.({ mode: "readwrite" })
            .catch((): PermissionState => "prompt")) ?? "prompt";
        return {
          id: entry.id,
          vaultName: entry.vaultName,
          vaultPath: entry.vaultPath,
          lastOpenedAt: entry.lastOpenedAt,
          permission: perm,
        };
      }),
    );
    return items.toSorted(
      (a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime(),
    );
  } catch {
    return [];
  }
}

export async function switchSavedVault(vaultId: string): Promise<VaultConnectionState> {
  const entry = await idbGet<PersistedVaultRecord>(STORE_VAULTS, vaultId);
  if (!entry?.dirHandle) {
    throw new Error("Saved vault handle was not found. Connect the folder again.");
  }

  clearPendingMapPersist();

  let perm = await queryDiskPermission(entry.dirHandle, "readwrite");
  if (perm !== "granted") {
    perm = (await entry.dirHandle.requestPermission?.({ mode: "readwrite" })) ?? "denied";
  }
  if (perm !== "granted") {
    const cached = await readBrowserCacheSnapshot(entry.id);
    if (cached && readGlobalConfig().rememberVaultCacheInBrowser) {
      runtime = {
        vaultId: entry.id,
        storageMode: "filesystem",
        vaultName: entry.vaultName,
        vaultPath: entry.vaultPath,
        dirHandle: entry.dirHandle,
        cachedConfig: cached.config,
        hasPendingCacheSync: Boolean(cached.pendingSync),
        diskFileCache: new Map(),
      };
      await idbPut<PersistedSessionRecord>(STORE_SESSION, {
        key: ACTIVE_VAULT_KEY,
        vaultId: entry.id,
        storageMode: "filesystem",
        vaultName: entry.vaultName,
        vaultPath: entry.vaultPath,
        dirHandle: entry.dirHandle,
      });
      markOnboardingCompleted(entry.id);
      return loadVaultSnapshot();
    }
    throw new Error("Folder access permission was not granted.");
  }

  void requestOriginStoragePersistence();

  // Read existing .modus/config.json FIRST so existing vault settings & deleted defaults sync cleanly
  const existingConfig = await tryReadConfigFromHandle(
    entry.dirHandle,
    entry.vaultName,
    entry.vaultPath,
  );
  const resolvedId = existingConfig?.vaultId || entry.id;
  const resolvedName = existingConfig?.vaultName || entry.vaultName;
  const resolvedPath = existingConfig?.vaultPath || entry.vaultPath;

  runtime = {
    vaultId: resolvedId,
    storageMode: "filesystem",
    vaultName: resolvedName,
    vaultPath: resolvedPath,
    dirHandle: entry.dirHandle,
    cachedConfig: existingConfig,
    diskFileCache: new Map(),
  };

  await registerSavedVault(resolvedId, resolvedName, resolvedPath, entry.dirHandle);
  return loadVaultSnapshot();
}

export async function removeSavedVault(vaultId: string): Promise<void> {
  await idbDelete(STORE_VAULTS, vaultId);
  await idbDelete(STORE_VAULT_CACHE, vaultId).catch(() => undefined);
  lastMapSignatureByVault.delete(vaultId);
  if (runtime?.vaultId === vaultId) {
    await disconnectVault();
  }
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

  clearPendingMapPersist();
  void requestOriginStoragePersistence();

  const folderName = dirHandle.name || "Threadboard Vault";
  const fallbackLabel = customPathLabel?.trim() || `local://${folderName}`;

  // Always try reading existing .modus/config.json FIRST before seeding or creating defaults
  const existingConfig = await tryReadConfigFromHandle(dirHandle, folderName, fallbackLabel);

  if (existingConfig) {
    const resolvedId = existingConfig.vaultId || generateVaultId();
    const resolvedName = existingConfig.vaultName || folderName;
    const resolvedPath = existingConfig.vaultPath || fallbackLabel;

    runtime = {
      vaultId: resolvedId,
      storageMode: "filesystem",
      vaultName: resolvedName,
      vaultPath: resolvedPath,
      dirHandle,
      cachedConfig: existingConfig,
      diskFileCache: new Map(),
    };

    const syncedId = await registerSavedVault(resolvedId, resolvedName, resolvedPath, dirHandle);
    if (!existingConfig.vaultId || existingConfig.seededDefaults === undefined) {
      await writeManagedConfig({
        ...existingConfig,
        vaultId: syncedId,
        seededDefaults: true,
        deletedDefaultPaths: existingConfig.deletedDefaultPaths ?? [],
      });
    }
    return loadVaultSnapshot();
  }

  // Brand-new or unconfigured folder: scan disk first, seed starter notes ONLY if genuinely empty
  const newVaultId = generateVaultId();
  runtime = {
    vaultId: newVaultId,
    storageMode: "filesystem",
    vaultName: folderName,
    vaultPath: fallbackLabel,
    dirHandle,
    cachedConfig: null,
    diskFileCache: new Map(),
  };

  const registeredId = await registerSavedVault(newVaultId, folderName, fallbackLabel, dirHandle);
  runtime.vaultId = registeredId;

  const initialScan = await scanDiskVault(dirHandle, "", new Set());
  const isEmptyFolder = initialScan.files.length === 0 && initialScan.folders.length === 0;

  if (isEmptyFolder) {
    for (const [relPath, content] of Object.entries(STARTER_NOTES)) {
      await writeTextFileToDisk(dirHandle, relPath, content);
    }
  }

  const initialConfig = createInitialConfig(folderName, fallbackLabel, "filesystem", registeredId);
  if (!isEmptyFolder) {
    initialConfig.pinnedPaths = [];
  }
  await writeManagedConfig(initialConfig);

  return loadVaultSnapshot();
}

export async function disconnectVault(): Promise<void> {
  await flushManagedMapPersist().catch(() => undefined);
  clearPendingMapPersist();
  mediaObjectUrlCache.clear();
  runtime = null;
  await idbDelete(STORE_SESSION, ACTIVE_VAULT_KEY);
}

export async function saveVaultFile(
  relPath: string,
  content: string,
): Promise<ModusVaultConfig | null> {
  if (!runtime) throw new Error("No active local disk vault connected.");

  const validated = validateImportedMarkdownFile(relPath, content);
  if (!validated.valid) {
    throw new Error(validated.reason ?? "Invalid Markdown file path or content.");
  }
  const clean = validated.cleanPath;
  const safeContent = validated.content;

  const stats = computeVaultFileStats(clean, safeContent);
  const name = clean.split("/").pop() ?? clean;
  const title = getDisplayTitle(name, safeContent);
  const folder = getParentFolder(clean);

  const canWriteDisk = await ensureDiskWritePermission();
  if (canWriteDisk && runtime.dirHandle) {
    const savedMeta = await writeTextFileToDisk(runtime.dirHandle, clean, safeContent);
    const updatedAt = savedMeta.updatedAt;

    const updatedConfig = await runSerializedConfigTask(async () => {
      const config = await readManagedConfig();
      if (!config) return null;
      const entry: VaultRecentEntry = {
        path: clean,
        title,
        updatedAt,
        blockCount: stats.blockCount,
        wordCount: stats.wordCount,
      };
      const nextRecent = [entry, ...config.recentFiles.filter((item) => item.path !== clean)].slice(
        0,
        25,
      );
      return writeManagedConfig(
        {
          ...config,
          recentFiles: nextRecent,
        },
        { skipCacheUpdate: true },
      );
    });

    const nextRecord: VaultFileRecord = {
      path: clean,
      name,
      title,
      icon: getPageIcon(safeContent),
      folder,
      content: safeContent,
      updatedAt,
      size: savedMeta.size,
      wordCount: stats.wordCount,
      blockCount: stats.blockCount,
      pinned: Boolean(updatedConfig?.pinnedPaths.includes(clean)),
    };
    runtime.diskFileCache.set(clean, {
      lastModified: savedMeta.lastModified,
      size: savedMeta.size,
      record: nextRecord,
    });

    const cached = await readBrowserCacheSnapshot(runtime.vaultId);
    if (cached && updatedConfig) {
      const nextFiles = [nextRecord, ...cached.files.filter((item) => item.path !== clean)];
      const nextFolders = folder
        ? Array.from(new Set([...cached.folders, folder]))
        : cached.folders;
      await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
        ...cached,
        vaultName: updatedConfig.vaultName,
        vaultPath: updatedConfig.vaultPath,
        config: updatedConfig,
        files: nextFiles,
        folders: nextFolders,
        cachedAt: updatedAt,
      });
      scheduleManagedMapPersist(nextFiles);
    }
    return updatedConfig;
  }

  const now = new Date().toISOString();
  return runSerializedConfigTask(async () => {
    const cached = await readBrowserCacheSnapshot(runtime?.vaultId ?? "");
    if (!cached) {
      throw new Error("Disk write permission is pending and browser cache is unavailable.");
    }
    const entry: VaultRecentEntry = {
      path: clean,
      title,
      updatedAt: now,
      blockCount: stats.blockCount,
      wordCount: stats.wordCount,
    };
    const nextRecent = [
      entry,
      ...cached.config.recentFiles.filter((item) => item.path !== clean),
    ].slice(0, 25);
    const nextConfig: ModusVaultConfig = {
      ...cached.config,
      recentFiles: nextRecent,
      updatedAt: now,
    };
    if (runtime) {
      runtime.cachedConfig = nextConfig;
      runtime.hasPendingCacheSync = true;
    }
    const nextRecord: VaultFileRecord = {
      path: clean,
      name,
      title,
      icon: getPageIcon(safeContent),
      folder,
      content: safeContent,
      updatedAt: now,
      size: safeContent.length,
      wordCount: stats.wordCount,
      blockCount: stats.blockCount,
      pinned: nextConfig.pinnedPaths.includes(clean),
    };
    const nextFiles = [nextRecord, ...cached.files.filter((item) => item.path !== clean)];
    const nextFolders = folder ? Array.from(new Set([...cached.folders, folder])) : cached.folders;
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      ...cached,
      config: nextConfig,
      files: nextFiles,
      folders: nextFolders,
      pendingSync: true,
      configDirty: true,
      dirtyPaths: Array.from(new Set([...(cached.dirtyPaths ?? []), clean])),
      deletedPaths: (cached.deletedPaths ?? []).filter((p) => p !== clean),
      cachedAt: now,
    });
    return nextConfig;
  });
}

export async function recordRecentNoteOpen(
  file: VaultFileRecord,
): Promise<ModusVaultConfig | null> {
  if (!isSafeVaultPath(file.path)) return null;
  return runSerializedConfigTask(async () => {
    const config = await readManagedConfig();
    if (!config) return null;
    const entry: VaultRecentEntry = {
      path: file.path,
      title: file.title,
      updatedAt: new Date().toISOString(),
      blockCount: file.blockCount,
      wordCount: file.wordCount,
    };
    const nextRecent = [
      entry,
      ...config.recentFiles.filter((item) => item.path !== file.path),
    ].slice(0, 25);
    return writeManagedConfig({
      ...config,
      recentFiles: nextRecent,
    });
  });
}

export async function doesVaultNoteExist(relPath: string): Promise<boolean> {
  if (!runtime || !isSafeVaultPath(relPath)) return false;
  const clean = normalizeVaultPath(relPath);
  if (!clean) return false;

  if (runtime.dirHandle && (await queryDiskPermission(runtime.dirHandle, "read")) === "granted") {
    try {
      const parent = getParentFolder(clean);
      const fileName = clean.split("/").pop() ?? clean;
      const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
      await dir.getFileHandle(fileName, { create: false });
      return true;
    } catch {
      return false;
    }
  }

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  return Boolean(cached?.files.some((f) => f.path === clean));
}

export async function findAvailableNotePath(
  relPath: string,
  options?: { isCanvas?: boolean; isDatabase?: boolean },
): Promise<string> {
  const isCanvas = options?.isCanvas ?? isCanvasFilePath(relPath);
  const isDb = !isCanvas && (options?.isDatabase ?? isDatabaseFilePath(relPath));
  const ext = isCanvas ? CANVAS_FILE_EXTENSION : isDb ? DB_FILE_EXTENSION : ".md";
  let clean = assertSafeVaultPath(relPath);
  if (isCanvas) {
    clean = `${stripVaultExtension(clean)}${CANVAS_FILE_EXTENSION}`;
  } else if (isDb) {
    clean = `${stripVaultExtension(clean)}${DB_FILE_EXTENSION}`;
  } else if (!clean.toLowerCase().endsWith(".md")) {
    clean = `${clean}.md`;
  }
  assertSafeVaultPath(clean, { requireMarkdown: true });

  if (!(await doesVaultNoteExist(clean))) return clean;

  const parent = getParentFolder(clean);
  const fileName = clean.split("/").pop() ?? clean;
  const stem = stripVaultExtension(fileName);
  for (let i = 2; i <= 100; i++) {
    const candidate = parent ? `${parent}/${stem} (${i})${ext}` : `${stem} (${i})${ext}`;
    if (!(await doesVaultNoteExist(candidate))) {
      return candidate;
    }
  }
  return parent ? `${parent}/${stem}-${Date.now()}${ext}` : `${stem}-${Date.now()}${ext}`;
}

export async function createVaultNote(
  folderPath: string,
  title: string,
  initialBody?: string,
  options?: {
    allowOverwrite?: boolean;
    kind?: "note" | "canvas" | "database";
    linkedTargets?: string[];
  },
): Promise<string> {
  const isCanvas = options?.kind === "canvas";
  const isDb = options?.kind === "database";
  const ext = isCanvas ? CANVAS_FILE_EXTENSION : isDb ? DB_FILE_EXTENSION : ".md";
  const sanitizedTitle = stripVaultExtension(
    title
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]+/g, "-")
      .replace(/^\.+|\.+$/g, ""),
  );
  const safeBase =
    sanitizedTitle || (isCanvas ? "Untitled Canvas" : isDb ? "Untitled Database" : "Untitled Note");
  const folderClean = folderPath.trim() ? assertSafeVaultPath(folderPath) : "";
  const initialTarget = folderClean ? `${folderClean}/${safeBase}${ext}` : `${safeBase}${ext}`;
  const targetPath = options?.allowOverwrite
    ? assertSafeVaultPath(initialTarget, { requireMarkdown: true })
    : await findAvailableNotePath(initialTarget, { isCanvas, isDatabase: isDb });
  const resolvedTitle = stripVaultExtension(targetPath.split("/").pop() ?? safeBase);

  const content =
    initialBody ??
    (isCanvas
      ? createStarterCanvasMarkdown(resolvedTitle, options?.linkedTargets)
      : isDb
        ? createBlankDatabaseMarkdown(resolvedTitle)
        : `# ${resolvedTitle}\n\nStart writing in Markdown or type \`/\` for blocks.\n`);

  await saveVaultFile(targetPath, content);
  return targetPath;
}

export async function createVaultFolder(folderPath: string): Promise<string> {
  if (!runtime) throw new Error("No active local disk vault connected.");
  const clean = assertSafeVaultPath(folderPath);

  const canWrite = await ensureDiskWritePermission();
  if (canWrite && runtime.dirHandle) {
    await ensureDirectoryPath(runtime.dirHandle, clean, true);
  }
  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached) {
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      ...cached,
      folders: Array.from(new Set([...cached.folders, clean])).toSorted((a, b) =>
        a.localeCompare(b),
      ),
      pendingSync: !canWrite || Boolean(cached.pendingSync),
      deletedFolders: (cached.deletedFolders ?? []).filter((f) => f !== clean),
      cachedAt: new Date().toISOString(),
    });
  }
  return clean;
}

export async function deleteVaultNote(relPath: string): Promise<void> {
  if (!runtime) throw new Error("No active local disk vault connected.");
  const clean = assertSafeVaultPath(relPath);
  const canWrite = await ensureDiskWritePermission();

  if (canWrite && runtime.dirHandle) {
    const parent = getParentFolder(clean);
    const fileName = clean.split("/").pop() ?? clean;
    const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
    await dir.removeEntry(fileName);
  }
  runtime.diskFileCache.delete(clean);

  const starterDeleted = collectStarterPathsUnder(clean, false);
  await runSerializedConfigTask(async () => {
    const config = await readManagedConfig();
    if (!config) return;
    await writeManagedConfig({
      ...config,
      seededDefaults: true,
      deletedDefaultPaths: Array.from(
        new Set([...(config.deletedDefaultPaths ?? []), ...starterDeleted]),
      ),
      pinnedPaths: config.pinnedPaths.filter((p) => p !== clean),
      recentFiles: config.recentFiles.filter((r) => r.path !== clean),
    });
  });

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached) {
    const nextFiles = cached.files.filter((f) => f.path !== clean);
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      ...cached,
      files: nextFiles,
      pendingSync: !canWrite || Boolean(cached.pendingSync),
      dirtyPaths: (cached.dirtyPaths ?? []).filter((p) => p !== clean),
      deletedPaths: !canWrite
        ? Array.from(new Set([...(cached.deletedPaths ?? []), clean]))
        : (cached.deletedPaths ?? []),
      cachedAt: new Date().toISOString(),
    });
    if (canWrite) {
      scheduleManagedMapPersist(nextFiles);
    }
  }
}

export async function deleteVaultFolder(folderPath: string): Promise<void> {
  if (!runtime) throw new Error("No active local disk vault connected.");
  const clean = assertSafeVaultPath(folderPath);

  const canWrite = await ensureDiskWritePermission();
  if (canWrite && runtime.dirHandle) {
    const parent = getParentFolder(clean);
    const folderName = clean.split("/").pop() ?? clean;
    const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
    await dir.removeEntry(folderName, { recursive: true });
  }

  const prefix = `${clean}/`;
  for (const cachedPath of runtime.diskFileCache.keys()) {
    if (cachedPath === clean || cachedPath.startsWith(prefix)) {
      runtime.diskFileCache.delete(cachedPath);
    }
  }

  const starterDeleted = collectStarterPathsUnder(clean, true);
  await runSerializedConfigTask(async () => {
    const config = await readManagedConfig();
    if (!config) return;
    await writeManagedConfig({
      ...config,
      seededDefaults: true,
      deletedDefaultPaths: Array.from(
        new Set([...(config.deletedDefaultPaths ?? []), ...starterDeleted]),
      ),
      pinnedPaths: config.pinnedPaths.filter((p) => p !== clean && !p.startsWith(prefix)),
      recentFiles: config.recentFiles.filter((r) => r.path !== clean && !r.path.startsWith(prefix)),
    });
  });

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached) {
    const nextFiles = cached.files.filter((f) => f.path !== clean && !f.path.startsWith(prefix));
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      ...cached,
      files: nextFiles,
      folders: cached.folders.filter((f) => f !== clean && !f.startsWith(prefix)),
      pendingSync: !canWrite || Boolean(cached.pendingSync),
      deletedFolders: !canWrite
        ? Array.from(new Set([...(cached.deletedFolders ?? []), clean]))
        : (cached.deletedFolders ?? []),
      cachedAt: new Date().toISOString(),
    });
    if (canWrite) {
      scheduleManagedMapPersist(nextFiles);
    }
  }
}

export async function renameOrMoveVaultNote(
  oldPath: string,
  nextPath: string,
  options?: { allowOverwrite?: boolean },
): Promise<string> {
  if (!runtime) throw new Error("No active local disk vault connected.");
  const cleanOld = assertSafeVaultPath(oldPath);
  const wasCanvas = isCanvasFilePath(cleanOld);
  let cleanNext = assertSafeVaultPath(nextPath);
  if (wasCanvas) {
    cleanNext = `${stripVaultExtension(cleanNext)}${CANVAS_FILE_EXTENSION}`;
  } else if (!cleanNext.toLowerCase().endsWith(".md")) {
    cleanNext = `${cleanNext}.md`;
  }
  cleanNext = assertSafeVaultPath(cleanNext, { requireMarkdown: true });
  if (cleanOld === cleanNext) return cleanNext;

  if (!options?.allowOverwrite && (await doesVaultNoteExist(cleanNext))) {
    throw new Error(
      `A page named "${cleanNext.split("/").pop() ?? cleanNext}" already exists there. Choose a different name.`,
    );
  }

  const canWrite = await ensureDiskWritePermission();
  let content: string | undefined;
  let savedMeta: { updatedAt: string; size: number; lastModified: number } | null = null;

  if (canWrite && runtime.dirHandle) {
    const fileData = await readTextFileFromDisk(runtime.dirHandle, cleanOld);
    if (!fileData) throw new Error("Source note not found.");
    content = fileData.content;
    savedMeta = await writeTextFileToDisk(runtime.dirHandle, cleanNext, content);
    const parent = getParentFolder(cleanOld);
    const oldName = cleanOld.split("/").pop() ?? cleanOld;
    const dir = await ensureDirectoryPath(runtime.dirHandle, parent, false);
    await dir.removeEntry(oldName);
  } else {
    const cached = await readBrowserCacheSnapshot(runtime.vaultId);
    const source = cached?.files.find((f) => f.path === cleanOld);
    if (!source) throw new Error("Source note not found.");
    content = source.content;
  }

  runtime.diskFileCache.delete(cleanOld);

  const resolvedContent = content;
  const starterMoved = collectStarterPathsUnder(cleanOld, false);
  await runSerializedConfigTask(async () => {
    const config = await readManagedConfig();
    if (!config) return;
    await writeManagedConfig({
      ...config,
      seededDefaults: true,
      deletedDefaultPaths: Array.from(
        new Set([...(config.deletedDefaultPaths ?? []), ...starterMoved]),
      ),
      pinnedPaths: config.pinnedPaths.map((p) => (p === cleanOld ? cleanNext : p)),
      recentFiles: config.recentFiles.map((r) =>
        r.path === cleanOld
          ? {
              ...r,
              path: cleanNext,
              title: getDisplayTitle(cleanNext.split("/").pop() ?? cleanNext, resolvedContent),
            }
          : r,
      ),
    });
  });

  const cached = await readBrowserCacheSnapshot(runtime.vaultId);
  if (cached) {
    const nextFolder = getParentFolder(cleanNext);
    const nextName = cleanNext.split("/").pop() ?? cleanNext;
    const updatedAt = savedMeta?.updatedAt ?? new Date().toISOString();
    const nextFiles = cached.files.map((f) => {
      if (f.path !== cleanOld) return f;
      const updatedRecord: VaultFileRecord = {
        ...f,
        path: cleanNext,
        name: nextName,
        folder: nextFolder,
        title: getDisplayTitle(nextName, resolvedContent),
        icon: getPageIcon(resolvedContent),
        updatedAt,
      };
      if (savedMeta && runtime) {
        runtime.diskFileCache.set(cleanNext, {
          lastModified: savedMeta.lastModified,
          size: savedMeta.size,
          record: updatedRecord,
        });
      }
      return updatedRecord;
    });
    await idbPut<CachedVaultSnapshot>(STORE_VAULT_CACHE, {
      ...cached,
      files: nextFiles,
      folders: nextFolder ? Array.from(new Set([...cached.folders, nextFolder])) : cached.folders,
      pendingSync: !canWrite || Boolean(cached.pendingSync),
      dirtyPaths: !canWrite
        ? Array.from(
            new Set([...(cached.dirtyPaths ?? []).filter((p) => p !== cleanOld), cleanNext]),
          )
        : (cached.dirtyPaths ?? []),
      deletedPaths: !canWrite
        ? Array.from(new Set([...(cached.deletedPaths ?? []), cleanOld]))
        : (cached.deletedPaths ?? []),
      cachedAt: updatedAt,
    });
    if (canWrite) {
      scheduleManagedMapPersist(nextFiles);
    }
  }

  return cleanNext;
}

export async function saveVaultAsset(file: File | Blob): Promise<string> {
  if (!runtime) throw new Error("No active local vault connected.");
  if (file.size > MAX_ASSET_FILE_BYTES) {
    throw new Error("Asset exceeds maximum supported size (20 MB).");
  }

  const optimized = await optimizeMediaForVault(file);
  const hash = await computeAssetHash(optimized.blob);
  const assetName = `${hash}.${optimized.ext}`;
  const assetUrl = makeModusAssetUrl(assetName);
  const vaultId = runtime.vaultId;
  const cacheKey = `${vaultId}:${assetName}`;

  const canWriteDisk = await ensureDiskWritePermission();
  if (canWriteDisk && runtime.dirHandle) {
    try {
      const configDir = (await runtime.dirHandle.getDirectoryHandle(CONFIG_DIR_NAME, {
        create: true,
      })) as DirHandleWithPermissions;
      const assetsDir = (await configDir.getDirectoryHandle(ASSETS_SUBDIR_NAME, {
        create: true,
      })) as DirHandleWithPermissions;
      const fh = await assetsDir.getFileHandle(assetName, { create: true });
      const writable = await fh.createWritable();
      await writable.write(optimized.blob);
      await writable.close();
    } catch {
      // Fall back cleanly to IndexedDB binary store when disk asset write is unavailable
    }
  }

  await idbPut<PersistedAssetRecord>(STORE_ASSETS, {
    key: cacheKey,
    vaultId,
    assetName,
    mimeType: optimized.mimeType,
    size: optimized.blob.size,
    blob: optimized.blob,
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  mediaObjectUrlCache.set(cacheKey, optimized.blob);
  return assetUrl;
}

export async function resolveVaultAssetUrl(rawUrl: string): Promise<string> {
  if (!isModusAssetUrl(rawUrl)) return rawUrl;
  const assetName = extractModusAssetName(rawUrl);
  if (!assetName) return rawUrl;

  const vaultId = runtime?.vaultId ?? "default";
  const cacheKey = `${vaultId}:${assetName}`;
  const cachedUrl = mediaObjectUrlCache.get(cacheKey);
  if (cachedUrl) return cachedUrl;

  try {
    const idbHit = await idbGet<PersistedAssetRecord>(STORE_ASSETS, cacheKey);
    if (idbHit?.blob) {
      return mediaObjectUrlCache.set(cacheKey, idbHit.blob);
    }
  } catch {
    // Continue to disk lookup
  }

  if (runtime?.dirHandle && (await queryDiskPermission(runtime.dirHandle, "read")) === "granted") {
    try {
      const configDir = (await runtime.dirHandle.getDirectoryHandle(CONFIG_DIR_NAME, {
        create: false,
      })) as DirHandleWithPermissions;
      const assetsDir = (await configDir.getDirectoryHandle(ASSETS_SUBDIR_NAME, {
        create: false,
      })) as DirHandleWithPermissions;
      const fh = await assetsDir.getFileHandle(assetName, { create: false });
      const file = await fh.getFile();
      await idbPut<PersistedAssetRecord>(STORE_ASSETS, {
        key: cacheKey,
        vaultId,
        assetName,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        blob: file,
        createdAt: new Date(file.lastModified || Date.now()).toISOString(),
      }).catch(() => undefined);
      return mediaObjectUrlCache.set(cacheKey, file);
    } catch {
      return rawUrl;
    }
  }

  return rawUrl;
}

export async function togglePinnedNote(relPath: string): Promise<ModusVaultConfig | null> {
  const clean = assertSafeVaultPath(relPath);
  return runSerializedConfigTask(async () => {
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
