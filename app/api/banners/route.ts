import { access, readdir } from "node:fs/promises";
import path from "node:path";

const BANNERS_ROOT = path.join(process.cwd(), "public", "banners");
const BANNER_THUMBS_ROOT = path.join(process.cwd(), "public", "banner-thumbs");
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"]);
const UNSAFE_SEGMENT_RE = /[<>:"\\|?*\u0000-\u001f\u007f]/;

export interface BannerAsset {
  id: string;
  url: string;
  thumbUrl: string;
  label: string;
  group: string;
}

async function resolveThumbUrl(nextParts: string[], fallbackUrl: string): Promise<string> {
  const thumbParts = [...nextParts];
  const lastIndex = thumbParts.length - 1;
  thumbParts[lastIndex] = thumbParts[lastIndex].replace(/\.[^.]+$/, ".webp");
  try {
    await access(path.join(BANNER_THUMBS_ROOT, ...thumbParts));
    return `/banner-thumbs/${thumbParts.map((part) => encodeURIComponent(part)).join("/")}`;
  } catch {
    return fallbackUrl;
  }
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
    const url = `/banners/${nextParts.map((part) => encodeURIComponent(part)).join("/")}`;
    const thumbUrl = await resolveThumbUrl(nextParts, url);
    const group = relParts.length > 0 ? formatHumanLabel(relParts.join(" / ")) : "Gallery";
    out.push({
      id: relPath,
      url,
      thumbUrl,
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
        "Cache-Control": isDev ? "no-store" : "public, max-age=300, stale-while-revalidate=3600",
      },
    },
  );
}
