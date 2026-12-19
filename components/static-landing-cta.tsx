/* eslint-disable @next/next/no-html-link-for-pages -- keep the landing route free of client-side Link hydration */
import { PikaIcon } from "@pikaicons/react";
import { ArrowRightIcon, FolderIcon, LayerThreeIcon } from "@pikaicons/core-free";

/** Decorative CTAs rendered entirely on the server for the landing route. */
export function StaticHeroCta() {
  return (
    <div className="mt-2 flex w-full flex-col items-center justify-center gap-2.5 sm:mt-6 sm:w-auto sm:flex-row sm:gap-4">
      <a
        href="/dashboard"
        className="relative z-10 inline-flex h-11 items-center justify-center gap-2.5 rounded-full bg-brand-purple px-6 text-sm font-medium text-brand-purple-foreground shadow-sm transition-colors hover:bg-brand-purple/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:text-base"
      >
        <PikaIcon
          icon={FolderIcon}
          data-icon="inline-start"
          className="size-4 shrink-0"
          aria-hidden="true"
        />
        <span>Open your local vault</span>
      </a>
      <a
        href="#how-it-works"
        className="relative z-10 inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border/75 bg-surface/65 px-6 text-sm font-medium text-foreground/85 transition-colors hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:bg-card/85 sm:text-base"
      >
        <PikaIcon
          icon={LayerThreeIcon}
          data-icon="inline-start"
          className="size-4 shrink-0"
          aria-hidden="true"
        />
        <span>See how it works</span>
      </a>
    </div>
  );
}

export function StaticClosingCta() {
  return (
    <a
      href="/dashboard"
      className="inline-flex min-h-12 max-w-full items-center gap-3 overflow-hidden rounded-full bg-brand-purple py-1.5 ps-6 pe-1.5 text-sm font-medium whitespace-nowrap text-brand-purple-foreground shadow-[0_10px_28px_-10px_color-mix(in_oklab,var(--brand-purple)_65%,transparent)] transition-colors hover:bg-brand-purple/92 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:text-base"
    >
      Open your local vault
      <span
        aria-hidden="true"
        className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-purple shadow-xs dark:text-brand-purple-foreground"
      >
        <PikaIcon icon={ArrowRightIcon} className="size-4" />
      </span>
    </a>
  );
}
