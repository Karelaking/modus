import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SKIP_SUFFIX = ".tauri-skip";

// Server-only, SEO/agent-discovery, and dynamic routes that cannot run under `output: "export"`.
// Individual files (not directories) are renamed temporarily so Windows watchers never trigger EPERM,
// and restored unconditionally in `finally`.
const PARKED_TARGETS = [
  "app/api",
  "app/p",
  "app/well-known",
  "app/llms.txt",
  "app/llms-full.txt",
  "app/robots.ts",
  "app/sitemap.ts",
  "app/opengraph-image.tsx",
];

function collectFiles(targetPath, out) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    out.push(targetPath);
    return;
  }
  if (!stat.isDirectory()) return;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    collectFiles(path.join(targetPath, entry.name), out);
  }
}

function parkRoutes() {
  const files = [];
  for (const rel of PARKED_TARGETS) {
    collectFiles(path.join(ROOT, rel), files);
  }

  const parked = [];
  for (const src of files) {
    const base = path.basename(src);
    if (base.endsWith(SKIP_SUFFIX)) continue;
    const dst = path.join(path.dirname(src), `_${base}${SKIP_SUFFIX}`);
    fs.renameSync(src, dst);
    parked.push({ src, dst });
  }
  return parked;
}

function restoreRoutes(parked) {
  for (let i = parked.length - 1; i >= 0; i--) {
    const { src, dst } = parked[i];
    if (fs.existsSync(dst)) {
      fs.renameSync(dst, src);
    }
  }
}

function mirrorNextSegmentFiles(outDir) {
  if (!fs.existsSync(outDir)) return 0;
  let copied = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith("__next.")) {
        for (const child of fs.readdirSync(full, { withFileTypes: true })) {
          if (child.isFile() && child.name.endsWith(".txt")) {
            const src = path.join(full, child.name);
            const dst = path.join(dir, `${entry.name}.${child.name}`);
            if (!fs.existsSync(dst)) {
              fs.copyFileSync(src, dst);
              copied++;
            }
          }
        }
      }
      walk(full);
    }
  };
  walk(outDir);
  return copied;
}

let parked = [];
let patchedFiles = [];
let restored = false;

const cleanup = () => {
  if (restored) return;
  restored = true;
  for (let i = patchedFiles.length - 1; i >= 0; i--) {
    const { filePath, original } = patchedFiles[i];
    if (fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, original);
    }
  }
  restoreRoutes(parked);
};

process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

try {
  // Regenerate static banner manifest recursively so grouped cover galleries work inside Tauri offline
  const bannersDir = path.join(ROOT, "public", "banners");
  const bannerThumbsDir = path.join(ROOT, "public", "banner-thumbs");
  if (fs.existsSync(bannersDir)) {
    const exts = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"]);
    const toLabel = (raw) =>
      raw
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase()) || "Banner";
    const banners = [];
    const scanBanners = (dirPath, relParts) => {
      for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
        const fullPath = path.join(dirPath, entry.name);
        const nextParts = [...relParts, entry.name];
        if (entry.isDirectory()) {
          scanBanners(fullPath, nextParts);
          continue;
        }
        if (!entry.isFile() || !exts.has(path.extname(entry.name).toLowerCase())) continue;
        const url = `/banners/${nextParts.map((part) => encodeURIComponent(part)).join("/")}`;
        const thumbParts = [...nextParts];
        thumbParts[thumbParts.length - 1] = thumbParts[thumbParts.length - 1].replace(
          /\.[^.]+$/,
          ".webp",
        );
        const thumbUrl = fs.existsSync(path.join(bannerThumbsDir, ...thumbParts))
          ? `/banner-thumbs/${thumbParts.map((part) => encodeURIComponent(part)).join("/")}`
          : url;
        banners.push({
          id: nextParts.join("/"),
          url,
          thumbUrl,
          label: toLabel(entry.name),
          group: relParts.length > 0 ? toLabel(relParts.join(" / ")) : "Gallery",
        });
      }
    };
    scanBanners(bannersDir, []);
    banners.sort((a, b) => {
      if (a.group !== b.group) {
        if (a.group === "Gallery") return -1;
        if (b.group === "Gallery") return 1;
        return a.group.localeCompare(b.group, undefined, { numeric: true, sensitivity: "base" });
      }
      return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" });
    });
    const outFile = path.join(ROOT, "public", "banners-manifest.json");
    fs.writeFileSync(outFile, JSON.stringify({ banners }, null, 2));
  }

  parked = parkRoutes();

  // Replace the web marketing landing page with the onboarding/workspace entry route
  // so Tauri desktop & mobile bundles start directly in the app and omit landing assets.
  const rootPagePath = path.join(ROOT, "app", "page.tsx");
  if (fs.existsSync(rootPagePath)) {
    const original = fs.readFileSync(rootPagePath, "utf8");
    const appEntryPage = `import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Threadboard — Local Markdown Vault & Block Workspace",
  description:
    "Connect or organize your local Markdown vault with Notion-style pages, block editing, and portable frontmatter.",
};

export default function AppEntryPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="home" />}>
      <VaultWorkspace routeMode="overview" />
    </React.Suspense>
  );
}
`;
    patchedFiles.push({ filePath: rootPagePath, original });
    fs.writeFileSync(rootPagePath, appEntryPage);
  }

  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const result = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: ROOT,
    stdio: "inherit",
    env: {
      ...process.env,
      BUILD_TARGET: "tauri",
      NEXT_PUBLIC_BUILD_TARGET: "tauri",
    },
  });

  if (result.status === 0) {
    // Next.js 16.5 static export writes `__next.<seg>/__PAGE__.txt` while its client router
    // requests `__next.<seg>.__PAGE__.txt`. In Tauri, missing files fall back to index.html (200),
    // which breaks client-side RSC navigation unless the dotted sibling files exist.
    const mirrored = mirrorNextSegmentFiles(path.join(ROOT, "out"));
    if (mirrored > 0) {
      console.log(`[build-tauri] Mirrored ${mirrored} Next.js RSC segment files.`);
    }
  }

  cleanup();
  process.exit(result.status ?? 1);
} catch (error) {
  cleanup();
  console.error("[build-tauri] Failed:", error);
  process.exit(1);
}
