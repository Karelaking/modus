"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  DatabaseIcon,
  File02Icon,
  LayerThreeIcon,
  LinkChainHorizontalIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { PageIconView } from "@/components/vault/page-customization";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import { isDatabaseFilePath } from "@/lib/modus-db";
import { splitMarkdownFrontmatter } from "@/lib/modus-page-style";
import { getVisiblePageTitle } from "@/lib/modus-routes";
import type { VaultFileRecord } from "@/lib/modus-vault";
import { cn } from "cn";

interface LinkedPagesPanelProps {
  outgoingLinks: readonly VaultFileRecord[];
  backlinks: readonly VaultFileRecord[];
  locked?: boolean;
  onOpenPage: (path: string) => void;
  onOpenLinkDialog?: () => void;
}

/**
 * Extracts a short, plain-text preview line from a note body, skipping frontmatter,
 * fenced blocks (charts, databases, code), and leading Markdown headings.
 */
function getNoteExcerpt(content: string): string {
  const { body } = splitMarkdownFrontmatter(content);
  const lines = body.split(/\r?\n/);
  let inFence = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !line) continue;
    if (/^#{1,6}\s+/.test(line)) continue;
    if (/^[-*+]\s*\[[ xX]\]\s*$/.test(line)) continue;

    const cleaned = line
      .replace(/^[-*+]\s*(\[[ xX]\]\s*)?/, "")
      .replace(/^>\s*/, "")
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) =>
        (alias ?? target).trim(),
      )
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_`~]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length > 0) {
      return cleaned.length > 88 ? `${cleaned.slice(0, 87).trimEnd()}…` : cleaned;
    }
  }

  return "";
}

function LinkedPageCard({
  file,
  direction,
  onOpen,
}: {
  file: VaultFileRecord;
  direction: "out" | "in";
  onOpen: (path: string) => void;
}) {
  const isCanvas = isCanvasFilePath(file.path);
  const isDb = isDatabaseFilePath(file.path);
  const title = getVisiblePageTitle(file.title) || "Untitled";
  const metaParts: string[] = [file.folder || "Vault root"];
  if (isCanvas) {
    metaParts.push("Canvas");
  } else if (isDb) {
    metaParts.push("Database");
  } else if (file.wordCount > 0) {
    metaParts.push(`${file.wordCount} ${file.wordCount === 1 ? "word" : "words"}`);
  }

  const excerpt = React.useMemo(
    () => (!isCanvas && !isDb ? getNoteExcerpt(file.content) : ""),
    [file.content, isCanvas, isDb],
  );

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(file.path)}
        className={cn(
          "group/link flex min-h-14 w-full cursor-pointer items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple focus-visible:outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-15",
          direction === "out"
            ? "border-border/85 bg-card hover:border-brand-purple/45 hover:bg-surface/60"
            : "border-border/70 bg-surface/35 hover:border-brand-purple/40 hover:bg-card",
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border",
              isCanvas
                ? "border-brand-purple/25 bg-brand-purple-soft text-brand-purple"
                : direction === "out"
                  ? "border-border/80 bg-surface/70 text-brand-purple"
                  : "border-border/70 bg-card text-muted-foreground",
            )}
          >
            {file.icon ? (
              <PageIconView
                icon={file.icon}
                className="text-[15px] leading-none"
                imageClassName="size-4.5 rounded-sm object-cover"
              />
            ) : (
              <PikaIcon
                icon={isCanvas ? LayerThreeIcon : isDb ? DatabaseIcon : File02Icon}
                className="size-4"
                aria-hidden="true"
              />
            )}
          </span>

          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[13px] font-medium text-foreground transition-colors group-hover/link:text-brand-purple motion-reduce:transition-none">
              {title}
            </span>
            {excerpt && (
              <span className="line-clamp-1 text-xs text-muted-foreground text-pretty">
                {excerpt}
              </span>
            )}
            <span className="truncate font-mono text-[10.5px] text-muted-foreground/80">
              {metaParts.join(" · ")}
            </span>
          </div>
        </div>

        <PikaIcon
          icon={ArrowRightIcon}
          className="mt-1 size-3.5 shrink-0 text-muted-foreground/55 transition-[translate,color] duration-200 group-hover/link:translate-x-0.5 group-hover/link:text-brand-purple motion-reduce:transition-none"
          aria-hidden="true"
        />
      </button>
    </li>
  );
}

/**
 * Calm, Notion-style Linked Pages & Backlinks footer rendered below note blocks.
 * Zero rounded pills, keyboard accessible, and reads directly from the vault graph index.
 */
export function LinkedPagesPanel({
  outgoingLinks,
  backlinks,
  locked = false,
  onOpenPage,
  onOpenLinkDialog,
}: LinkedPagesPanelProps) {
  const totalCount = outgoingLinks.length + backlinks.length;
  const summaryParts: string[] = [];
  if (outgoingLinks.length > 0) {
    summaryParts.push(`${outgoingLinks.length} outgoing`);
  }
  if (backlinks.length > 0) {
    summaryParts.push(`${backlinks.length} ${backlinks.length === 1 ? "backlink" : "backlinks"}`);
  }

  return (
    <section
      aria-labelledby="linked-pages-heading"
      className="mt-10 border-t border-border/70 px-3 pt-6 pb-10 sm:px-4"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PikaIcon
            icon={LinkChainHorizontalIcon}
            className="size-3.5 text-brand-purple"
            aria-hidden="true"
          />
          <h2 id="linked-pages-heading" className="text-xs font-semibold text-foreground">
            Linked pages
          </h2>
          {summaryParts.length > 0 && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {summaryParts.join(" · ")}
            </span>
          )}
        </div>

        {!locked && onOpenLinkDialog && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onOpenLinkDialog}
            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            <span>Link page</span>
          </Button>
        )}
      </div>

      {totalCount === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border/80 bg-surface/30 px-4 py-3 text-xs text-muted-foreground">
          <span className="text-pretty">
            No linked pages yet. Type <code className="font-mono text-foreground">[[</code> inside
            the note or link an existing page.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {outgoingLinks.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <PikaIcon icon={ArrowRightIcon} className="size-3" aria-hidden="true" />
                <span>Links to</span>
                <span>({outgoingLinks.length})</span>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {outgoingLinks.map((target) => (
                  <LinkedPageCard
                    key={target.path}
                    file={target}
                    direction="out"
                    onOpen={onOpenPage}
                  />
                ))}
              </ul>
            </div>
          )}

          {backlinks.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <PikaIcon icon={ArrowLeftIcon} className="size-3" aria-hidden="true" />
                <span>Referenced by</span>
                <span>({backlinks.length})</span>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {backlinks.map((source) => (
                  <LinkedPageCard
                    key={source.path}
                    file={source}
                    direction="in"
                    onOpen={onOpenPage}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
