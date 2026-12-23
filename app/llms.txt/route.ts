const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const LLMS_TXT = `# Threadboard

> A calm, portable local-first workspace unifying plain Markdown (.md) files, modular Notion-style blocks, spatial Excalidraw sketching, and an interactive vault knowledge graph.

Threadboard runs locally in the browser against user-owned folders via the File System Access API (with IndexedDB handle persistence and zero proprietary cloud lock-in). Every note stays standard Markdown on disk, while canvases embed Excalidraw JSON seamlessly inside portable Markdown files.

## Core Pages

- [Landing & Overview](${SITE_URL}/): Product overview, live 3-surface workflow showcase, architecture, audience workflows, and FAQ.
- [Vault Home](${SITE_URL}/home): Connect or switch local Markdown vaults and edit notes in modular BlockNote or split Markdown view.
- [Library & Recent Files](${SITE_URL}/library): Browse recent, favorite, and private Markdown pages across the active vault.
- [Infinite Canvas](${SITE_URL}/canvas): Freehand Excalidraw spatial boards stored as portable Markdown with bidirectional \`modus://vault/\` links.
- [Knowledge Graph Map](${SITE_URL}/map): Interactive 2D force-directed graph of \`[[WikiLinks]]\`, notes, and canvases in the active vault.

## Architecture & File Conventions

- **Standard Markdown**: Notes are stored as plain \`.md\` files with optional YAML frontmatter and \`[[WikiLinks]]\`.
- **Vault Metadata**: Workspace settings and graph/canvas metadata live in \`.modus/config.json\` and \`.modus/map.json\` inside the user's selected folder.
- **Bidirectional Canvas Links**: Excalidraw elements support \`modus://vault/<relative-path>\` links to jump straight to linked notes or canvases.

## Machine-Readable Discovery

- [Full Markdown Documentation](${SITE_URL}/llms-full.txt): Complete architecture, route guide, and data model in Markdown.
- [XML Sitemap](${SITE_URL}/sitemap.xml): Canonical routes for indexing.
- [API Catalog (RFC 9727)](${SITE_URL}/.well-known/api-catalog): Linkset index of discovery and documentation endpoints.
- [Agent Card (A2A)](${SITE_URL}/.well-known/agent-card.json): Structured capability descriptor for AI agents.
- [MCP Server Card](${SITE_URL}/.well-known/mcp/server-card.json): Model Context Protocol capability metadata.
`;

export function GET() {
  return new Response(LLMS_TXT, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
      "X-Robots-Tag": "index, follow",
    },
  });
}
