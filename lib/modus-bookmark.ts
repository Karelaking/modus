export interface ModusBookmarkDoc {
  url: string;
  title: string;
  description: string;
  siteName: string;
  image: string;
  favicon: string;
  fetchedAt?: string;
}

const MAX_URL_LEN = 2048;
const MAX_TEXT_LEN = 320;
const CACHE_STORAGE_KEY = "modus:link-preview-cache:v1";
const CACHE_MAX_ENTRIES = 80;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface CacheEntry {
  doc: ModusBookmarkDoc;
  storedAt: number;
}

const memoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<ModusBookmarkDoc>>();
let storageHydrated = false;

/**
 * Accepts only safe http/https URLs (rejects javascript:, data:, vbscript:, credentials, etc.).
 */
export function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, MAX_URL_LEN);
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    if (parsed.username || parsed.password) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, "");
  } catch {
    return rawUrl;
  }
}

function clampText(raw: unknown, max = MAX_TEXT_LEN): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, max);
}

export function createDefaultBookmarkDoc(rawUrl: string, fallbackLabel = ""): ModusBookmarkDoc {
  const url = sanitizeHttpUrl(rawUrl);
  const host = url ? getHostname(url) : "";
  return {
    url,
    title: clampText(fallbackLabel, 180) || host || "Bookmark",
    description: "",
    siteName: host,
    image: "",
    favicon: "",
  };
}

export function normalizeBookmarkDoc(raw: unknown, fallbackUrl = ""): ModusBookmarkDoc {
  if (!raw || typeof raw !== "object") {
    return createDefaultBookmarkDoc(fallbackUrl);
  }
  const rec = raw as Record<string, unknown>;
  const url = sanitizeHttpUrl(rec.url) || sanitizeHttpUrl(fallbackUrl);
  const host = url ? getHostname(url) : "";
  const image = sanitizeHttpUrl(rec.image);
  const favicon = sanitizeHttpUrl(rec.favicon);
  return {
    url,
    title: clampText(rec.title, 180) || host || "Bookmark",
    description: clampText(rec.description, MAX_TEXT_LEN),
    siteName: clampText(rec.siteName, 80) || host,
    image,
    favicon,
    fetchedAt: typeof rec.fetchedAt === "string" ? rec.fetchedAt : undefined,
  };
}

export function parseBookmarkJson(raw: string, fallbackUrl = ""): ModusBookmarkDoc {
  const trimmed = raw.trim();
  if (!trimmed) return createDefaultBookmarkDoc(fallbackUrl);
  try {
    return normalizeBookmarkDoc(JSON.parse(trimmed), fallbackUrl);
  } catch {
    // Allow plain URL fenced blocks gracefully
    return createDefaultBookmarkDoc(trimmed || fallbackUrl);
  }
}

export function serializeBookmarkJson(doc: ModusBookmarkDoc): string {
  return JSON.stringify(normalizeBookmarkDoc(doc), null, 2);
}

function hydrateStorageCache(): void {
  if (storageHydrated || typeof window === "undefined") return;
  storageHydrated = true;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry.storedAt !== "number") continue;
      if (now - entry.storedAt > CACHE_TTL_MS) continue;
      memoryCache.set(key, {
        doc: normalizeBookmarkDoc(entry.doc, key),
        storedAt: entry.storedAt,
      });
    }
  } catch {
    // Ignore storage read failures (private mode / quota)
  }
}

function persistStorageCache(): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Array.from(memoryCache.entries()).slice(-CACHE_MAX_ENTRIES);
    memoryCache.clear();
    const obj: Record<string, CacheEntry> = {};
    for (const [k, v] of entries) {
      memoryCache.set(k, v);
      obj[k] = v;
    }
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage write failures
  }
}

export function getCachedBookmarkPreview(url: string): ModusBookmarkDoc | null {
  hydrateStorageCache();
  const safeUrl = sanitizeHttpUrl(url);
  if (!safeUrl) return null;
  const hit = memoryCache.get(safeUrl);
  if (!hit) return null;
  if (Date.now() - hit.storedAt > CACHE_TTL_MS) {
    memoryCache.delete(safeUrl);
    return null;
  }
  return hit.doc;
}

/**
 * Fetches link preview metadata with in-flight deduplication and bounded client caching.
 */
export async function fetchBookmarkPreview(
  rawUrl: string,
  options?: { force?: boolean; signal?: AbortSignal },
): Promise<ModusBookmarkDoc> {
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) return createDefaultBookmarkDoc("");

  if (!options?.force) {
    const cached = getCachedBookmarkPreview(safeUrl);
    if (cached) return cached;
  }

  const existing = !options?.force ? inFlightRequests.get(safeUrl) : undefined;
  if (existing) return existing;

  const promise = (async (): Promise<ModusBookmarkDoc> => {
    try {
      const res = await fetch(`/api/link-preview?url=${encodeURIComponent(safeUrl)}`, {
        method: "GET",
        signal: options?.signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        return { ...createDefaultBookmarkDoc(safeUrl), fetchedAt: new Date().toISOString() };
      }
      const json = (await res.json()) as unknown;
      const doc = normalizeBookmarkDoc(
        {
          ...(json && typeof json === "object" ? json : {}),
          url: safeUrl,
          fetchedAt: new Date().toISOString(),
        },
        safeUrl,
      );
      hydrateStorageCache();
      memoryCache.set(safeUrl, { doc, storedAt: Date.now() });
      persistStorageCache();
      return doc;
    } catch {
      return { ...createDefaultBookmarkDoc(safeUrl), fetchedAt: new Date().toISOString() };
    } finally {
      inFlightRequests.delete(safeUrl);
    }
  })();

  if (!options?.force) {
    inFlightRequests.set(safeUrl, promise);
  }
  return promise;
}
