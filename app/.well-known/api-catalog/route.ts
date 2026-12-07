const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const API_CATALOG = {
  linkset: [
    {
      anchor: SITE_URL,
      "service-desc": [
        {
          href: `${SITE_URL}/.well-known/agent-card.json`,
          type: "application/json",
        },
      ],
      "service-doc": [
        {
          href: `${SITE_URL}/llms-full.txt`,
          type: "text/markdown",
        },
        {
          href: `${SITE_URL}/llms.txt`,
          type: "text/plain",
        },
      ],
      status: [
        {
          href: `${SITE_URL}/sitemap.xml`,
          type: "application/xml",
        },
      ],
      "mcp-server-card": [
        {
          href: `${SITE_URL}/.well-known/mcp/server-card.json`,
          type: "application/json",
        },
      ],
    },
  ],
};

export function GET() {
  return new Response(JSON.stringify(API_CATALOG, null, 2), {
    headers: {
      "Content-Type": "application/linkset+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
      "Content-Signal": "search=yes, ai-input=yes, ai-train=no",
    },
  });
}
