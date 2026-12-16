const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const AGENT_CARD = {
  name: "Threadboard",
  description:
    "Local-first workspace unifying plain Markdown (.md) files, modular Notion-style blocks, Excalidraw spatial canvases, and an interactive vault knowledge graph.",
  url: SITE_URL,
  version: "0.1.0",
  documentationUrl: `${SITE_URL}/llms-full.txt`,
  provider: {
    organization: "Karelaking",
    url: "https://github.com/Karelaking/modus",
  },
  capabilities: {
    streaming: false,
    pushNotifications: false,
    stateTransitionHistory: false,
  },
  defaultInputModes: ["text/markdown", "text/plain", "application/json"],
  defaultOutputModes: ["text/markdown", "text/html", "application/json"],
  skills: [
    {
      id: "local-markdown-vault",
      name: "Local Markdown Vault",
      description:
        "Manage portable .md files, YAML frontmatter, checklists, and [[WikiLinks]] stored directly in a user-selected local directory.",
      tags: ["markdown", "local-first", "obsidian-compatible"],
    },
    {
      id: "modular-block-editing",
      name: "Modular Block Editing",
      description:
        "Edit structured Notion-style blocks, tables, and checklists synchronized with plain Markdown.",
      tags: ["blocknote", "blocks", "outliner"],
    },
    {
      id: "spatial-infinite-canvas",
      name: "Spatial Infinite Canvas",
      description:
        "Sketch diagrams and storyboards in Excalidraw stored inside Markdown with bidirectional modus://vault/ note links.",
      tags: ["excalidraw", "canvas", "diagrams"],
    },
    {
      id: "vault-knowledge-graph",
      name: "Vault Knowledge Graph",
      description:
        "Visualize and navigate connections between Markdown notes and canvas boards via a 2D force-directed graph.",
      tags: ["knowledge-graph", "wikilinks"],
    },
  ],
};

export function GET() {
  return new Response(JSON.stringify(AGENT_CARD, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
      "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
    },
  });
}
