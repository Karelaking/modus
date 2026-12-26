import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const isTauriBuild = process.env.BUILD_TARGET === "tauri";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} 'wasm-unsafe-eval' blob: https://vercel.live`,
  "style-src 'self' 'unsafe-inline' https://vercel.live",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com https://esm.sh https://vercel.live https://assets.vercel.com",
  `connect-src 'self' https://esm.sh https://unpkg.com https://vercel.live wss://ws-us3.pusher.com${isDev ? " ws: wss:" : ""}`,
  "frame-src 'self' https://vercel.live https://www.youtube-nocookie.com https://www.youtube.com https://maps.google.com https://www.google.com https://excalidraw.com https://app.excalidraw.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const AGENT_DISCOVERY_LINKS = [
  '</llms.txt>; rel="llms-txt"; type="text/plain"',
  '</llms-full.txt>; rel="alternate"; type="text/markdown"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/agent-card.json>; rel="agent-card"; type="application/json"',
  '</.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"',
].join(", ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.2.196"],
  ...(isTauriBuild
    ? {
        output: "export" as const,
        trailingSlash: true,
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
        outputFileTracingIncludes: {
          "/api/banners": ["./public/banners/**/*", "./public/banner-thumbs/**/*"],
        },
      }),
  poweredByHeader: false,
  compress: true,
  images: {
    unoptimized: isTauriBuild,
    qualities: [75, 90],
  },
  experimental: {
    optimizePackageImports: [
      "@pikaicons/core-free",
      "@pikaicons/react",
      "@base-ui/react",
      "date-fns",
      "recharts",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(isTauriBuild
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "X-Frame-Options", value: "SAMEORIGIN" },
                { key: "X-DNS-Prefetch-Control", value: "on" },
                {
                  key: "Permissions-Policy",
                  value: "camera=(self), microphone=(), geolocation=()",
                },
                { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
                { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
                { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
                { key: "Origin-Agent-Cluster", value: "?1" },
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
                { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
              ],
            },
            {
              source: "/",
              headers: [
                { key: "Link", value: AGENT_DISCOVERY_LINKS },
                { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
              ],
            },
            {
              source: "/home",
              headers: [
                { key: "Link", value: AGENT_DISCOVERY_LINKS },
                { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
              ],
            },
            {
              source: "/library",
              headers: [
                { key: "Link", value: AGENT_DISCOVERY_LINKS },
                { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
              ],
            },
            {
              source: "/canvas",
              headers: [
                { key: "Link", value: AGENT_DISCOVERY_LINKS },
                { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
              ],
            },
            {
              source: "/map",
              headers: [
                { key: "Link", value: AGENT_DISCOVERY_LINKS },
                { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
              ],
            },
            {
              source: "/p/:path*",
              headers: [{ key: "X-Robots-Tag", value: "noindex, follow, noarchive" }],
            },
            {
              source: "/:path*.svg",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
            {
              source: "/banners/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
            {
              source: "/banner-thumbs/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
            },
          ];
        },
        async rewrites() {
          return {
            beforeFiles: [
              {
                source: "/.well-known/:path*",
                destination: "/well-known/:path*",
              },
              {
                source: "/",
                has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
                missing: [{ type: "header", key: "accept", value: ".*text/html.*" }],
                destination: "/llms-full.txt",
              },
            ],
          };
        },
      }),
};

export default nextConfig;
