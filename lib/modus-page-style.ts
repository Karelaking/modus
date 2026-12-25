import { isModusAssetUrl } from "@/lib/modus-media";

export type PageWidthPreference = "readable" | "wide";
export type PageFontPreference = "sans" | "serif" | "mono";

export interface PageStyle {
  icon: string | null;
  cover: string | null;
  coverPosition: number;
  pageWidth: PageWidthPreference | null;
  pageFont: PageFontPreference | null;
  smallText: boolean;
  locked: boolean;
}

export interface PageStylePatch {
  icon?: string | null;
  cover?: string | null;
  coverPosition?: number;
  pageWidth?: PageWidthPreference | null;
  pageFont?: PageFontPreference | null;
  smallText?: boolean;
  locked?: boolean;
}

export interface PageProperty {
  key: string;
  value: string;
  readOnly: boolean;
}

export type CoverDisplay =
  | { kind: "image"; source: string }
  | { kind: "gradient" | "solid"; css: string };

/** A page icon can be any glyph (emoji, symbol, short text) or a custom image. */
export type PageIconDisplay = { kind: "image"; source: string } | { kind: "glyph"; value: string };

export interface CoverPreset {
  id: string;
  label: string;
  css: string;
}

const FRONTMATTER_RE = /^(---\r?\n[\s\S]*?\r?\n---\r?\n?)/;
const YAML_KEY_RE = /^([A-Za-z][A-Za-z0-9_-]*)\s*:(.*)$/;

const STYLE_KEYS = new Set([
  "icon",
  "emoji",
  "pageicon",
  "cover",
  "banner",
  "coverimage",
  "bannerimage",
  "coverposition",
  "bannerposition",
  "pagewidth",
  "pagefont",
  "smalltext",
  "locked",
  "id",
  "comments",
]);

export const COVER_GRADIENT_PRESETS: readonly CoverPreset[] = [
  {
    id: "aurora",
    label: "Aurora",
    css: "linear-gradient(120deg, #5b4bd6 0%, #8b6ee0 42%, #c6a8e8 100%)",
  },
  {
    id: "sunset",
    label: "Sunset",
    css: "linear-gradient(120deg, #e27d60 0%, #e8a87c 48%, #f3d2a2 100%)",
  },
  {
    id: "ocean",
    label: "Ocean",
    css: "linear-gradient(120deg, #1d4e89 0%, #3b82a6 52%, #89c8d6 100%)",
  },
  {
    id: "meadow",
    label: "Meadow",
    css: "linear-gradient(120deg, #2f6f5e 0%, #63a17e 52%, #b9d9ab 100%)",
  },
  {
    id: "ember",
    label: "Ember",
    css: "linear-gradient(120deg, #7c2d4b 0%, #b85d6a 50%, #e6a58b 100%)",
  },
  {
    id: "dusk",
    label: "Dusk",
    css: "linear-gradient(120deg, #23253c 0%, #4b4a70 50%, #8b83a6 100%)",
  },
];

export const COVER_SOLID_PRESETS: readonly CoverPreset[] = [
  { id: "#E9E4F5", label: "Lilac", css: "#E9E4F5" },
  { id: "#DCEBF3", label: "Mist", css: "#DCEBF3" },
  { id: "#E6EFE2", label: "Sage", css: "#E6EFE2" },
  { id: "#F6E6DA", label: "Sand", css: "#F6E6DA" },
  { id: "#F3E1E8", label: "Blush", css: "#F3E1E8" },
  { id: "#4A4E69", label: "Slate", css: "#4A4E69" },
];

export function splitMarkdownFrontmatter(raw: string): { frontmatter: string; body: string } {
  const match = raw.match(FRONTMATTER_RE);
  if (!match) return { frontmatter: "", body: raw };
  const frontmatter = match[1];
  const body = raw.slice(frontmatter.length).replace(/^\r?\n/, "");
  return { frontmatter, body };
}

