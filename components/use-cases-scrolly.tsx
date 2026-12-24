"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { CheckTickCircleIcon } from "@pikaicons/core-free";

import { ThemedScreenshot } from "@/components/themed-screenshot";
import { cn } from "@/lib/utils";

export type UseCaseId = "students" | "families" | "scriptwriters" | "trackers";

export type UseCaseItem = {
  id: UseCaseId;
  label: string;
  badge: string;
  headline: string;
  description: string;
  highlights: readonly string[];
  image: {
    light: string;
    dark: string;
    alt: string;
  };
};

type UseCasesScrollyProps = {
  items: readonly UseCaseItem[];
};

export function UseCasesScrolly({ items }: UseCasesScrollyProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const stepRefs = React.useRef<(HTMLElement | null)[]>([]);

  React.useEffect(() => {
    const elements = stepRefs.current.filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const visibleSet = new Set<number>();

    const pickClosestToCenter = () => {
      const viewportCenter = window.innerHeight * 0.5;
      let bestIndex = -1;
      let bestDistance = Number.POSITIVE_INFINITY;

      for (const idx of visibleSet) {
        const el = stepRefs.current[idx];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const distance = Math.abs(center - viewportCenter);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = idx;
        }
      }

      if (bestIndex !== -1) {
        setActiveIndex((prev) => (prev === bestIndex ? prev : bestIndex));
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const raw = (entry.target as HTMLElement).dataset.stepIndex;
          const idx = raw ? Number.parseInt(raw, 10) : Number.NaN;
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) {
            visibleSet.add(idx);
          } else {
            visibleSet.delete(idx);
          }
        }
        pickClosestToCenter();
      },
      {
        rootMargin: "-40% 0px -40% 0px",
        threshold: 0,
      },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [items.length]);

  return (
    <div className="modus-scrolly-grid grid gap-10 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1.32fr)] lg:items-start lg:gap-10">
      {/* Scroll-tracked narrative steps */}
      <div className="modus-scrolly-steps flex flex-col gap-16 sm:gap-20 lg:gap-0">
        {items.map((useCase, index) => {
          const isActive = index === activeIndex;

          return (
            <article
              key={useCase.id}
              id={`use-case-${useCase.id}`}
              data-step-index={index}
              data-active={isActive}
              ref={(node) => {
                stepRefs.current[index] = node;
              }}
              className="modus-scrolly-step relative scroll-mt-24 border-b border-border/60 pb-14 last:border-b-0 last:pb-0 lg:flex lg:min-h-[75svh] lg:flex-col lg:justify-center lg:border-b-0 lg:py-12 lg:pl-6 lg:last:pb-12"
            >
              <span
                aria-hidden="true"
                className="modus-scrolly-rail pointer-events-none hidden lg:block"
              />
              <h3 className="font-heading text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-3xl">
                {useCase.headline}
              </h3>

              <p className="type-body mt-3 max-w-md text-muted-foreground">{useCase.description}</p>

              <ul role="list" className="mt-6 flex flex-col gap-3">
                {useCase.highlights.map((point, pointIdx) => (
                  <li
                    key={point}
                    style={{ "--bullet-i": pointIdx } as React.CSSProperties}
                    className="modus-scrolly-bullet group/bullet flex items-start gap-3 text-sm text-foreground transition-[translate] duration-200 hover:translate-x-1 motion-reduce:transition-none"
                  >
                    <PikaIcon
                      icon={CheckTickCircleIcon}
                      className="mt-1 size-4 shrink-0 text-brand-purple transition-[scale] duration-200 group-hover/bullet:scale-115 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed text-pretty">{point}</span>
                  </li>
                ))}
              </ul>

              {/* Inline screenshot on mobile & tablet */}
              <div className="mt-6 overflow-hidden rounded-xl shadow-md ring-1 ring-border/70 lg:hidden">
                <ThemedScreenshot
                  light={useCase.image.light}
                  dark={useCase.image.dark}
                  alt={useCase.image.alt}
                  width={1600}
                  height={1120}
                  sizes="(max-width: 1024px) 100vw, 820px"
                  className="block h-auto w-full"
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* Sticky scroll-driven visual stage on desktop */}
      <div className="hidden lg:sticky lg:top-[max(5rem,calc(50svh-18rem))] lg:block">
        <div className="relative grid aspect-[1600/1120] w-full">
          {items.map((useCase, index) => {
            const state =
              index === activeIndex ? "active" : index < activeIndex ? "after" : "before";
            const isActive = state === "active";
            return (
              <div
                key={useCase.id}
                data-state={state}
                aria-hidden={!isActive}
                className={cn(
                  "modus-scrolly-layer col-start-1 row-start-1 overflow-hidden rounded-xl shadow-md ring-1 ring-border/70",
                  !isActive && "pointer-events-none",
                )}
              >
                <ThemedScreenshot
                  light={useCase.image.light}
                  dark={useCase.image.dark}
                  alt={useCase.image.alt}
                  width={1600}
                  height={1120}
                  sizes="(max-width: 1280px) 62vw, 820px"
                  className="block h-full w-full object-cover object-top transition-[scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.015] motion-reduce:transition-none"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
