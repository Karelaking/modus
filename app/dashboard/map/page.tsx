import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Map — Interactive Vault Knowledge Graph",
  description:
    "Explore linked Markdown notes and Excalidraw canvases across your active local Threadboard vault.",
  alternates: {
    canonical: "/dashboard/map",
  },
  openGraph: {
    type: "website",
    url: "/dashboard/map",
    siteName: "Threadboard",
    title: "Map — Interactive Vault Knowledge Graph | Threadboard",
    description:
      "Explore linked Markdown notes and Excalidraw canvases across your active local Threadboard vault.",
    images: [
      { url: "/opengraph-image", width: 1200, height: 630, alt: "Threadboard knowledge graph" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Map — Interactive Vault Knowledge Graph | Threadboard",
    description: "Explore linked Markdown notes and canvases across your active vault.",
  },
};

export default function DashboardMapPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="map" />}>
      <VaultWorkspace routeMode="map" />
    </React.Suspense>
  );
}