export function combineMarkdownFrontmatter(frontmatter: string, body: string): string {
  if (!frontmatter) return body;
  const cleanFm = frontmatter.endsWith("\n") ? frontmatter : `${frontmatter}\n`;
  return body ? `${cleanFm}\n${body}` : cleanFm;
}

function parseYamlScalar(raw: string): string {
  let value = raw.trim();
  if (!value) return "";
  if (value.startsWith('"')) {
    let out = "";
    for (let i = 1; i < value.length; i++) {
      const ch = value[i];
      if (ch === "\\" && i + 1 < value.length) {
        const next = value[++i];
        out += next === "n" ? "\n" : next === "t" ? "\t" : next;
        continue;
      }
      if (ch === '"') break;
      out += ch;
    }
    return out.trim();
  }
  if (value.startsWith("'")) {
    const end = value.indexOf("'", 1);
    if (end !== -1) return value.slice(1, end).replace(/''/g, "'").trim();
  }
  const commentIdx = value.search(/\s+#/);
  if (commentIdx !== -1) value = value.slice(0, commentIdx).trim();
  return value;
}

function quoteYamlString(value: string): string {
  return JSON.stringify(value.replace(/[\u0000-\u001f\u007f]/g, ""));
}

function serializeYamlValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '""';
  if (/^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) return trimmed;
  if (/^[#&*!%@`|>'"{?]|^-\s/.test(trimmed) || /:\s|\s+#|:\/\/|[#?]/.test(trimmed)) {
    return quoteYamlString(trimmed);
  }
  return trimmed;
}

function readFrontmatterValue(lines: string[], keys: readonly string[]): string | null {
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  for (const line of lines) {
    const match = line.match(YAML_KEY_RE);
    if (!match) continue;
    if (wanted.has(match[1].toLowerCase())) {
      return parseYamlScalar(match[2] ?? "");
    }
  }
  return null;
}

function frontmatterLines(frontmatter: string): string[] {
  const withoutFences = frontmatter.replace(/^---\r?\n/, "").replace(/\r?\n---\r?\n?$/, "");
  return withoutFences
    .split(/\r?\n/)
    .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ""));
}

/**
 * Sets or removes a top-level scalar key in YAML frontmatter without disturbing body Markdown
 * or unrelated frontmatter keys.
 */
function setFrontmatterScalar(
  raw: string,
  key: string,
  value: string | null,
  aliases: readonly string[] = [key],
): string {
  const { frontmatter, body } = splitMarkdownFrontmatter(raw);
  const lines = frontmatterLines(frontmatter);
  const wanted = new Set(aliases.map((k) => k.toLowerCase()));
  const serialized = value === null ? null : serializeYamlValue(value);

  let replaced = false;
  const nextLines: string[] = [];
  for (const line of lines) {
    const match = line.match(YAML_KEY_RE);
    if (match && wanted.has(match[1].toLowerCase())) {
      if (!replaced && serialized !== null) {
        nextLines.push(`${key}: ${serialized}`);
        replaced = true;
      }
      // Drop the original line (and its alias duplicates)
      continue;
    }
    nextLines.push(line);
  }
  if (!replaced && serialized !== null) {
    while (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() === "") {
      nextLines.pop();
    }
    nextLines.push(`${key}: ${serialized}`);
  }
  while (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() === "") {
    nextLines.pop();
  }

  if (nextLines.length === 0) return body;
  const nextFm = `---\n${nextLines.join("\n")}\n---\n`;
  return combineMarkdownFrontmatter(nextFm, body);
}

const LOCAL_BANNER_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;

