import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "Home — Local Markdown Vault & Block Workspace",
  description:
    "Connect or organize your local Markdown vault with Notion-style pages, block editing, and portable frontmatter.",
  alternates: {
    canonical: "/dashboard",
  },
  openGraph: {
    type: "website",
    url: "/dashboard",
    siteName: "Threadboard",
    title: "Home — Local Markdown Vault & Block Workspace | Threadboard",
    description:
      "Connect or organize your local Markdown vault with Notion-style pages, block editing, and portable frontmatter.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Threadboard workspace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Home — Local Markdown Vault & Block Workspace | Threadboard",
    description:
      "Connect or organize your local Markdown vault with Notion-style pages and block editing.",
  },
};

export default function DashboardPage() {
  return (
    <React.Suspense fallback={<VaultWorkspaceSkeleton mode="home" />}>
      <VaultWorkspace routeMode="overview" />
    </React.Suspense>
  );
}
