import { isStaticAppTarget } from "@/lib/platform";

export interface ModusBookmarkDoc {
  url: string;
  title: string;
  description: string;
  siteName: string;
  image: string;
  favicon: string;
  fetchedAt?: string;
  embedHeight?: number;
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

export interface YouTubeEmbedInfo {
  videoId: string;
  startSeconds: number;
  watchUrl: string;
  thumbnailUrl: string;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

function parseYouTubeStartSeconds(raw: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return 0;
  if (/^\d+$/.test(trimmed)) {
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 86400 * 7) : 0;
  }
  const hms = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!hms) return 0;
  const hours = hms[1] ? Number.parseInt(hms[1], 10) : 0;
  const minutes = hms[2] ? Number.parseInt(hms[2], 10) : 0;
  const seconds = hms[3] ? Number.parseInt(hms[3], 10) : 0;
  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total > 0 ? Math.min(total, 86400 * 7) : 0;
}

/**
 * Parses standard YouTube watch, short, embed, live, and Shorts URLs into a safe
 * validated embed descriptor. Returns `null` for non-YouTube URLs or invalid IDs.
 */
export function parseYouTubeUrl(rawUrl: unknown): YouTubeEmbedInfo | null {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    let videoId = "";

    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") ?? "";
      } else if (
        segments.length >= 2 &&
        (segments[0] === "embed" || segments[0] === "shorts" || segments[0] === "live")
      ) {
        videoId = segments[1] ?? "";
      }
    } else {
      return null;
    }

    if (!YOUTUBE_ID_RE.test(videoId)) return null;

    const startSeconds = parseYouTubeStartSeconds(
      parsed.searchParams.get("t") ?? parsed.searchParams.get("start"),
    );

    const watchUrl =
      startSeconds > 0
        ? `https://www.youtube.com/watch?v=${videoId}&t=${startSeconds}s`
        : `https://www.youtube.com/watch?v=${videoId}`;

    return {
      videoId,
      startSeconds,
      watchUrl,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  } catch {
    return null;
  }
}

export function buildYouTubeEmbedUrl(info: YouTubeEmbedInfo, autoplay = false): string {
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
  });
  if (autoplay) params.set("autoplay", "1");
  if (info.startSeconds > 0) params.set("start", String(info.startSeconds));
  return `https://www.youtube-nocookie.com/embed/${info.videoId}?${params.toString()}`;
}

export function formatYouTubeTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export interface GoogleMapsEmbedInfo {
  label: string;
  query: string;
  lat: number | null;
  lng: number | null;
  zoom: number;
  openUrl: string;
  isShortLink: boolean;
}

const GOOGLE_MAPS_HOST_RE = /^(?:www\.|maps\.)?google\.[a-z.]{2,6}$/i;
const GOOGLE_MAPS_SHORT_HOST_RE = /^(?:maps\.app\.goo\.gl|goo\.gl)$/i;

function decodeMapsSegment(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " ")).replace(/\s+/g, " ").trim();
  } catch {
    return raw.replace(/\+/g, " ").replace(/\s+/g, " ").trim();
  }
}

function clampCoord(val: number, min: number, max: number): number | null {
  return Number.isFinite(val) && val >= min && val <= max ? val : null;
}

/**
 * Formats decimal coordinates as clean human-readable degrees (e.g. `37.7749° N, 122.4194° W`).
 */
