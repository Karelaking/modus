import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Page — Threadboard Vault & Block Workspace",
  description:
    "Edit your local Markdown page with Notion-style blocks, live outline, and portable frontmatter.",
};

async function VaultPageRoute({
  params,
}: {
  params: Promise<{ workspace: string; pageSlug: string }>;
}) {
  const { workspace, pageSlug } = await params;
  return (
    <VaultWorkspace
      routeMode="overview"
      routeWorkspaceSlug={workspace}
      routePageSlug={pageSlug}
    />
  );
}

export default function NotionStylePage({
  params,
}: {
  params: Promise<{ workspace: string; pageSlug: string }>;
}) {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="home" />}>
      <VaultPageRoute params={params} />
    </React.Suspense>
  );
}
