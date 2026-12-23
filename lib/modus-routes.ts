import { stripVaultExtension } from "@/lib/modus-canvas";

const PAGE_ID_RE = /^[0-9a-f]{32}$/i;
const TRAILING_PAGE_ID_RE = /(?:^|-)([0-9a-f]{32})$/i;
const FRONTMATTER_ID_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const ID_LINE_RE = /^id:\s*["']?([0-9a-f]{32})["']?\s*$/im;

/**
 * Generates a 32-character lowercase hexadecimal page ID (Notion-style UUID without hyphens).
 */
export function generatePageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").toLowerCase();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let out = "";
  while (out.length < 32) {
    out += Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, "0");
  }
  return out.slice(0, 32);
}

export function isValidPageId(value: string): boolean {
  return PAGE_ID_RE.test(value.trim());
}

/**
 * Returns true when a vault filename stem is a bare 32-hex page ID (used for untitled new pages).
 */
export function isPageIdFileName(fileName: string): boolean {
  const base = fileName.split("/").pop() ?? fileName;
  return isValidPageId(stripVaultExtension(base));
}

/**
 * Extracts a 32-hex page ID from YAML frontmatter (`id: ...`) when present.
 */
export function extractFrontmatterPageId(content?: string): string | null {
  if (!content) return null;
  const fmMatch = content.match(FRONTMATTER_ID_RE);
  if (!fmMatch) return null;
  const idMatch = fmMatch[1].match(ID_LINE_RE);
  return idMatch?.[1] ? idMatch[1].toLowerCase() : null;
}

/**
 * Derives a deterministic 32-char lowercase hex ID for existing Markdown files that lack frontmatter IDs,
 * avoiding any disk mutation just to generate shareable Notion-style routes.
 */
export function deriveStablePageId(vaultId: string, filePath: string): string {
  const input = `${vaultId}\0${filePath}`;
  const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca6b, 0xc2b2ae35];
  const primes = [0x01000193, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f];
  let hex = "";
  for (let lane = 0; lane < 4; lane++) {
    let h = seeds[lane] >>> 0;
    const prime = primes[lane];
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i) + ((lane + 1) * 31);
      h = Math.imul(h, prime) >>> 0;
    }
    h ^= input.length >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    hex += h.toString(16).padStart(8, "0");
  }
  return hex;
}

/**
 * Resolves the canonical 32-hex route ID for a vault file.
 */
export function getVaultPageId(
  file: { path: string; content?: string },
  vaultId?: string,
): string {
  const fromFrontmatter = extractFrontmatterPageId(file.content);
  if (fromFrontmatter) return fromFrontmatter;
  const stem = stripVaultExtension(file.path.split("/").pop() ?? file.path);
  if (isValidPageId(stem)) return stem.toLowerCase();
  return deriveStablePageId(vaultId ?? "", file.path);
}

/**
 * Converts a workspace name or page title into a clean URL slug segment.
 */
export function slugifyRouteSegment(raw: string, fallback = ""): string {
  const cleaned = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
  return cleaned || fallback;
}

/**
 * Safely decodes a URL route segment without throwing on malformed percent sequences.
 */
export function decodeRouteSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Extracts the trailing 32-hex page ID from a Notion-style route segment such as
 * `this-is-the-title-43f076cc8c22802c88a9e212d88ed43e` or bare `43f076cc8c22802c88a9e212d88ed43e`.
 */
export function extractPageIdFromSlug(pageSlug: string): string | null {
  const decoded = decodeRouteSegment(pageSlug);
  const match = decoded.trim().match(TRAILING_PAGE_ID_RE);
  return match?.[1] ? match[1].toLowerCase() : null;
}

/**
 * Formats a slug segment (e.g. `this-is-the-title`) into a clean display label.
 */
export function humanizeRouteSlug(raw: string, fallback = ""): string {
  const cleaned = decodeRouteSegment(raw)
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!cleaned) return fallback;
  return cleaned.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

/**
 * Derives a human-readable page title from a `/p/<workspace>/<pageSlug>` segment by stripping
 * the trailing 32-hex page ID. Falls back to `"New page"` for bare IDs.
 */
export function extractPageTitleFromSlug(pageSlug: string): string {
  const decoded = decodeRouteSegment(pageSlug).trim();
  const withoutId = decoded.replace(TRAILING_PAGE_ID_RE, "").replace(/-+$/, "");
  return humanizeRouteSlug(withoutId, "New page");
}

/**
 * Derives a readable workspace label from a `/p/<workspace>/...` route segment.
 */
export function formatWorkspaceLabelFromSlug(workspaceSlug: string): string {
  return humanizeRouteSlug(workspaceSlug, "Workspace");
}

/**
 * Builds a Notion-style page URL following `/p/<workspace>/<title-slug>-<32-hex-id>`.
 * When the page title is empty, omits the title slug (`/p/<workspace>/<32-hex-id>`).
 */
export function buildVaultPagePath(params: {
  vaultName: string;
  title: string;
  pageId: string;
  query?: Record<string, string | boolean | undefined>;
}): string {
  const workspace = slugifyRouteSegment(params.vaultName, "workspace");
  const titleSlug = slugifyRouteSegment(params.title, "");
  const cleanId = params.pageId.toLowerCase();
  const pageSlug = titleSlug ? `${titleSlug}-${cleanId}` : cleanId;
  const basePath = `/p/${encodeURIComponent(workspace)}/${encodeURIComponent(pageSlug)}`;

  if (!params.query) return basePath;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params.query)) {
    if (value === undefined) continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Returns a display label for sidebar/lists when a page has an empty title.
 */
export function getVisiblePageTitle(title: string): string {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed : "New page";
}