/** Accepts safe local `/banners/...` paths with no traversal, backslashes, or query/hash parts. */
function isSafeLocalBannerPath(value: string): boolean {
  if (!value.startsWith("/banners/")) return false;
  if (value.includes("\\") || value.includes("?") || value.includes("#")) return false;
  const rawRest = value.slice("/banners/".length);
  if (!rawRest || rawRest.startsWith("/")) return false;
  const parts = rawRest.split("/");
  for (const part of parts) {
    if (!part) return false;
    let decoded: string;
    try {
      decoded = decodeURIComponent(part);
    } catch {
      return false;
    }
    if (
      !decoded ||
      decoded === "." ||
      decoded === ".." ||
      decoded.startsWith(".") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      /[\u0000-\u001f\u007f<>:"|?*]/.test(decoded)
    ) {
      return false;
    }
  }
  const lastDecoded = decodeURIComponent(parts[parts.length - 1]);
  return LOCAL_BANNER_EXT_RE.test(lastDecoded);
}

/** Accepts local `/banners/...` assets, vault assets, remote http(s) images, and inline base64 raster/SVG data URLs. */
function sanitizeImageSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!value) return null;
  if (isSafeLocalBannerPath(value)) return value;
  if (isModusAssetUrl(value)) return value;
  if (/^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(value)) {
    return value;
  }
  if (/^https?:\/\/[^\s<>"'`]+$/i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return value;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Any Unicode emoji/symbol/short text is a valid icon, as is a custom image URL.
 * HTML-sensitive characters are stripped so values stay safe in plain Markdown frontmatter.
 */
export function sanitizePageIcon(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return null;
  const image = sanitizeImageSource(cleaned);
  if (image) return image;
  const glyph = cleaned.replace(/[<>&"'`]/g, "").trim();
  if (!glyph) return null;
  // Long enough for family/ZWJ emoji sequences and flags, short enough to stay icon-sized.
  if (Array.from(glyph).length > 24) return null;
  return glyph;
}

export function getPageIconDisplay(icon: string | null): PageIconDisplay | null {
  const clean = sanitizePageIcon(icon);
  if (!clean) return null;
  const image = sanitizeImageSource(clean);
  return image ? { kind: "image", source: image } : { kind: "glyph", value: clean };
}

export function sanitizeCoverValue(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!value) return null;
  if (/^gradient:[a-z0-9-]{1,32}$/i.test(value)) return value.toLowerCase();
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toUpperCase();
  return sanitizeImageSource(value);
}

export function getPageIcon(raw: string): string | null {
  const { frontmatter } = splitMarkdownFrontmatter(raw);
  if (!frontmatter) return null;
  return sanitizePageIcon(
    readFrontmatterValue(frontmatterLines(frontmatter), ["icon", "emoji", "pageIcon"]),
  );
}

export function parsePageStyle(raw: string): PageStyle {
  const { frontmatter } = splitMarkdownFrontmatter(raw);
  const lines = frontmatterLines(frontmatter);

  const rawPosition = readFrontmatterValue(lines, ["coverPosition", "bannerPosition"]);
  const parsedPosition = rawPosition === null ? NaN : Number(rawPosition);
  const coverPosition = Number.isFinite(parsedPosition)
    ? Math.min(100, Math.max(0, Math.round(parsedPosition)))
    : 50;

  const rawWidth = readFrontmatterValue(lines, ["pageWidth"])?.toLowerCase();
  const pageWidth: PageWidthPreference | null =
    rawWidth === "wide" || rawWidth === "full"
      ? "wide"
      : rawWidth === "readable"
        ? "readable"
        : null;

  const rawFont = readFrontmatterValue(lines, ["pageFont"])?.toLowerCase();
  const pageFont: PageFontPreference | null =
    rawFont === "sans" || rawFont === "serif" || rawFont === "mono" ? rawFont : null;

  const rawSmallText = readFrontmatterValue(lines, ["smallText"])?.toLowerCase();
  const rawLocked = readFrontmatterValue(lines, ["locked"])?.toLowerCase();

  return {
    icon: sanitizePageIcon(readFrontmatterValue(lines, ["icon", "emoji", "pageIcon"])),
    cover: sanitizeCoverValue(
      readFrontmatterValue(lines, ["cover", "banner", "coverImage", "bannerImage"]),
    ),
    coverPosition,
    pageWidth,
    pageFont,
    smallText: rawSmallText === "true" || rawSmallText === "yes",
    locked: rawLocked === "true" || rawLocked === "yes",
  };
}

export function updatePageStyle(raw: string, patch: PageStylePatch): string {
  let next = raw;
  if (patch.icon !== undefined) {
    next = setFrontmatterScalar(next, "icon", patch.icon ? sanitizePageIcon(patch.icon) : null, [
      "icon",
      "emoji",
      "pageIcon",
    ]);
  }
  if (patch.cover !== undefined) {
    next = setFrontmatterScalar(
      next,
      "cover",
      patch.cover ? sanitizeCoverValue(patch.cover) : null,
      ["cover", "banner", "coverImage", "bannerImage"],
    );
  }
  if (patch.coverPosition !== undefined && patch.coverPosition !== 50) {
    const clamped = Math.min(100, Math.max(0, Math.round(patch.coverPosition)));
    next = setFrontmatterScalar(next, "coverPosition", String(clamped), [
      "coverPosition",
      "bannerPosition",
    ]);
  } else if (patch.coverPosition === 50) {
    next = setFrontmatterScalar(next, "coverPosition", null, ["coverPosition", "bannerPosition"]);
  }
  if (patch.pageWidth !== undefined) {
    next = setFrontmatterScalar(next, "pageWidth", patch.pageWidth, ["pageWidth"]);
  }
  if (patch.pageFont !== undefined) {
    next = setFrontmatterScalar(next, "pageFont", patch.pageFont, ["pageFont"]);
  }
  if (patch.smallText !== undefined) {
    next = setFrontmatterScalar(next, "smallText", patch.smallText ? "true" : null, ["smallText"]);
  }
  if (patch.locked !== undefined) {
    next = setFrontmatterScalar(next, "locked", patch.locked ? "true" : null, ["locked"]);
  }
  return next;
}

export function parsePageProperties(raw: string): PageProperty[] {
  const { frontmatter } = splitMarkdownFrontmatter(raw);
  if (!frontmatter) return [];
  const lines = frontmatterLines(frontmatter);
  const properties: PageProperty[] = [];

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(YAML_KEY_RE);
    if (!match) continue;
    const key = match[1];
    if (STYLE_KEYS.has(key.toLowerCase())) continue;
    const rest = match[2] ?? "";
    const value = parseYamlScalar(rest);
    const isBlockValue = !value.trim() && i + 1 < lines.length && /^\s+/.test(lines[i + 1] ?? "");
    const isSequenceBlock =
      !value.trim() && i + 1 < lines.length && /^\s*-\s/.test(lines[i + 1] ?? "");
    properties.push({ key, value, readOnly: isBlockValue || isSequenceBlock });
  }

  return properties;
}

/** Adds, updates, or removes a top-level frontmatter property used by the page Properties panel. */
export function setMarkdownProperty(raw: string, key: string, value: string | null): string {
  const cleanKey = key.trim().replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleanKey || STYLE_KEYS.has(cleanKey.toLowerCase())) return raw;
  return setFrontmatterScalar(raw, cleanKey, value === null ? null : value.trim(), [cleanKey]);
}

export function getCoverDisplay(cover: string | null): CoverDisplay | null {
  if (!cover) return null;
  const clean = sanitizeCoverValue(cover);
  if (!clean) return null;
  if (clean.startsWith("gradient:")) {
    const preset = COVER_GRADIENT_PRESETS.find((p) => p.id === clean.slice("gradient:".length));
    return preset ? { kind: "gradient", css: preset.css } : null;
  }
  if (clean.startsWith("#")) return { kind: "solid", css: clean };
  return { kind: "image", source: clean };
}