export function formatCoordinates(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return "";
  const latDir = lat >= 0 ? "N" : "S";
  const lngDir = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

/**
 * Parses Google Maps place, search, coordinate, and short links into a safe embed descriptor.
 */
export function parseGoogleMapsUrl(rawUrl: unknown): GoogleMapsEmbedInfo | null {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();

    if (GOOGLE_MAPS_SHORT_HOST_RE.test(host)) {
      if (host === "goo.gl" && !parsed.pathname.startsWith("/maps")) return null;
      return {
        label: "Google Maps location",
        query: "",
        lat: null,
        lng: null,
        zoom: 14,
        openUrl: safe,
        isShortLink: true,
      };
    }

    const isMapsSubdomain = host.startsWith("maps.google.");
    const isMapsPath = parsed.pathname === "/maps" || parsed.pathname.startsWith("/maps/");
    if (!GOOGLE_MAPS_HOST_RE.test(host) || (!isMapsSubdomain && !isMapsPath)) {
      return null;
    }

    let lat: number | null = null;
    let lng: number | null = null;
    let zoom = 14;
    let label = "";
    let query = "";

    const atMatch = parsed.pathname.match(
      /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)z)?/,
    );
    if (atMatch) {
      lat = clampCoord(Number.parseFloat(atMatch[1]), -90, 90);
      lng = clampCoord(Number.parseFloat(atMatch[2]), -180, 180);
      if (atMatch[3]) {
        const z = Math.round(Number.parseFloat(atMatch[3]));
        if (Number.isFinite(z)) zoom = Math.min(20, Math.max(2, z));
      }
    }

    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    const searchMatch = parsed.pathname.match(/\/maps\/search\/([^/]+)/i);
    const paramQ =
      parsed.searchParams.get("q") ??
      parsed.searchParams.get("query") ??
      parsed.searchParams.get("destination") ??
      "";
    const paramLl = parsed.searchParams.get("ll") ?? parsed.searchParams.get("center") ?? "";

    if (placeMatch?.[1]) {
      const decoded = decodeMapsSegment(placeMatch[1]);
      if (decoded) {
        label = decoded;
        query = decoded;
      }
    } else if (searchMatch?.[1]) {
      const decoded = decodeMapsSegment(searchMatch[1]);
      if (decoded) {
        label = decoded;
        query = decoded;
      }
    } else if (paramQ.trim()) {
      const decoded = decodeMapsSegment(paramQ);
      const qCoord = decoded.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (qCoord) {
        lat = clampCoord(Number.parseFloat(qCoord[1]), -90, 90);
        lng = clampCoord(Number.parseFloat(qCoord[2]), -180, 180);
      } else {
        label = decoded;
      }
      query = decoded;
    }

    if ((lat === null || lng === null) && paramLl.trim()) {
      const llMatch = paramLl.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (llMatch) {
        lat = clampCoord(Number.parseFloat(llMatch[1]), -90, 90);
        lng = clampCoord(Number.parseFloat(llMatch[2]), -180, 180);
      }
    }

    if (!query && lat !== null && lng !== null) {
      query = `${lat},${lng}`;
    }

    const paramZoom = parsed.searchParams.get("z");
    if (paramZoom) {
      const z = Math.round(Number.parseFloat(paramZoom));
      if (Number.isFinite(z)) zoom = Math.min(20, Math.max(2, z));
    }

    return {
      label: label || (lat !== null && lng !== null ? formatCoordinates(lat, lng) : "Google Maps"),
      query,
      lat,
      lng,
      zoom,
      openUrl: safe,
      isShortLink: false,
    };
  } catch {
    return null;
  }
}

export function buildGoogleMapsEmbedUrl(info: GoogleMapsEmbedInfo): string {
  const q = info.query || (info.lat !== null && info.lng !== null ? `${info.lat},${info.lng}` : "");
  if (!q) return "";
  const params = new URLSearchParams({
    q,
    z: String(info.zoom),
    output: "embed",
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}

export function isExcalidrawExternalUrl(rawUrl: unknown): boolean {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase().replace(/^www\./, "");
    return (
      host === "excalidraw.com" || host === "app.excalidraw.com" || host === "link.excalidraw.com"
    );
  } catch {
    return false;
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
    embedHeight:
      typeof rec.embedHeight === "number" && Number.isFinite(rec.embedHeight)
        ? Math.round(Math.min(900, Math.max(200, rec.embedHeight)))
        : undefined,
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
      if (isStaticAppTarget()) {
        const yt = parseYouTubeUrl(safeUrl);
        if (yt) {
          return normalizeBookmarkDoc(
            {
              url: safeUrl,
              title: "YouTube video",
              description: "",
              siteName: "YouTube",
              image: yt.thumbnailUrl,
              favicon: "https://www.youtube.com/favicon.ico",
              fetchedAt: new Date().toISOString(),
            },
            safeUrl,
          );
        }
        const maps = parseGoogleMapsUrl(safeUrl);
        if (maps) {
          return normalizeBookmarkDoc(
            {
              url: safeUrl,
              title: maps.label,
              description: formatCoordinates(maps.lat, maps.lng),
              siteName: "Google Maps",
              image: "",
              favicon: "https://www.google.com/favicon.ico",
              fetchedAt: new Date().toISOString(),
            },
            safeUrl,
          );
        }
        return { ...createDefaultBookmarkDoc(safeUrl), fetchedAt: new Date().toISOString() };
      }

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
