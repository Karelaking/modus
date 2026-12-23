import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Canvas — Infinite Excalidraw Workspace",
  description:
    "Sketch freely on Excalidraw infinite canvases stored in Markdown and linked bidirectionally across your Threadboard vault.",
  alternates: {
    canonical: "/dashboard/canvas",
  },
  openGraph: {
    type: "website",
    url: "/dashboard/canvas",
    siteName: "Threadboard",
    title: "Canvas — Infinite Excalidraw Workspace | Threadboard",
    description:
      "Sketch freely on Excalidraw infinite canvases stored in Markdown and linked bidirectionally across your Threadboard vault.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Threadboard canvas" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Canvas — Infinite Excalidraw Workspace | Threadboard",
    description:
      "Sketch freely on Excalidraw infinite canvases stored in portable Markdown.",
  },
};

export default function DashboardCanvasPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="canvas" />}>
      <VaultWorkspace routeMode="canvas" />
    </React.Suspense>
  );
}
