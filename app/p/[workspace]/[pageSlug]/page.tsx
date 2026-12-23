import * as React from "react";
import type { Metadata } from "next";

import { VaultWorkspaceSkeleton } from "@/components/vault/vault-skeleton";
import { VaultWorkspace } from "@/components/vault/vault-workspace";
import {
  decodeRouteSegment,
  extractPageTitleFromSlug,
  formatWorkspaceLabelFromSlug,
} from "@/lib/modus-routes";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workspace: string; pageSlug: string }>;
}): Promise<Metadata> {
  const { workspace, pageSlug } = await params;
  const pageTitle = extractPageTitleFromSlug(pageSlug);
  const workspaceLabel = formatWorkspaceLabelFromSlug(workspace);
  const canonicalPath = `/p/${encodeURIComponent(decodeRouteSegment(workspace))}/${encodeURIComponent(decodeRouteSegment(pageSlug))}`;
  const description = `Edit “${pageTitle}” in your local ${workspaceLabel} Markdown vault with Notion-style blocks, live outline, and portable frontmatter.`;
  const socialTitle = `${pageTitle} | Threadboard`;

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: false,
      follow: true,
      nocache: true,
      googleBot: {
        index: false,
        follow: true,
        noimageindex: true,
      },
    },
    openGraph: {
      type: "article",
      url: canonicalPath,
      siteName: "Threadboard",
      title: socialTitle,
      description,
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: "Threadboard local Markdown workspace",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
  };
}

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
