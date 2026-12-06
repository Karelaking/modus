import {
  extractCanvasLinkedTargets,
  extractMarkdownWikiAndFileLinks,
  isCanvasFilePath,
  stripVaultExtension,
} from "@/lib/modus-canvas";
import type { VaultFileRecord } from "@/lib/modus-vault";
import { isSafeVaultPath } from "@/lib/utils";

export interface VaultGraphNode {
  id: string;
  label: string;
  kind: "note" | "canvas";
  folder: string;
  pinned: boolean;
  degree: number;
  val: number;
}

export interface VaultGraphLink {
  source: string;
  target: string;
  kind: "wiki" | "canvas";
}

export interface VaultGraphData {
  nodes: VaultGraphNode[];
  links: VaultGraphLink[];
}

interface VaultLookupIndex {
  files: VaultFileRecord[];
  byPathLower: Map<string, number>;
  byStemPathLower: Map<string, number>;
  byFileStemLower: Map<string, number>;
  byTitleLower: Map<string, number>;
  outgoingByPath: Map<string, VaultFileRecord[]>;
  backlinksByPath: Map<string, VaultFileRecord[]> | null;
}

const vaultIndexCache = new WeakMap<VaultFileRecord[], VaultLookupIndex>();
const fileTargetsRefCache = new WeakMap<VaultFileRecord, string[]>();
const fileTargetsContentCache = new Map<string, string[]>();
const MAX_CONTENT_TARGETS_CACHE = 256;

function normalizeLookupKey(raw: string): string {
  return raw.trim().replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
}

function getRawTargetsForFile(file: VaultFileRecord): string[] {
  const refHit = fileTargetsRefCache.get(file);
  if (refHit) return refHit;

  const cacheKey = `${file.path}\0${file.content.length}\0${file.content}`;
  const contentHit = fileTargetsContentCache.get(cacheKey);
  if (contentHit) {
    fileTargetsRefCache.set(file, contentHit);
    return contentHit;
  }

  const rawTargets = isCanvasFilePath(file.path)
    ? extractCanvasLinkedTargets(file.content)
    : extractMarkdownWikiAndFileLinks(file.content);

  fileTargetsRefCache.set(file, rawTargets);
  if (fileTargetsContentCache.size >= MAX_CONTENT_TARGETS_CACHE) {
    const oldestKey = fileTargetsContentCache.keys().next().value;
    if (oldestKey !== undefined) {
      fileTargetsContentCache.delete(oldestKey);
    }
  }
  fileTargetsContentCache.set(cacheKey, rawTargets);
  return rawTargets;
}

function getVaultLookupIndex(files: VaultFileRecord[]): VaultLookupIndex {
  const cached = vaultIndexCache.get(files);
  if (cached) return cached;

  const byPathLower = new Map<string, number>();
  const byStemPathLower = new Map<string, number>();
  const byFileStemLower = new Map<string, number>();
  const byTitleLower = new Map<string, number>();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const pathLower = file.path.toLowerCase();
    const stemPathLower = stripVaultExtension(file.path).toLowerCase();
    const fileStemLower = stripVaultExtension(file.name).toLowerCase();
    const titleLower = file.title.trim().toLowerCase();

    if (!byPathLower.has(pathLower)) byPathLower.set(pathLower, i);
    if (!byStemPathLower.has(stemPathLower)) byStemPathLower.set(stemPathLower, i);
    if (!byFileStemLower.has(fileStemLower)) byFileStemLower.set(fileStemLower, i);
    if (!byTitleLower.has(titleLower)) byTitleLower.set(titleLower, i);
  }

  const index: VaultLookupIndex = {
    files,
    byPathLower,
    byStemPathLower,
    byFileStemLower,
    byTitleLower,
    outgoingByPath: new Map<string, VaultFileRecord[]>(),
    backlinksByPath: null,
  };
  vaultIndexCache.set(files, index);
  return index;
}

