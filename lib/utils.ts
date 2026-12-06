export { cn } from "cn";

const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const BINARY_CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const WINDOWS_DRIVE_RE = /^[a-zA-Z]:/;
const INVALID_FILENAME_CHARS_RE = /[<>:"|?*]/;
const WINDOWS_RESERVED_NAME_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

/**
 * Parses JSON while stripping prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * at every nesting depth. Returns `null` on empty or malformed JSON.
 */
export function safeJsonParse<T = unknown>(raw: string): T | null {
  if (typeof raw !== "string" || raw.trim().length === 0) return null;
  try {
    const parsed = JSON.parse(raw, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
      return value;
    });
    return parsed as T;
  } catch {
    return null;
  }
}

/**
 * Parses JSON and ensures the root value is a non-null plain object (not an array or primitive).
 */
export function safeJsonParseObject(raw: string): Record<string, unknown> | null {
  const parsed = safeJsonParse<unknown>(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

/**
 * Checks whether a single vault path segment is safe (not empty, `.`, `..`, dotfile/dotfolder
 * such as `.modus`/`.git`/`.env`, control characters, invalid filename chars, or Windows reserved names).
 */
export function isSafeVaultSegment(segment: string): boolean {
  if (!segment) return false;
  if (CONTROL_CHAR_RE.test(segment)) return false;
  if (segment === "." || segment === "..") return false;
  if (segment.startsWith(".") || segment.endsWith(".")) return false;
  if (WINDOWS_DRIVE_RE.test(segment)) return false;
  if (INVALID_FILENAME_CHARS_RE.test(segment)) return false;
  if (WINDOWS_RESERVED_NAME_RE.test(segment)) return false;
  return true;
}

/**
 * Validates that a raw vault-relative path contains no traversal (`..`), drive letters,
 * control characters, dotfiles, or `.modus` directory access.
 */
export function isSafeVaultPath(
  rawPath: string,
  options?: { allowLeadingDotSlash?: boolean },
): boolean {
  if (typeof rawPath !== "string") return false;
  if (CONTROL_CHAR_RE.test(rawPath)) return false;
  const trimmed = rawPath.trim();
  if (!trimmed) return false;
  if (WINDOWS_DRIVE_RE.test(trimmed)) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("\\\\")) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;

  const normalizedSlashes = trimmed.replace(/\\/g, "/");
  const rawSegments = normalizedSlashes.split("/");
  const cleanSegments: string[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i].trim();
    if (!seg) continue;
    if (seg === "." && options?.allowLeadingDotSlash && i === 0) continue;
    if (!isSafeVaultSegment(seg)) return false;
    cleanSegments.push(seg);
  }

  return cleanSegments.length > 0;
}

/**
 * Checks whether raw text content contains binary / disallowed ASCII control characters
 * (preserving standard whitespace `\t`, `\n`, `\r`).
 */
export function hasDisallowedBinaryControlChars(content: string): boolean {
  return BINARY_CONTROL_RE.test(content);
}

/**
 * Sanitizes URLs for Markdown links and Excalidraw `element.link`.
 * Allows only `http://`, `https://`, `mailto:`, `#` fragments, `modus://vault/<safe-path>`,
 * or safe vault-relative paths. Rejects `javascript:`, `data:`, `vbscript:`, `file:`,
 * protocol-relative `//`, control chars, and traversal/dotfile paths.
 */
export function sanitizeVaultUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== "string") return null;
  if (CONTROL_CHAR_RE.test(rawUrl)) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//") || trimmed.startsWith("\\\\")) return null;

  if (trimmed.startsWith("#")) {
    return trimmed;
  }

  // Block HTML character-reference obfuscated schemes such as &#x6a;avascript: or &colon;
  if (/&#|&colon;|&tab;|&newline;/i.test(trimmed)) {
    return null;
  }

  const compact = trimmed.replace(/\s+/g, "");
  const schemeMatch = compact.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);

  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme === "http" || scheme === "https") {
      if (!/^https?:\/\//i.test(trimmed)) return null;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return null;
        }
        return trimmed;
      } catch {
        return null;
      }
    }

    if (scheme === "mailto") {
      if (!/^mailto:[^\s<>]{3,}$/i.test(trimmed)) return null;
      return trimmed;
    }

    if (scheme === "modus") {
      if (!/^modus:\/\/vault\//i.test(trimmed)) return null;
      const rawTarget = trimmed.slice("modus://vault/".length);
      const [rawPathPart] = rawTarget.split(/[?#]/, 1);
      if (!rawPathPart) return null;
      let decoded: string;
      try {
        decoded = decodeURIComponent(rawPathPart);
      } catch {
        return null;
      }
      if (!isSafeVaultPath(decoded)) return null;
      return trimmed;
    }

    return null;
  }

  // Relative vault path (optionally with #fragment or ?query)
  const [rawPathPart] = trimmed.split(/[?#]/, 1);
  if (!rawPathPart) return null;
  let decodedPath = rawPathPart;
  if (rawPathPart.includes("%")) {
    try {
      decodedPath = decodeURIComponent(rawPathPart);
    } catch {
      return null;
    }
  }
  if (!isSafeVaultPath(decodedPath, { allowLeadingDotSlash: true })) {
    return null;
  }
  return trimmed;
}
