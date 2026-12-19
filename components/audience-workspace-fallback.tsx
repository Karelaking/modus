import Image from "next/image";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  BulbOnIcon,
  CalendarCheckIcon,
  CheckTickCircleIcon,
  HomeSimpleIcon,
  PencilEditIcon,
} from "@pikaicons/core-free";

import { AUDIENCE_USE_CASES } from "@/lib/audience-use-cases";

const FALLBACK_ICONS = [BulbOnIcon, HomeSimpleIcon, PencilEditIcon, CalendarCheckIcon] as const;

export function AudienceWorkspaceFallback() {
  const item = AUDIENCE_USE_CASES[0];

  return (
    <section
      id="use-cases"
      className="site-section scroll-mt-16 bg-surface [content-visibility:auto] [contain-intrinsic-size:auto_720px]"
    >
      <div className="site-container">
        <div className="mb-7 flex flex-col gap-3 lg:mb-9">
          <span className="type-eyebrow text-brand-purple">For every mind</span>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="type-heading max-w-xl text-foreground">
              One workspace that adapts to your work.
            </h2>
            <p className="type-body-sm max-w-md text-muted-foreground">
              Pick a way of working. The same files, blocks, and canvas quietly rearrange around
              you.
            </p>
          </div>
        </div>

        <div
          className="flex h-auto! w-full max-w-full items-center justify-start gap-1 overflow-x-auto rounded-full border border-border bg-card p-1 sm:w-fit"
          aria-hidden="true"
        >
          {AUDIENCE_USE_CASES.map((caseItem, index) => (
            <span
              key={caseItem.id}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap sm:px-4 sm:text-sm ${
                index === 0
                  ? "border-brand-purple/40 bg-background text-foreground"
                  : "border-transparent text-muted-foreground"
              }`}
            >
              <PikaIcon icon={FALLBACK_ICONS[index]} className="size-4" aria-hidden="true" />
              {caseItem.label}
            </span>
          ))}
        </div>

        <div className="mt-6 grid items-center gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-10">
          <div className="min-w-0">
            <span className="inline-flex min-h-7 items-center rounded-full border border-brand-purple/25 bg-brand-purple-soft px-3 font-mono text-[11px] tracking-wide text-brand-purple uppercase">
              {item.badge}
            </span>
            <h3 className="mt-4 font-heading text-2xl leading-[1.15] font-semibold tracking-[-0.02em] text-balance text-foreground sm:text-3xl">
              {item.headline}
            </h3>
            <p className="type-body mt-3 max-w-md text-muted-foreground">{item.description}</p>
            <ul className="mt-5 space-y-2.5">
              {item.highlights.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-foreground">
                  <PikaIcon
                    icon={CheckTickCircleIcon}
                    className="mt-0.5 size-4 shrink-0 text-brand-purple"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <a
              href="#how-it-works"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full font-medium text-brand-purple transition-[gap] hover:gap-3 focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
            >
              See the workflow
              <PikaIcon icon={ArrowRightIcon} className="size-4" aria-hidden="true" />
            </a>
          </div>

          <figure className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_28px_70px_-38px_rgba(43,26,84,0.45)]">
              <div className="flex h-10 items-center gap-2 border-b border-border/70 bg-surface/70 px-4">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="size-2 rounded-full bg-brand-purple/60" />
                  <span className="size-2 rounded-full bg-border" />
                  <span className="size-2 rounded-full bg-border" />
                </span>
                <span className="ml-2 min-w-0 truncate font-mono text-[11px] text-muted-foreground">
                  Threadboard workspace
                </span>
                <span className="ml-auto rounded-full bg-brand-purple-soft px-2 py-0.5 font-mono text-[10px] text-brand-purple">
                  real screenshot
                </span>
              </div>
              <div className="relative aspect-[16/10] bg-surface/40">
                <Image
                  src={item.screenshot.src}
                  alt={item.screenshot.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover object-top"
                />
              </div>
            </div>
            <figcaption className="mt-3 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-brand-purple" aria-hidden="true" />
              {item.screenshot.caption}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
