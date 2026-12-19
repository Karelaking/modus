import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, ".next", "server", "app", "index.html");
const destination = path.join(root, "public", "landing.html");

let html = await readFile(source, "utf8");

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

await writeFile(destination, html, "utf8");
console.log(`Wrote ${path.relative(root, destination)} (${html.length} bytes)`);
