import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Home — Threadboard Vault & Block Workspace",
  description:
    "Connect or organize your local Markdown vault with Notion-style pages and block editing.",
};

export default function DashboardPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="home" />}>
      <VaultWorkspace routeMode="overview" />
    </React.Suspense>
  );
}
