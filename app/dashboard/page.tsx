import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Dashboard — Modus Vault & Block Workspace",
  description:
    "Connect or create an Obsidian-like local Markdown vault with site-managed configuration overrides.",
};

export default function DashboardPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <VaultWorkspace routeMode="overview" />
    </React.Suspense>
  );
}