function resolveWithIndex(index: VaultLookupIndex, rawTarget: string): VaultFileRecord | null {
  if (!rawTarget || typeof rawTarget !== "string") return null;
  if (!isSafeVaultPath(rawTarget, { allowLeadingDotSlash: true })) return null;

  const key = normalizeLookupKey(rawTarget).replace(/^\.\//, "");
  if (!key) return null;
  const stemKey = stripVaultExtension(key).toLowerCase();

  let bestIdx = Number.POSITIVE_INFINITY;
  const consider = (idx: number | undefined) => {
    if (idx !== undefined && idx < bestIdx) {
      bestIdx = idx;
    }
  };

  consider(index.byPathLower.get(key));
  consider(index.byPathLower.get(`${key}.md`));
  consider(index.byPathLower.get(`${key}.excalidraw.md`));
  consider(index.byStemPathLower.get(stemKey));
  consider(index.byFileStemLower.get(stemKey));
  consider(index.byTitleLower.get(key));
  consider(index.byTitleLower.get(stemKey));

  return Number.isFinite(bestIdx) ? (index.files[bestIdx] ?? null) : null;
}

function getOutgoingWithIndex(
  index: VaultLookupIndex,
  sourceFile: VaultFileRecord,
): VaultFileRecord[] {
  const cached = index.outgoingByPath.get(sourceFile.path);
  if (cached) return cached;

  const rawTargets = getRawTargetsForFile(sourceFile);
  const seen = new Set<string>();
  const resolved: VaultFileRecord[] = [];
  for (const raw of rawTargets) {
    const match = resolveWithIndex(index, raw);
    if (match && match.path !== sourceFile.path && !seen.has(match.path)) {
      seen.add(match.path);
      resolved.push(match);
    }
  }
  index.outgoingByPath.set(sourceFile.path, resolved);
  return resolved;
}

/**
 * Resolves any `[[WikiLink]]`, relative `.md`/`.excalidraw.md` path, or title against files in the active vault.
 */
export function resolveVaultTarget(
  files: VaultFileRecord[],
  rawTarget: string,
): VaultFileRecord | null {
  if (!Array.isArray(files) || files.length === 0) return null;
  return resolveWithIndex(getVaultLookupIndex(files), rawTarget);
}

/**
 * Computes direct outgoing target files for a given vault file (either Markdown note or Excalidraw canvas).
 */
export function getOutgoingLinksForFile(
  files: VaultFileRecord[],
  sourceFile: VaultFileRecord,
): VaultFileRecord[] {
  if (!Array.isArray(files) || !sourceFile) return [];
  return getOutgoingWithIndex(getVaultLookupIndex(files), sourceFile);
}

/**
 * Computes all notes and canvases within the same vault that link to `targetPath`.
 */
export function getBacklinksForFile(
  files: VaultFileRecord[],
  targetPath: string,
): VaultFileRecord[] {
  if (!Array.isArray(files) || !targetPath) return [];
  const index = getVaultLookupIndex(files);

  if (!index.backlinksByPath) {
    const map = new Map<string, VaultFileRecord[]>();
    for (const file of files) {
      const outgoing = getOutgoingWithIndex(index, file);
      for (const linked of outgoing) {
        if (linked.path === file.path) continue;
        let list = map.get(linked.path);
        if (!list) {
          list = [];
          map.set(linked.path, list);
        }
        list.push(file);
      }
    }
    index.backlinksByPath = map;
  }

  return index.backlinksByPath.get(targetPath) ?? [];
}

/**
 * Builds the project-scoped interactive force-graph structure from the current vault's files only.
 */
export function buildVaultGraph(files: VaultFileRecord[]): VaultGraphData {
  if (!Array.isArray(files)) return { nodes: [], links: [] };
  const index = getVaultLookupIndex(files);
  const degreeCounts = new Map<string, number>();
  const edgeKeys = new Set<string>();
  const links: VaultGraphLink[] = [];

  for (const file of files) {
    const isCanvas = isCanvasFilePath(file.path);
    const outgoing = getOutgoingWithIndex(index, file);
    for (const target of outgoing) {
      const pairKey =
        file.path < target.path ? `${file.path}::${target.path}` : `${target.path}::${file.path}`;
      if (!edgeKeys.has(pairKey)) {
        edgeKeys.add(pairKey);
        links.push({
          source: file.path,
          target: target.path,
          kind: isCanvas || isCanvasFilePath(target.path) ? "canvas" : "wiki",
        });
        degreeCounts.set(file.path, (degreeCounts.get(file.path) ?? 0) + 1);
        degreeCounts.set(target.path, (degreeCounts.get(target.path) ?? 0) + 1);
      }
    }
  }

  const nodes: VaultGraphNode[] = files.map((file) => {
    const degree = degreeCounts.get(file.path) ?? 0;
    return {
      id: file.path,
      label: file.title,
      kind: isCanvasFilePath(file.path) ? "canvas" : "note",
      folder: file.folder,
      pinned: file.pinned,
      degree,
      val: Math.max(1.5, Math.min(8, 1.5 + degree * 1.1)),
    };
  });

  return { nodes, links };
}
