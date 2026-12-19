import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const destinations = [path.join(root, "public", "landing.html")];

function isLandingHtml(content) {
  return (
    content.includes('id="use-cases"') ||
    content.includes("Threadboard — Plain Markdown") ||
    (content.includes("<title>Threadboard") && content.includes('id="how-it-works"'))
  );
}

async function findLandingHtml() {
  const candidates = [
    path.join(root, ".next", "server", "app", "index.html"),
    path.join(root, ".next", "server", "app", "page.html"),
    path.join(root, ".next", "server", "pages", "index.html"),
    path.join(root, ".next", "server", "app", "index.body"),
    // Vercel's Next adapter may move prerendered output before this script runs.
    path.join(root, ".vercel", "output", "static", "index.html"),
    path.join(root, ".vercel", "output", "static", "landing.html"),
  ];

  const seen = new Set();
  for (const candidate of candidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    try {
      const content = await readFile(candidate, "utf8");
      if (isLandingHtml(content)) return { path: candidate, content };
    } catch {
      // continue
    }
  }

  const searchRoots = [
    path.join(root, ".next", "server", "app"),
    path.join(root, ".next", "server", "pages"),
    path.join(root, ".next"),
    path.join(root, ".vercel", "output"),
  ];
  const matches = [];

  async function walk(dir) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile() && /\.html?$/.test(entry.name)) matches.push(full);
    }
  }

  for (const searchRoot of searchRoots) await walk(searchRoot);
  matches.sort((a, b) => a.length - b.length);

  for (const candidate of matches) {
    try {
      const content = await readFile(candidate, "utf8");
      if (isLandingHtml(content)) return { path: candidate, content };
    } catch {
      // continue
    }
  }

  // Fallback: reuse a previously generated landing copy if build output moved.
  const existing = path.join(root, "public", "landing.html");
  try {
    const content = await readFile(existing, "utf8");
    if (isLandingHtml(content)) {
      console.warn(
        `Using existing ${path.relative(root, existing)}; landing source not found in build output.`,
      );
      return { path: existing, content, reused: true };
    }
  } catch {
    // continue
  }

  // Last resort: Vercel static root index is the landing page.
  const vercelRootIndex = path.join(root, ".vercel", "output", "static", "index.html");
  try {
    const content = await readFile(vercelRootIndex, "utf8");
    if (content.includes("<!DOCTYPE html") || content.includes("<html")) {
      return { path: vercelRootIndex, content };
    }
  } catch {
    // continue
  }

  throw new Error(
    `Could not find landing HTML. Checked: ${[
      ...candidates,
      ...searchRoots.map((d) => `${path.relative(root, d)}/**/*.html`),
      existing,
      vercelRootIndex,
    ].join(", ")}. Found HTML files: ${
      matches
        .map((m) => path.relative(root, m))
        .slice(0, 30)
        .join(", ") || "(none)"
    }`,
  );
}

const source = await findLandingHtml();
let html = source.content;

// Keep structured data for search engines, but drop every Next.js runtime,
// flight payload, and prefetch script from the static landing copy.
html = html.replace(/<script(?![^>]*type="application\/ld\+json")[^>]*>[\s\S]*?<\/script>/gi, "");
html = html.replace(/<link[^>]+rel="preload"[^>]+as="script"[^>]*>/gi, "");

const stylesheetPattern = /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/gi;
const stylesheets = [...html.matchAll(stylesheetPattern)];
for (const [tag, href] of stylesheets) {
  if (!href.startsWith("/_next/")) continue;
  const cssPath = path.join(root, ".next", href.slice("/_next/".length));
  const css = (await readFile(cssPath, "utf8")).replace(
    /url\((?:\.\.\/)?\/?media\//g,
    "url(/_next/static/media/",
  );
  html = html.replace(tag, `<style>${css}</style>`);
}

// Landing has no client components, so the generated copy is a plain document.
html = html.replace(/\s+data-precedence="next"/g, "");

// Also place the static copy where Vercel's static output expects it, in case
// the Next adapter has already moved prerendered files.
if (process.env.VERCEL) {
  destinations.push(path.join(root, ".vercel", "output", "static", "landing.html"));
}

for (const destination of destinations) {
  try {
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, html, "utf8");
    console.log(`Wrote ${path.relative(root, destination)} (${html.length} bytes)`);
  } catch (error) {
    // Non-fatal for optional Vercel output locations.
    if (destination.endsWith(path.join("public", "landing.html"))) throw error;
    console.warn(`Skipped ${path.relative(root, destination)}: ${error.message}`);
  }
}

console.log(`Source: ${path.relative(root, source.path)}`);
