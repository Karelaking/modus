import dynamic from "next/dynamic";
import type { Metadata } from "next";
import { PikaIcon } from "@pikaicons/react";
import {
  File02Icon,
  GridDashboard02Icon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
} from "@pikaicons/core-free";

import { FloatingNavbar } from "@/components/floating-navbar";
import { SiteFooter } from "@/components/site-footer";
import {
  ClosingCtaButton,
  CtaUnderlineWord,
  HeroCtaWithPlanes,
  HeroWordDoodle,
  HeroWorkspaceIllustration,
  StepVisualIllustration,
} from "@/components/notion-visuals";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Capture in plain Markdown",
    description:
      "Start typing with standard .md syntax, [[backlinks]], and checklists—stored locally without proprietary lock-in.",
    icon: File02Icon,
  },
  {
    step: "02",
    title: "Organize into Notion-like blocks",
    description:
      "Turn headings, tasks, and frontmatter properties into clean tables, trackers, and modular page layouts.",
    icon: GridDashboard02Icon,
  },
  {
    step: "03",
    title: "Map ideas on an open canvas",
    description:
      "Sketch diagrams, story arcs, and study mind-maps right next to your written blocks with live two-way links.",
    icon: PaintBrushIcon,
  },
] as const;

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

      <main id="top" className="flex-1">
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

          <div className="site-container relative flex flex-1 flex-col items-center justify-center gap-4 py-2 text-center sm:gap-6 sm:py-4">
            <h1 className="type-display relative z-10">
              <span className="block text-foreground lg:whitespace-nowrap">
                Write in <HeroWordDoodle variant="plain">plain</HeroWordDoodle> Markdown.
              </span>
              <span className="block text-foreground/85 lg:whitespace-nowrap">
                Think on an <HeroWordDoodle variant="infinite">infinite</HeroWordDoodle> canvas.
              </span>
            </h1>

            <p className="relative z-10 mx-auto max-w-[34ch] text-[15px] leading-relaxed text-muted-foreground sm:type-body sm:measure-prose">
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

        {/* 3. Interactive Workflow Showcase (code-split client boundary, off-screen deferred paint) */}
        <section
          id="how-it-works"
          className="site-section scroll-mt-16 [content-visibility:auto] [contain-intrinsic-size:auto_820px]"
        >
          <div className="site-container">
            <WorkflowShowcase />
          </div>
        </section>

        {/* 4. Structured 3-Step Product Flow */}
        <section className="site-section-compact bg-surface [content-visibility:auto] [contain-intrinsic-size:auto_460px]">
          <div className="site-container">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="type-eyebrow text-brand-purple">How it works</span>
                <h2 className="type-heading text-foreground">
                  From quick thought to connected system.
                </h2>
              </div>
              <p className="type-body-sm max-w-md text-muted-foreground">
                No mode switching or file exports—every step reads and writes to the same portable
                workspace.
              </p>
            </div>

            <div className="split-grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="group/step flex flex-col gap-3.5 p-5 transition-colors hover:bg-surface/60 sm:p-6"
                >
                  <StepVisualIllustration step={item.step} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-9 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
                      <PikaIcon icon={item.icon} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      Step {item.step}
                    </span>
                  </div>
                  <h3 className="type-subheading text-foreground">{item.title}</h3>
                  <p className="type-body-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Architecture — Open-File Specification & Vault Preview */}
        <section
          id="capabilities"
          className="site-section scroll-mt-16 [content-visibility:auto] [contain-intrinsic-size:auto_580px]"
        >
          <div className="site-container">
            <div className="mb-10 flex flex-col gap-2.5 md:mb-12 md:flex-row md:items-end md:justify-between md:gap-10">
              <div className="flex flex-col gap-2">
                <span className="type-eyebrow text-brand-purple">Architecture</span>
                <h2 className="type-heading max-w-2xl text-foreground">
                  Built on open files, not walled gardens.
                </h2>
              </div>
              <p className="type-body-sm max-w-sm shrink-0 text-muted-foreground">
                Your folder is the database. Every note, table, and canvas remains readable without
                Threadboard.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card lg:grid lg:grid-cols-12">
              {/* Left: Real local file tree & plain-text Markdown source */}
              <div className="flex flex-col border-b border-border bg-surface/60 lg:col-span-5 lg:border-r lg:border-b-0">
                <div className="flex items-center justify-between border-b border-border px-5 py-3 font-mono text-xs text-muted-foreground">
                  <span>my-vault/</span>
                  <span>local disk</span>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-6 p-5 font-mono text-xs">
                  <ul role="list" className="flex flex-col gap-1.5 text-muted-foreground">
                    <li className="flex items-center justify-between gap-4 rounded-md bg-card px-2.5 py-1.5 text-foreground ring-1 ring-border">
                      <span className="truncate">notes/architecture.md</span>
                      <span className="shrink-0 text-[11px] text-brand-purple">Markdown</span>
                    </li>
                    <li className="flex items-center justify-between gap-4 px-2.5 py-1.5">
                      <span className="truncate">tables/home-hub.db.md</span>
                      <span className="shrink-0 text-[11px]">Database</span>
                    </li>
                    <li className="flex items-center justify-between gap-4 px-2.5 py-1.5">
                      <span className="truncate">boards/system.excalidraw.md</span>
                      <span className="shrink-0 text-[11px]">Canvas</span>
                    </li>
                  </ul>

                  <pre className="overflow-x-auto rounded-lg border border-border bg-background p-4 text-[12px] leading-relaxed text-muted-foreground">
                    <code>
                      <span className="text-muted-foreground/60">---</span>
                      {"\n"}
                      <span className="text-brand-purple">title</span>: Architecture
                      {"\n"}
                      <span className="text-brand-purple">tags</span>: [notes, local]
                      {"\n"}
                      <span className="text-muted-foreground/60">---</span>
                      {"\n\n"}
                      <span className="text-foreground font-medium"># Open by default</span>
                      {"\n"}
                      {"- [x] Standard .md files\n"}
                      {"- [ ] Link "}
                      <span className="text-brand-purple">[[system.excalidraw]]</span>
                    </code>
                  </pre>
                </div>
              </div>

              {/* Right: Clean hairline 2x2 architectural specification */}
              <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:col-span-7">
                <div className="flex flex-col gap-2.5 p-6 sm:border-r sm:border-b sm:border-border sm:p-7">
                  <div className="flex items-center justify-between gap-3 font-mono text-xs">
                    <span className="inline-flex items-center gap-2 text-brand-purple">
                      <PikaIcon
                        icon={LinkChainHorizontalIcon}
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      .md
                    </span>
                    <span className="text-muted-foreground">01</span>
                  </div>
                  <h3 className="type-subheading text-foreground">Obsidian-grade ownership</h3>
                  <p className="type-body-sm text-muted-foreground">
                    Standard Markdown with YAML frontmatter, checklists, and{" "}
                    <code className="font-mono text-[0.9em] text-foreground">[[WikiLinks]]</code>—
                    readable in VS Code, Obsidian, or any text editor.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 p-6 sm:border-b sm:border-border sm:p-7">
                  <div className="flex items-center justify-between gap-3 font-mono text-xs">
                    <span className="inline-flex items-center gap-2 text-brand-purple">
                      <PikaIcon
                        icon={GridDashboard02Icon}
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      .db.md
                    </span>
                    <span className="text-muted-foreground">02</span>
                  </div>
                  <h3 className="type-subheading text-foreground">Structured databases</h3>
                  <p className="type-body-sm text-muted-foreground">
                    Tables, boards, calendars, inline charts, and citations persisted in plain{" "}
                    <code className="font-mono text-[0.9em] text-foreground">.db.md</code> files
                    without a proprietary backend.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 p-6 sm:border-r sm:border-border sm:p-7">
                  <div className="flex items-center justify-between gap-3 font-mono text-xs">
                    <span className="inline-flex items-center gap-2 text-brand-purple">
                      <PikaIcon icon={PaintBrushIcon} className="size-3.5" aria-hidden="true" />
                      .excalidraw.md
                    </span>
                    <span className="text-muted-foreground">03</span>
                  </div>
                  <h3 className="type-subheading text-foreground">Open canvas files</h3>
                  <p className="type-body-sm text-muted-foreground">
                    Sketch diagrams, flowcharts, and storyboards in standard Excalidraw files stored
                    right beside your notes.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3 font-mono text-xs">
                    <span className="inline-flex items-center gap-2 text-brand-purple">
                      <PikaIcon icon={File02Icon} className="size-3.5" aria-hidden="true" />
                      /map
                    </span>
                    <span className="text-muted-foreground">04</span>
                  </div>
                  <h3 className="type-subheading text-foreground">Local-first sync</h3>
                  <p className="type-body-sm text-muted-foreground">
                    Everything runs over your chosen folder with a live vault graph—back up or sync
                    via Git, iCloud, or Drive.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Audience Workflows — Scroll-Driven Showcase */}
        <section id="use-cases" className="site-section scroll-mt-16 bg-surface">
          <div className="site-container">
            <div className="mx-auto mb-12 flex max-w-3xl flex-col items-center gap-4 text-center md:mb-16">
              <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl">
                One workspace that adapts to your work.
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
          className="relative flex min-h-120 scroll-mt-16 items-center overflow-hidden border-b border-border py-16 sm:min-h-132 sm:py-20 lg:min-h-144 [content-visibility:auto] [contain-intrinsic-size:auto_540px]"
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

              <div className="min-h-83 sm:min-h-59 lg:col-span-7">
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
                      <AccordionContent className="type-body-sm max-w-[54ch] text-muted-foreground">
                        <p className="max-w-[54ch]">{item.answer}</p>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-surface py-24 text-center sm:py-32 lg:py-36 [content-visibility:auto] [contain-intrinsic-size:auto_420px]">
          <div
            aria-hidden="true"
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-45 mask-[radial-gradient(ellipse_74%_68%_at_50%_50%,black_20%,transparent_80%)]"
          />
          <div className="site-container relative z-10">
            <div className="mx-auto flex max-w-3xl flex-col items-center gap-8 sm:gap-10">
              <h2 className="type-heading text-balance text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.12]">
                Your notes, blocks, and <CtaUnderlineWord variant="loop">sketches</CtaUnderlineWord>
                , finally in one <CtaUnderlineWord variant="underline">calm</CtaUnderlineWord>{" "}
                space.
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                <ClosingCtaButton />
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-6 items-center text-sm font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-purple"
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
