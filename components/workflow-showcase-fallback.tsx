import Image from "next/image";
import { PikaIcon } from "@pikaicons/react";
import {
  File02Icon,
  GridDashboard02Icon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
} from "@pikaicons/core-free";

const VIEW_TABS = [
  { label: "Write", wideLabel: "Write .md", icon: File02Icon },
  { label: "Blocks", wideLabel: "Blocks", icon: GridDashboard02Icon },
  { label: "Canvas", wideLabel: "Canvas", icon: PaintBrushIcon },
] as const;

export function WorkflowShowcaseFallback() {
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <header className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(17rem,0.9fr)] md:items-end md:gap-8">
        <h2 className="type-heading max-w-[20ch] text-balance text-foreground sm:text-4xl">
          See the workspace — right here.
        </h2>
        <p className="type-body-sm max-w-[54ch] text-pretty text-muted-foreground md:justify-self-end">
          A real Threadboard vault, shown in one view. Write notes, tick tasks, link pages, and
          sketch on the canvas in your own local vault — no account, no setup.
        </p>
      </header>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="grid h-10 w-full grid-cols-3 gap-1 bg-surface p-1 ring-1 ring-border sm:w-auto"
          aria-hidden="true"
        >
          {VIEW_TABS.map((tab, index) => (
            <span
              key={tab.label}
              className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs sm:px-3 sm:text-sm ${
                index === 0 ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <PikaIcon icon={tab.icon} className="size-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{tab.label}</span>
              <span className="hidden sm:inline">{tab.wideLabel}</span>
            </span>
          ))}
        </div>
        <span className="inline-flex h-8 w-full min-w-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 font-mono text-xs text-muted-foreground sm:w-64">
          <PikaIcon icon={LinkChainHorizontalIcon} className="shrink-0" aria-hidden="true" />
          <span className="truncate">Cognitive Systems — Study &amp; Script Hub.md</span>
        </span>
      </div>

      <figure className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_24px_70px_-42px_rgba(43,26,84,0.45)]">
        <div className="flex h-10 items-center gap-2 border-b border-border/70 bg-surface/70 px-4">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-full bg-brand-purple/60" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
          </span>
          <span className="ml-2 min-w-0 truncate font-mono text-[11px] text-muted-foreground">
            Threadboard mini-vault
          </span>
        </div>
        <div className="relative aspect-[16/10] bg-surface/40">
          <Image
            src="/screenshots/landing-workflow.png"
            alt="Threadboard workspace preview with a Markdown note, linked blocks, and a visual canvas."
            fill
            sizes="(max-width: 1024px) 100vw, 80vw"
            className="object-cover object-top"
          />
        </div>
        <figcaption className="border-t border-border/70 px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
          Open the full workspace to try the live version.
        </figcaption>
      </figure>
    </div>
  );
}
