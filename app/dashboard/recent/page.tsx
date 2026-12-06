import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Library — Modus Notion-Style Block Editor",
  description:
    "Browse recent, favorite, and private Markdown pages and edit blocks in the Modus workspace.",
};

export default function DashboardRecentPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="library" />}>
      <VaultWorkspace routeMode="recent" />
    </React.Suspense>
  );
}
