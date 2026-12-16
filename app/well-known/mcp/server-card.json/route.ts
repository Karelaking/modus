const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

export const MCP_SERVER_CARD = {
  $schema: "https://modelcontextprotocol.io/schemas/server-card/v1",
  serverInfo: {
    name: "modus-workspace",
    title: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
    version: "0.1.0",
  },
  description:
    "Client-side local-first Markdown, BlockNote, and Excalidraw workspace. All user vault files remain on the user's local filesystem.",
  documentationUrl: `${SITE_URL}/llms-full.txt`,
  homepage: SITE_URL,
  transport: {
    type: "browser-local",
  },
  capabilities: {
    resources: {
      listChanged: false,
    },
  },
  resources: [
    {
      uri: `${SITE_URL}/llms.txt`,
      name: "Threadboard Agent Overview",
      mimeType: "text/plain",
    },
    {
      uri: `${SITE_URL}/llms-full.txt`,
      name: "Threadboard Complete Markdown Documentation",
      mimeType: "text/markdown",
    },
  ],
};

export function GET() {
  return new Response(JSON.stringify(MCP_SERVER_CARD, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
      "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
    },
  });
}
