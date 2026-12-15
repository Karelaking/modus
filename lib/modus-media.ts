export const MODUS_ASSET_PREFIX = "modus-asset://";
export const MAX_IMAGE_DIMENSION = 1800;
export const MIN_OPTIMIZE_BYTES = 40 * 1024;
const MAX_CACHED_OBJECT_URLS = 160;
const SAFE_ASSET_NAME_RE = /^[a-zA-Z0-9._-]{1,120}$/;

export interface OptimizedMediaPayload {
  blob: Blob;
  ext: string;
  mimeType: string;
  optimized: boolean;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

export function isModusAssetUrl(url: string): boolean {
  return typeof url === "string" && url.startsWith(MODUS_ASSET_PREFIX);
}

export function extractModusAssetName(url: string): string | null {
  if (!isModusAssetUrl(url)) return null;
  const raw = url.slice(MODUS_ASSET_PREFIX.length).split(/[?#]/, 1)[0]?.trim() ?? "";
  return SAFE_ASSET_NAME_RE.test(raw) ? raw : null;
}

export function makeModusAssetUrl(assetName: string): string {
  return `${MODUS_ASSET_PREFIX}${assetName}`;
}

function cyrb53Hash(bytes: Uint8Array, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < bytes.length; i++) {
    const ch = bytes[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return combined.toString(36);
}

export async function computeAssetHash(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  if (typeof crypto !== "undefined" && crypto.subtle?.digest) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", buf);
      const bytes = new Uint8Array(digest);
      let hex = "";
      for (let i = 0; i < 8; i++) {
        hex += bytes[i].toString(16).padStart(2, "0");
      }
      return hex;
    } catch {
      // Fallback for non-secure contexts
    }
  }
  return cyrb53Hash(new Uint8Array(buf));
}

function detectImageKind(u: Uint8Array): "png" | "gif" | "jpeg" | "webp" | "" {
  if (u.length < 12) return "";
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return "png";
  if (u[0] === 0x47 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x38) return "gif";
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return "jpeg";
  if (
    u[0] === 0x52 &&
    u[1] === 0x49 &&
    u[2] === 0x46 &&
    u[3] === 0x46 &&
    u[8] === 0x57 &&
    u[9] === 0x45 &&
    u[10] === 0x42 &&
    u[11] === 0x50
  ) {
    return "webp";
  }
  return "";
}

function isAnimatedPng(u: Uint8Array): boolean {
  for (let p = 8; p + 8 <= u.length;) {
    const len = ((u[p] << 24) | (u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]) >>> 0;
    const chunkId = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
    if (chunkId === "acTL") return true;
    if (chunkId === "IDAT") return false;
    p += 12 + len;
  }
  return false;
}

function isAnimatedWebp(u: Uint8Array): boolean {
  return (
    u.length > 21 &&
    String.fromCharCode(u[12], u[13], u[14], u[15]) === "VP8X" &&
    (u[20] & 0x02) !== 0
  );
}

async function encodeToWebp(
  blob: Blob,
  maxDim = MAX_IMAGE_DIMENSION,
  quality = 0.85,
): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function") return null;
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    if (typeof OffscreenCanvas === "function") {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (ctx && typeof canvas.convertToBlob === "function") {
        ctx.drawImage(bitmap, 0, 0, width, height);
        const out = await canvas.convertToBlob({ type: "image/webp", quality });
        return out.type === "image/webp" ? out : null;
      }
    }

    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, width, height);
      return await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(
          (res) => resolve(res && res.type === "image/webp" ? res : null),
          "image/webp",
          quality,
        ),
      );
    }
    return null;
  } finally {
    bitmap.close();
  }
}

/**
 * Downscales and transcodes oversized static raster images to WebP in-browser,
 * keeping small icons, SVGs, and animated GIF/APNG/WebP untouched.
 */
export async function optimizeMediaForVault(file: File | Blob): Promise<OptimizedMediaPayload> {
  const rawType = (file.type || "").toLowerCase();
  const fallbackExt = MIME_TO_EXT[rawType] ?? "bin";

  if (
    file.size < MIN_OPTIMIZE_BYTES ||
    rawType === "image/svg+xml" ||
    (!rawType.startsWith("image/") && rawType !== "")
  ) {
    return {
      blob: file,
      ext: fallbackExt,
      mimeType: rawType || "application/octet-stream",
      optimized: false,
    };
  }

  try {
    const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
    const kind = detectImageKind(head);
    const canTranscode =
      kind === "jpeg" ||
      (kind === "png" && !isAnimatedPng(head)) ||
      (kind === "webp" && !isAnimatedWebp(head));

    if (!canTranscode) {
      return {
        blob: file,
        ext: kind || fallbackExt,
        mimeType: rawType || (kind ? `image/${kind}` : "application/octet-stream"),
        optimized: false,
      };
    }

    const webp = await encodeToWebp(file);
    if (webp && webp.size < file.size) {
      return {
        blob: webp,
        ext: "webp",
        mimeType: "image/webp",
        optimized: true,
      };
    }

    return {
      blob: file,
      ext: kind || fallbackExt,
      mimeType: rawType || (kind ? `image/${kind}` : "application/octet-stream"),
      optimized: false,
    };
  } catch {
    return {
      blob: file,
      ext: fallbackExt,
      mimeType: rawType || "application/octet-stream",
      optimized: false,
    };
  }
}

/**
 * Bounded LRU ObjectURL cache so lazy-loaded images never leak memory or trigger V8 string limits.
 */
class BoundedObjectUrlCache {
  private readonly entries = new Map<string, string>();

  get(key: string): string | null {
    const hit = this.entries.get(key);
    if (!hit) return null;
    // Refresh LRU position
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit;
  }

  set(key: string, blob: Blob): string {
    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.entries.set(key, existing);
      return existing;
    }
    const url = URL.createObjectURL(blob);
    this.entries.set(key, url);
    if (this.entries.size > MAX_CACHED_OBJECT_URLS) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) {
        const oldUrl = this.entries.get(oldest);
        this.entries.delete(oldest);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
      }
    }
    return url;
  }

  clear(): void {
    for (const url of this.entries.values()) {
      URL.revokeObjectURL(url);
    }
    this.entries.clear();
  }
}

export const mediaObjectUrlCache = new BoundedObjectUrlCache();
