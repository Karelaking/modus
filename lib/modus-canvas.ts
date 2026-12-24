import { isSafeVaultPath, safeJsonParseObject, sanitizeVaultUrl } from "@/lib/utils";

export const CANVAS_FILE_EXTENSION = ".excalidraw.md";

const MAX_CANVAS_JSON_CHARS = 25 * 1024 * 1024;
const MAX_CANVAS_ELEMENTS = 50_000;
const SAFE_CANVAS_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);
const SAFE_CANVAS_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export interface VaultCanvasScene {
  elements: Array<Record<string, unknown>>;
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
}

export interface CanvasPayloadValidationResult {
  valid: boolean;
  sanitized?: boolean;
  reason?: string;
  scene: VaultCanvasScene;
}

const EMPTY_CANVAS_SCENE: VaultCanvasScene = {
  elements: [],
  appState: {
    viewBackgroundColor: "#ffffff",
  },
  files: {},
};

function createEmptyScene(): VaultCanvasScene {
  return {
    elements: [],
    appState: { ...EMPTY_CANVAS_SCENE.appState },
    files: {},
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeCanvasElement(raw: unknown): {
  element: Record<string, unknown> | null;
  changed: boolean;
} {
  if (!isPlainRecord(raw)) return { element: null, changed: true };
  if (typeof raw.type !== "string" || !raw.type.trim()) {
    return { element: null, changed: true };
  }

  if (!("link" in raw) || raw.link === null || raw.link === undefined) {
    return { element: raw, changed: false };
  }

  if (typeof raw.link === "string") {
    const trimmed = raw.link.trim();
    if (!trimmed) {
      return { element: { ...raw, link: null }, changed: false };
    }
    const safeLink = sanitizeVaultUrl(trimmed);
    if (safeLink === trimmed) {
      return { element: raw, changed: false };
    }
    return { element: { ...raw, link: safeLink }, changed: true };
  }

  return { element: { ...raw, link: null }, changed: true };
}

function sanitizeCanvasFiles(rawFiles: unknown): {
  files: Record<string, unknown>;
  changed: boolean;
} {
  if (!isPlainRecord(rawFiles)) {
    return { files: {}, changed: rawFiles !== undefined && rawFiles !== null };
  }
  const cleanFiles: Record<string, unknown> = {};
  let changed = false;

  for (const [fileId, entry] of Object.entries(rawFiles)) {
    if (!isPlainRecord(entry)) {
      changed = true;
      continue;
    }
    if (typeof entry.mimeType === "string") {
      if (!SAFE_CANVAS_IMAGE_MIME_TYPES.has(entry.mimeType.trim().toLowerCase())) {
        changed = true;
        continue;
      }
    }
    if ("dataURL" in entry && entry.dataURL !== undefined) {
      if (
        typeof entry.dataURL !== "string" ||
        !SAFE_CANVAS_DATA_URL_RE.test(entry.dataURL.trim())
      ) {
        changed = true;
        continue;
      }
    }
    cleanFiles[fileId] = entry;
  }

  return { files: cleanFiles, changed };
}

export function isCanvasFilePath(relPath: string): boolean {
  return relPath.toLowerCase().endsWith(CANVAS_FILE_EXTENSION);
}

export function stripVaultExtension(nameOrPath: string): string {
  return nameOrPath.replace(/\.excalidraw\.md$|\.db\.md$|\.md$/i, "");
}

export function makeModusLinkUrl(relPath: string): string {
  if (!isSafeVaultPath(relPath)) {
    return "#";
  }
  const clean = relPath.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  return `modus://vault/${encodeURIComponent(clean)}`;
}

export function parseModusLinkTarget(rawLink: string): string | null {
  if (typeof rawLink !== "string") return null;
  const trimmed = rawLink.trim();
  if (!trimmed) return null;

  if (/^modus:\/\/vault\//i.test(trimmed)) {
    const rawTarget = trimmed.slice("modus://vault/".length);
    const [rawPathPart] = rawTarget.split(/[?#]/, 1);
    if (!rawPathPart) return null;
    try {
      const decoded = decodeURIComponent(rawPathPart).trim();
      return isSafeVaultPath(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }

  const wikiMatch = trimmed.match(/^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]$/);
  if (wikiMatch?.[1]?.trim()) {
    const target = wikiMatch[1].trim();
    return isSafeVaultPath(target) ? target : null;
  }

  const safeUrl = sanitizeVaultUrl(trimmed);
  if (!safeUrl) return null;
  if (/^(?:https?:\/\/|mailto:|#|modus:\/\/)/i.test(safeUrl)) {
    return null;
  }

  const [rawPathPart] = safeUrl.split(/[?#]/, 1);
  if (!rawPathPart) return null;
  let decoded = rawPathPart;
  if (rawPathPart.includes("%")) {
    try {
      decoded = decodeURIComponent(rawPathPart);
    } catch {
      return null;
    }
  }
  const clean = decoded.replace(/^\.\//, "");
  if (/\.excalidraw\.md$|\.md$/i.test(clean) && isSafeVaultPath(clean)) {
    return clean;
  }

  return null;
}

export function extractMarkdownWikiAndFileLinks(rawMarkdown: string): string[] {
  // Ignore embedded excalidraw JSON blocks so JSON payloads don't pollute Markdown link scanning
  const stripped = rawMarkdown.replace(/```excalidraw(?:-json)?[\s\S]*?```/gi, "");
  const targets = new Set<string>();

  for (const match of stripped.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g)) {
    const target = match[1]?.trim();
    if (target && isSafeVaultPath(target)) {
      targets.add(target);
    }
  }

  for (const match of stripped.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const rawHref = match[1]?.trim() ?? "";
    const parsed = parseModusLinkTarget(rawHref);
    if (parsed) {
      targets.add(parsed);
    }
  }

  return Array.from(targets);
}

export function validateCanvasMarkdownPayload(rawMarkdown: string): CanvasPayloadValidationResult {
  if (typeof rawMarkdown !== "string") {
    return { valid: false, reason: "Canvas content must be text.", scene: createEmptyScene() };
  }

  const blockMatch = rawMarkdown.match(
    /```(?:excalidraw-json|excalidraw|json)\s*\r?\n([\s\S]*?)\r?\n```/i,
  );
  if (!blockMatch?.[1]) {
    return { valid: true, scene: createEmptyScene() };
  }

  const jsonText = blockMatch[1];
  if (jsonText.length > MAX_CANVAS_JSON_CHARS) {
    return {
      valid: false,
      reason: "Embedded excalidraw-json payload exceeds maximum allowed size.",
      scene: createEmptyScene(),
    };
  }

  const parsed = safeJsonParseObject(jsonText);
  if (!parsed) {
    return {
      valid: false,
      reason: "Embedded excalidraw-json payload is malformed or not an object.",
      scene: createEmptyScene(),
    };
  }

  if (parsed.type !== undefined && parsed.type !== "excalidraw") {
    return {
      valid: false,
      reason: "Embedded excalidraw-json payload has an invalid type.",
      scene: createEmptyScene(),
    };
  }

  if (parsed.elements !== undefined && !Array.isArray(parsed.elements)) {
    return {
      valid: false,
      reason: "Embedded excalidraw-json payload must provide an elements array.",
      scene: createEmptyScene(),
    };
  }

  const rawElements = Array.isArray(parsed.elements) ? parsed.elements : [];
  if (rawElements.length > MAX_CANVAS_ELEMENTS) {
    return {
      valid: false,
      reason: "Embedded excalidraw-json payload exceeds maximum element limit.",
      scene: createEmptyScene(),
    };
  }

  const elements: Array<Record<string, unknown>> = [];
  let sanitized = false;
  for (const rawEl of rawElements) {
    const res = sanitizeCanvasElement(rawEl);
    if (res.changed) sanitized = true;
    if (res.element) {
      elements.push(res.element);
    }
  }

  const appState = isPlainRecord(parsed.appState)
    ? parsed.appState
    : { ...EMPTY_CANVAS_SCENE.appState };

  const filesRes = sanitizeCanvasFiles(parsed.files);
  if (filesRes.changed) sanitized = true;

  return {
    valid: true,
    sanitized,
    scene: {
      elements,
      appState,
      files: filesRes.files,
    },
  };
}

export function parseCanvasMarkdown(rawMarkdown: string): VaultCanvasScene {
  return validateCanvasMarkdownPayload(rawMarkdown).scene;
}

export function extractCanvasSceneLinks(scene: VaultCanvasScene): string[] {
  const targets = new Set<string>();
  for (const el of scene.elements) {
    if (!el || el.isDeleted === true) continue;
    if (typeof el.link === "string" && el.link.trim()) {
      const target = parseModusLinkTarget(el.link);
      if (target) targets.add(target);
    }
  }
  return Array.from(targets);
}

export function extractCanvasLinkedTargets(
  rawMarkdown: string,
  scene?: VaultCanvasScene,
): string[] {
  const bodyTargets = extractMarkdownWikiAndFileLinks(rawMarkdown);
  const resolvedScene = scene ?? parseCanvasMarkdown(rawMarkdown);
  const sceneTargets = extractCanvasSceneLinks(resolvedScene);
  return Array.from(new Set([...bodyTargets, ...sceneTargets]));
}

export function serializeCanvasMarkdown(
  title: string,
  scene: VaultCanvasScene,
  explicitLinkLabels: string[] = [],
): string {
  const cleanTitle =
    stripVaultExtension(title.trim().replace(/[\r\n[\]]+/g, " ")) || "Untitled Canvas";
  const sanitizedElements: Array<Record<string, unknown>> = [];
  for (const el of scene.elements) {
    const res = sanitizeCanvasElement(el);
    if (res.element) sanitizedElements.push(res.element);
  }
  const sanitizedFiles = sanitizeCanvasFiles(scene.files).files;
  const cleanScene: VaultCanvasScene = {
    elements: sanitizedElements,
    appState: isPlainRecord(scene.appState) ? scene.appState : { ...EMPTY_CANVAS_SCENE.appState },
    files: sanitizedFiles,
  };

  const allLinks = Array.from(
    new Set([
      ...explicitLinkLabels
        .map((item) => stripVaultExtension(item.trim().replace(/[\r\n[\]]+/g, "")))
        .filter((item) => item.length > 0 && isSafeVaultPath(item)),
      ...extractCanvasSceneLinks(cleanScene).map((item) => stripVaultExtension(item)),
    ]),
  );

  const linkLines =
    allLinks.length > 0
      ? allLinks.map((label) => `- [[${label}]]`).join("\n")
      : "- _Link notes or canvases from the toolbar to connect this board to your vault map._";

  const persistedAppState: Record<string, unknown> = {
    viewBackgroundColor: cleanScene.appState.viewBackgroundColor ?? "#ffffff",
    gridSize: cleanScene.appState.gridSize ?? null,
  };

  const payload = JSON.stringify(
    {
      type: "excalidraw",
      version: 2,
      source: "modus-web",
      elements: cleanScene.elements,
      appState: persistedAppState,
      files: cleanScene.files,
    },
    null,
    2,
  );

  return `---
modus-type: canvas
excalidraw-plugin: parsed
---

# ${cleanTitle}

## Linked Notes & Canvases
${linkLines}

\`\`\`excalidraw-json
${payload}
\`\`\`
`;
}

export function parseInlineExcalidrawJson(raw: string): VaultCanvasScene {
  const trimmed = raw.trim();
  if (!trimmed) {
    return createEmptyScene();
  }
  const wrapped = `\`\`\`excalidraw-json\n${trimmed}\n\`\`\``;
  return validateCanvasMarkdownPayload(wrapped).scene;
}

export function serializeInlineExcalidrawJson(scene: VaultCanvasScene): string {
  const safeElements = Array.isArray(scene.elements) ? scene.elements : [];
  const safeFiles = isPlainRecord(scene.files) ? scene.files : {};
  const rawAppState = isPlainRecord(scene.appState) ? scene.appState : {};
  const compactAppState: Record<string, unknown> = {};
  if (typeof rawAppState.viewBackgroundColor === "string") {
    compactAppState.viewBackgroundColor = rawAppState.viewBackgroundColor;
  }
  if (typeof rawAppState.gridSize === "number") {
    compactAppState.gridSize = rawAppState.gridSize;
  }
  if (typeof rawAppState.inlineHeight === "number" && Number.isFinite(rawAppState.inlineHeight)) {
    compactAppState.inlineHeight = Math.round(
      Math.min(960, Math.max(220, rawAppState.inlineHeight)),
    );
  }
  return JSON.stringify({
    elements: safeElements,
    appState: compactAppState,
    files: safeFiles,
  });
}

export function createStarterCanvasMarkdown(
  title: string,
  initialLinkedTargets: string[] = [],
): string {
  return serializeCanvasMarkdown(
    title,
    {
      elements: [],
      appState: { viewBackgroundColor: "#ffffff" },
      files: {},
    },
    initialLinkedTargets,
  );
}
