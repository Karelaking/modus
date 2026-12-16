import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Canvas — Threadboard Excalidraw Infinite Workspace",
  description:
    "Sketch freely on Excalidraw infinite canvases stored in Markdown and linked bidirectionally across your Threadboard vault.",
};

export default function DashboardCanvasPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="canvas" />}>
      <VaultWorkspace routeMode="canvas" />
    </React.Suspense>
  );
}
