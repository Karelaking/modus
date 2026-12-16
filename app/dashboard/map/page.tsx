import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Map — Threadboard Interactive Vault Knowledge Graph",
  description:
    "Explore linked Markdown notes and Excalidraw canvases across your active project vault.",
};

export default function DashboardMapPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="map" />}>
      <VaultWorkspace routeMode="map" />
    </React.Suspense>
  );
}
