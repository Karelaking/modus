import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Recent & Files — Modus Notion-Style Block Editor",
  description:
    "Manage recent Markdown files, organize folders, and rearrange blocks in the Notion-like editor.",
};

export default function DashboardRecentPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading recent files...
        </div>
      }
    >
      <VaultWorkspace routeMode="recent" />
    </React.Suspense>
  );
}
