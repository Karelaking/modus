import { readdir } from "node:fs/promises";
import path from "node:path";

const BANNERS_ROOT = path.join(process.cwd(), "public", "banners");
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"]);
const UNSAFE_SEGMENT_RE = /[<>:"\\|?*\u0000-\u001f\u007f]/;

export interface BannerAsset {
  id: string;
  url: string;
  label: string;
  group: string;
}

function formatHumanLabel(raw: string): string {
  const cleaned = raw
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Banner";
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function isSafeSegment(segment: string): boolean {
  if (!segment || segment === "." || segment === ".." || segment.startsWith(".")) {
    return false;
  }
  return !UNSAFE_SEGMENT_RE.test(segment);
}

async function scanBannerDirectory(
  dirPath: string,
  relParts: string[],
  out: BannerAsset[],
): Promise<void> {
  let entries;
  try {
    entries = await readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const name = entry.name;
    if (!isSafeSegment(name) || entry.isSymbolicLink()) continue;

    const fullPath = path.join(dirPath, name);
    const nextParts = [...relParts, name];

    if (entry.isDirectory()) {
      await scanBannerDirectory(fullPath, nextParts, out);
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const relPath = nextParts.join("/");
    const group = relParts.length > 0 ? formatHumanLabel(relParts.join(" / ")) : "Gallery";
    out.push({
      id: relPath,
      url: `/banners/${nextParts.map((part) => encodeURIComponent(part)).join("/")}`,
      label: formatHumanLabel(name),
      group,
    });
  }
}

export async function GET() {
  const banners: BannerAsset[] = [];
  await scanBannerDirectory(BANNERS_ROOT, [], banners);

  banners.sort((a, b) => {
    if (a.group !== b.group) {
      if (a.group === "Gallery") return -1;
      if (b.group === "Gallery") return 1;
      return a.group.localeCompare(b.group, undefined, { numeric: true, sensitivity: "base" });
    }
    return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" });
  });

  const isDev = process.env.NODE_ENV !== "production";
  return Response.json(
    { banners },
    {
      headers: {
        "Cache-Control": isDev
          ? "no-store"
          : "public, max-age=60, stale-while-revalidate=300",
      },
    },
  );
}
