import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("max");

  const lastModified = new Date("2026-12-06T00:00:00.000Z");

  return [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/home`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/library`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/canvas`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/map`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];
}
