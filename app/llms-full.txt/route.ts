const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const LLMS_FULL_MD = `# Threadboard — Complete Architecture & Agent Reference

> Write in plain Markdown. Think on an infinite canvas.

Threadboard is an open-source, local-first knowledge workspace built with Next.js, BlockNote, Excalidraw, and \`react-force-graph-2d\`. It unifies plain \`.md\` files on disk, modular Notion-style block editing, spatial sketching, and bidirectional \`[[WikiLinks]]\` without proprietary cloud lock-in.

## Application Routes

| Route | Purpose |
| --- | --- |
| \`/\` | Public landing page with interactive 3-surface workflow showcase, architecture overview, use cases, and FAQ. |
| \`/home\` | Vault home & BlockNote / split Markdown editor. |
| \`/library\` | Library view filtering recent, favorite, and private notes. |
| \`/canvas\` | Excalidraw infinite canvas editor backed by portable Markdown files. |
| \`/map\` | Interactive 2D knowledge graph visualizing notes, canvases, and \`[[WikiLinks]]\`. |

## Data Ownership & Portability

1. **Local Vault Storage**: Users grant folder access via the browser File System Access API. Files are read from and written directly to the local filesystem as standard \`.md\` files.
2. **Managed Configuration**: Vault preferences and hierarchy metadata are stored inside \`.modus/config.json\` and \`.modus/map.json\` within the vault directory.
3. **Structured Blocks & Raw Markdown**: BlockNote edits serialize cleanly back to standard Markdown (headings, checklists, code blocks, quotes, tables, YAML frontmatter).
4. **Infinite Canvas in Markdown**: Canvas files store an \`excalidraw-json\` fenced payload alongside Markdown metadata, enabling Git-friendly versioning and bidirectional \`modus://vault/<path>\` element links.

## Intended Audiences

- **Students**: Lecture notes, \`[[WikiLinks]]\`, assignment tables, and exam concept maps.
- **Families**: Shared checklists, meal & budget trackers, and home planning boards.
- **Scriptwriters**: Character sheets, scene drafts, and spatial beat/story boards.
- **Personal Trackers**: Daily Markdown logs with frontmatter metrics synced via Git, iCloud, or local drive.

## Discovery Endpoints

- \`${SITE_URL}/llms.txt\` — Concise LLM index
- \`${SITE_URL}/llms-full.txt\` — Full Markdown documentation
- \`${SITE_URL}/sitemap.xml\` — XML sitemap
- \`${SITE_URL}/robots.txt\` — Crawler directives
- \`${SITE_URL}/.well-known/api-catalog\` — RFC 9727 API catalog linkset
- \`${SITE_URL}/.well-known/agent-card.json\` — A2A agent card descriptor
- \`${SITE_URL}/.well-known/mcp/server-card.json\` — MCP server card descriptor
- Source repository: https://github.com/Karelaking/modus
`;

const TOKEN_ESTIMATE = String(Math.ceil(LLMS_FULL_MD.length / 4));

export function GET() {
  return new Response(LLMS_FULL_MD, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Markdown-Tokens": TOKEN_ESTIMATE,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
      "X-Robots-Tag": "index, follow",
    },
  });
}
