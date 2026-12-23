import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Library — Recent & Favorite Markdown Pages",
  description:
    "Browse recent, favorite, and private Markdown pages and edit blocks in your local Threadboard workspace.",
  alternates: {
    canonical: "/dashboard/recent",
  },
  openGraph: {
    type: "website",
    url: "/dashboard/recent",
    siteName: "Threadboard",
    title: "Library — Recent & Favorite Markdown Pages | Threadboard",
    description:
      "Browse recent, favorite, and private Markdown pages and edit blocks in your local Threadboard workspace.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Threadboard library" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Library — Recent & Favorite Markdown Pages | Threadboard",
    description:
      "Browse recent, favorite, and private Markdown pages across your local vault.",
  },
};

export default function DashboardRecentPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="library" />}>
      <VaultWorkspace routeMode="recent" />
    </React.Suspense>
  );
}
