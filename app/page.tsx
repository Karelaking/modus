import * as React from "react";
import dynamic from "next/dynamic";
import type { Metadata } from "next";

import { FloatingNavbar } from "@/components/floating-navbar";
import { SiteFooter } from "@/components/site-footer";
import {
  ClosingCtaButton,
  CtaUnderlineWord,
  HeroCtaWithPlanes,
  HeroWordDoodle,
  HeroWorkspaceIllustration,
} from "@/components/notion-visuals";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FeatureChromaGrid, type FeatureItem } from "@/components/feature-chroma-grid";
import { UseCasesScrolly, type UseCaseItem } from "@/components/use-cases-scrolly";

const WorkflowShowcase = dynamic(() =>
  import("@/components/workflow-showcase").then((mod) => mod.WorkflowShowcase),
);

export const instant = false;

export const metadata: Metadata = {
  title: {
    absolute: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
  },
  description:
    "A calm, portable local-first workspace unifying plain Markdown files, modular blocks, spatial diagrams, and a linked vault knowledge graph.",
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://modus-notes.vercel.app";

const AUDIENCE_USE_CASES: readonly UseCaseItem[] = [
  {
    id: "students",
    label: "Students",
    badge: "Lecture Vault",
    headline: "Turn lecture notes into linked revision pages.",
    description:
      "Capture key ideas, exam checklists, and related concepts in one portable Markdown note that stays yours forever.",
    highlights: [
      "Key ideas and checklists in the block editor",
      "[[WikiLinks]] connect terms to related notes",
      "Plain .md files open in any text editor",
    ],
    image: {
      light: "/screenshots/use-case-students-light.webp",
      dark: "/screenshots/use-case-students-dark.webp",
      alt: "Threadboard block editor showing a neural networks study note with an exam checklist and wiki links",
    },
  },
  {
    id: "families",
    label: "Families",
    badge: "Shared Home Hub",
    headline: "Calm planning for trips, groceries, and home projects.",
    description:
      "One simple table keeps the family trip, grocery list, school forms, and meal plan in view without cluttered menus.",
    highlights: [
      "Shared tasks in a clean Home Hub table",
      "Groceries, school, and meal plans side by side",
      "Plain-text backups you can open anytime",
    ],
    image: {
      light: "/screenshots/use-case-families-light.webp",
      dark: "/screenshots/use-case-families-dark.webp",
      alt: "Threadboard database titled Home Hub with rows for a family trip, groceries, school forms, plants, and meal plan",
    },
  },
  {
    id: "scriptwriters",
    label: "Scriptwriters",
    badge: "Story & Beat Board",
    headline: "Draft scenes in Markdown, track beats in blocks.",
    description:
      "Move from a scene draft to its beats and character links in the same calm editor, without losing narrative flow.",
    highlights: [
      "Scene drafts with block formatting",
      "Beats and dialogue stay beside the script",
      "Links connect characters, acts, and storyboards",
    ],
    image: {
      light: "/screenshots/use-case-scriptwriters-light.webp",
      dark: "/screenshots/use-case-scriptwriters-dark.webp",
      alt: "Threadboard block editor showing an Episode 03 scene draft with dialogue, beats, and story links",
    },
  },
  {
    id: "trackers",
    label: "Personal Trackers",
    badge: "Life OS",
    headline: "Track habits, reading lists, and goals in one place.",
    description:
      "Combine lightweight tables and freeform journaling so your daily logs stay fast, calm, and completely under your control.",
    highlights: [
      "Daily habits in a clean Life OS table",
      "Journal notes live alongside the tracker",
      "Zero lock-in: sync via Git, iCloud, or local drive",
    ],
    image: {
      light: "/screenshots/use-case-trackers-light.webp",
      dark: "/screenshots/use-case-trackers-dark.webp",
      alt: "Threadboard database titled Life OS with rows for a morning walk, reading, no sugar, journaling, and a budget review",
    },
  },
];

const PROJECT_FEATURES: readonly FeatureItem[] = [
  {
    title: "Plain Markdown (.md)",
    description:
      "Write standard Markdown files with YAML frontmatter and checklists that open cleanly in VS Code, Obsidian, or any text editor.",
    icon: "markdown",
  },
  {
    title: "Dual Block & Source Editor",
    description:
      "Compose with Notion-style blocks, then switch seamlessly to side-by-side Split or Raw .md source without losing structure.",
    icon: "blocks",
  },
  {
    title: "Structured Databases (.db.md)",
    description:
      "Manage Table, Kanban Board, Calendar, Timeline, Gallery, and List views with row templates inside plain-text .db.md files.",
    icon: "database",
  },
  {
    title: "Relations, Rollups & Formulas",
    description:
      "Connect separate databases with two-way relations, computed rollups, live formulas, nested filters, and automations.",
    icon: "relations",
  },
  {
    title: "Infinite Canvas (.excalidraw.md)",
    description:
      "Sketch diagrams, flowcharts, and visual storyboards in open Excalidraw files with bidirectional links back to your notes.",
    icon: "canvas",
  },
  {
    title: "Interactive Charts",
    description:
      "Embed bar, horizontal bar, line, area, pie, donut, and radar chart blocks inside any note with live inline editing.",
    icon: "chart",
  },
  {
    title: "Vault Knowledge Graph",
    description:
      "Explore bidirectional [[WikiLinks]] across notes, databases, and canvases inside the live /map interactive graph view.",
    icon: "graph",
  },
  {
    title: "Inline Citations & Bookmarks",
    description:
      "Attach source hover/tap citations to any phrase and drop fast link preview cards cached offline right inside your Markdown.",
    icon: "citation",
  },
  {
    title: "Syntax-Highlighted Code Blocks",
    description:
      "Write code inside fenced Markdown with lazy Shiki highlighting, language switching, line numbers, wrap toggle, and copy.",
    icon: "code",
  },
  {
    title: "CSV Import, Merge & Export",
    description:
      "Import or merge CSV spreadsheets into databases and export tables cleanly to CSV, Markdown, or standalone HTML anytime.",
    icon: "export",
  },
  {
    title: "Multi-Vault & Offline Sync",
    description:
      "Connect and switch between local folders with IndexedDB persistence and browser-cache protection when disk access pauses.",
    icon: "sync",
  },
  {
    title: "Zero-Cloud Ownership",
    description:
      "No account, telemetry, or proprietary database—your chosen folder stays the source of truth for Git, iCloud, or Drive.",
    icon: "folder",
  },
];

const FAQ_ITEMS = [
  {
    id: "format",
    question: "Are my notes really stored as standard Markdown (.md) files?",
    answer:
      "Yes. Threadboard stores your notes as portable Markdown and open canvas files so you can open, back up, or migrate your vault with Obsidian, VS Code, or any plain-text editor at any time.",
  },
  {
    id: "canvas",
    question: "How does the canvas work with structured blocks?",
    answer:
      "Every canvas node can link to or embed a Markdown note or block. Editing a checklist or heading updates across both the document view and the spatial board.",
  },
  {
    id: "audiences",
    question: "Who is this workspace designed for?",
    answer:
      "Anyone who thinks across words, structure, and sketches—including students, families, scriptwriters, researchers, and builders tracking everyday projects.",
  },
] as const;

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Threadboard",
      url: SITE_URL,
      description:
        "A calm, portable workspace unifying plain Markdown (.md) files, modular Notion-style blocks, spatial Excalidraw sketching, and a vault knowledge graph.",
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: "Threadboard",
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web, Windows, macOS, Linux",
      url: SITE_URL,
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Local-first plain Markdown (.md) vault via File System Access API",
        "Modular Notion-style block editor powered by BlockNote",
        "Infinite spatial sketching canvas powered by Excalidraw",
        "Interactive bidirectional [[WikiLink]] knowledge graph",
      ],
      sameAs: ["https://github.com/Karelaking/modus"],
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, "\\u003c"),
        }}
      />

      <a
        href="#top"
        className="sr-only fixed top-3 left-3 z-50 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:outline-none focus:ring-3 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* 1. Separated Floating 3-Part macOS Glass Navigation Bar */}
      <FloatingNavbar />

      <main id="top" tabIndex={-1} className="flex-1 outline-none">
        {/* 2. Unbounded Full-Viewport Notion-Style Hero (Never apply content-visibility here) */}
        <section className="relative flex min-h-dvh w-full flex-col justify-between gap-4 overflow-hidden border-b border-border pt-20 pb-0 sm:gap-8 sm:pt-28">
          <div
            aria-hidden="true"
            className="hero-white-gradient pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden="true"
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-75"
          />

          <div className="site-container relative flex flex-1 flex-col items-start justify-center gap-4 py-2 text-left sm:items-center sm:gap-6 sm:py-4 sm:text-center">
            <h1 className="type-display relative z-10">
              <span className="block text-foreground lg:whitespace-nowrap">
                Write in <HeroWordDoodle variant="plain">plain</HeroWordDoodle> Markdown.
              </span>
              <span className="block text-foreground/85 lg:whitespace-nowrap">
                Think on an <HeroWordDoodle variant="infinite">infinite</HeroWordDoodle> canvas.
              </span>
            </h1>

            <p className="relative z-10 max-w-[22rem] text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground sm:mx-auto sm:max-w-[40rem] sm:text-base sm:leading-[1.65]">
              A calm, portable workspace uniting standard{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] text-foreground">
                .md
              </code>{" "}
              files, modular blocks, and spatial sketching so your ideas stay fast and forever
              yours.
            </p>

            <HeroCtaWithPlanes />
          </div>

          <div className="site-container relative max-sm:px-0">
            <HeroWorkspaceIllustration />
          </div>
        </section>

        {/* 3. Interactive Live Editor Showcase (scroll-driven client boundary) */}
        <section
          id="how-it-works"
          className="site-section scroll-mt-24 border-b border-border bg-surface"
        >
          <div className="site-container">
            <div className="mx-auto mb-16 flex max-w-5xl flex-col items-start gap-4 text-left sm:mb-20 sm:items-center sm:text-center md:mb-24">
              <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl lg:whitespace-nowrap">
                Try the <CtaUnderlineWord variant="loop">real</CtaUnderlineWord> editor right here.
              </h2>
              <p className="type-body-sm max-w-lg text-pretty text-muted-foreground sm:type-body">
                Edit blocks, swap banners and emojis, tweak databases, and inspect live
                Markdown—no vault setup required.
              </p>
            </div>

            <React.Suspense
              fallback={
                <div className="h-[min(30rem,calc(100svh-12rem))] min-h-[24rem] w-full animate-pulse rounded-2xl border border-border bg-background/60 sm:h-[min(34rem,calc(100svh-13rem))] lg:h-[min(35.5rem,calc(100svh-11.5rem))]" />
              }
            >
              <WorkflowShowcase />
            </React.Suspense>
          </div>
        </section>

        {/* 4. Features Grid */}
        <section
          id="capabilities"
          className="site-section scroll-mt-24 [content-visibility:auto] [contain-intrinsic-size:auto_820px]"
        >
          <div className="site-container">
            <div className="mx-auto mb-12 flex max-w-5xl flex-col items-start gap-4 text-left sm:items-center sm:text-center md:mb-14">
              <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl lg:whitespace-nowrap">
                Everything inside one <CtaUnderlineWord variant="underline">local</CtaUnderlineWord>{" "}
                vault.
              </h2>
              <p className="type-body-sm max-w-lg text-pretty text-muted-foreground sm:type-body">
                Open files, structured blocks, visual boards, and research tools built to work
                together without lock-in.
              </p>
            </div>

            <FeatureChromaGrid items={PROJECT_FEATURES} />
          </div>
        </section>

        {/* 5. Audience Workflows — Scroll-Driven Showcase */}
        <section id="use-cases" className="site-section scroll-mt-24 bg-surface">
          <div className="site-container">
            <div className="mx-auto mb-12 flex max-w-5xl flex-col items-start gap-4 text-left sm:items-center sm:text-center md:mb-16">
              <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl lg:whitespace-nowrap">
                One workspace that <CtaUnderlineWord variant="loop">adapts</CtaUnderlineWord> to your
                work.
              </h2>
              <p className="type-body-sm max-w-lg text-pretty text-muted-foreground sm:type-body">
                Scroll through the same local Markdown vault shaped for study, home, writing, and
                daily routines.
              </p>
            </div>

            <UseCasesScrolly items={AUDIENCE_USE_CASES} />
          </div>
        </section>

        {/* 7. FAQ + Full-Screen CTA */}
        <section
          id="faq"
          className="relative flex min-h-120 scroll-mt-24 items-center overflow-hidden border-b border-border py-16 sm:min-h-132 sm:py-20 lg:min-h-144 [content-visibility:auto] [contain-intrinsic-size:auto_540px]"
        >
          <div
            aria-hidden="true"
            className="faq-ellipse-glow pointer-events-none absolute inset-0"
          />
          <div className="site-container relative z-10">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col gap-4 lg:col-span-5">
                <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-foreground sm:text-[2.5rem] lg:text-5xl">
                  <CtaUnderlineWord variant="underline">Clear</CtaUnderlineWord> answers before you{" "}
                  <CtaUnderlineWord variant="loop">start</CtaUnderlineWord>.
                </h2>
                <p className="max-w-92 text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                  Built to stay lightweight, portable, and readable on every device.
                </p>
              </div>

              <div className="lg:col-span-7">
                <Accordion
                  multiple={false}
                  defaultValue={[FAQ_ITEMS[0].id]}
                  className="rounded-xl border border-border bg-card px-5"
                >
                  {FAQ_ITEMS.map((item) => (
                    <AccordionItem key={item.id} value={item.id}>
                      <AccordionTrigger className="py-4 text-sm font-medium text-foreground sm:text-[15px]">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="type-body-sm text-muted-foreground">
                        <p className="max-w-[54ch] text-pretty">{item.answer}</p>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-surface py-24 text-left sm:py-32 sm:text-center lg:py-36 [content-visibility:auto] [contain-intrinsic-size:auto_420px]">
          <div
            aria-hidden="true"
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-45 mask-[radial-gradient(ellipse_74%_68%_at_50%_50%,black_20%,transparent_80%)]"
          />
          <div className="site-container relative z-10">
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-8 sm:items-center sm:gap-10">
              <h2 className="type-heading text-balance text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.12]">
                Your notes, blocks, and{" "}
                <CtaUnderlineWord variant="loop">sketches</CtaUnderlineWord>, finally in one{" "}
                <CtaUnderlineWord variant="underline">calm</CtaUnderlineWord> space.
              </h2>
              <div className="flex flex-wrap items-center justify-start gap-x-6 gap-y-3 sm:justify-center">
                <ClosingCtaButton />
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-11 items-center py-2 text-sm font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-purple"
                >
                  See the interactive demo
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
