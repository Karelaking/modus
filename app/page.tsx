import dynamic from "next/dynamic";
import type { Metadata } from "next";
import { PikaIcon } from "@pikaicons/react";
import {
  BulbOnIcon,
  CalendarCheckIcon,
  CheckTickCircleIcon,
  File02Icon,
  GridDashboard02Icon,
  HomeSimpleIcon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
  PencilEditIcon,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const WorkflowShowcase = dynamic(() =>
  import("@/components/workflow-showcase").then((mod) => mod.WorkflowShowcase),
);

export const metadata: Metadata = {
  title: "Threadboard — Plain Markdown, Blocks & Infinite Canvas",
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

const AUDIENCE_USE_CASES = [
  {
    id: "students",
    label: "Students",
    icon: BulbOnIcon,
    badge: "Lecture Vault",
    headline: "Turn messy lecture notes into visual exam maps.",
    description:
      "Keep syllabus checklists, spaced-repetition tables, and hand-drawn concept diagrams inside portable Markdown folders you own forever.",
    highlights: [
      "Link formulas and definitions with [[WikiLinks]]",
      "Track assignments and exam dates in clean tables",
      "Sketch mind-maps directly inside any study note",
    ],
  },
  {
    id: "families",
    label: "Families",
    icon: HomeSimpleIcon,
    badge: "Shared Home Hub",
    headline: "Calm planning for trips, groceries, and home projects.",
    description:
      "Simple enough for everyone at home—organize budgets, meal plans, and renovation moodboards without cluttered enterprise menus.",
    highlights: [
      "Shared checklists and weekly calendar tables",
      "Visual room-layout and trip-itinerary boards",
      "Plain-text backups you can open anytime",
    ],
  },
  {
    id: "scriptwriters",
    label: "Scriptwriters",
    icon: PencilEditIcon,
    badge: "Story & Beat Board",
    headline: "Draft scenes in Markdown, plot arcs on canvas.",
    description:
      "Move seamlessly from structured character sheets and act breakdowns to spatial storyboards without losing narrative flow.",
    highlights: [
      "Pin character profiles alongside scene drafts",
      "Visualize plot branches and timelines on canvas",
      "Export clean Markdown ready for any writing tool",
    ],
  },
  {
    id: "trackers",
    label: "Personal Trackers",
    icon: CalendarCheckIcon,
    badge: "Life OS",
    headline: "Track habits, reading lists, and goals in one place.",
    description:
      "Combine lightweight tables and freeform journaling so your daily logs stay fast, calm, and completely under your control.",
    highlights: [
      "Daily Markdown logs with frontmatter metrics",
      "Zero lock-in: sync via Git, iCloud, or local drive",
      "Soft monochrome UI built for long focus sessions",
    ],
  },
] as const;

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

        {/* 5. Core Capabilities Bento */}
        <section
          id="capabilities"
          className="site-section scroll-mt-16 [content-visibility:auto] [contain-intrinsic-size:auto_380px]"
        >
          <div className="site-container">
            <div className="mb-8 flex flex-col gap-2">
              <span className="type-eyebrow text-brand-purple">Architecture</span>
              <h2 className="type-heading text-foreground">
                Built on open files, not walled gardens.
              </h2>
              <p className="type-body measure-prose text-muted-foreground">
                Loosely coupled by design so your notes work seamlessly across every device and
                editor.
              </p>
            </div>

            <div className="split-grid overflow-hidden rounded-xl border border-border bg-card md:grid-cols-3">
              <Card className="rounded-none border-0 bg-transparent shadow-none ring-0 transition-colors hover:bg-surface/60">
                <CardHeader>
                  <div className="mb-1 flex items-center gap-2 text-brand-purple">
                    <PikaIcon icon={LinkChainHorizontalIcon} aria-hidden="true" />
                    <span className="font-mono text-xs">Portable .md</span>
                  </div>
                  <CardTitle>Obsidian-grade ownership</CardTitle>
                  <CardDescription>
                    Every note lives as standard Markdown with wiki-links and frontmatter—never
                    locked inside a closed cloud schema.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card className="rounded-none border-0 bg-transparent shadow-none ring-0 transition-colors hover:bg-surface/60">
                <CardHeader>
                  <div className="mb-1 flex items-center gap-2 text-brand-purple">
                    <PikaIcon icon={GridDashboard02Icon} aria-hidden="true" />
                    <span className="font-mono text-xs">Modular Blocks</span>
                  </div>
                  <CardTitle>Notion-style structure</CardTitle>
                  <CardDescription>
                    Compose clean pages, checklists, callouts, and structured tables directly over
                    your Markdown documents.
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card className="rounded-none border-0 bg-transparent shadow-none ring-0 transition-colors hover:bg-surface/60">
                <CardHeader>
                  <div className="mb-1 flex items-center gap-2 text-brand-purple">
                    <PikaIcon icon={PaintBrushIcon} aria-hidden="true" />
                    <span className="font-mono text-xs">Spatial Canvas</span>
                  </div>
                  <CardTitle>Excalidraw-like sketching</CardTitle>
                  <CardDescription>
                    Draw diagrams, flowcharts, and visual storyboards alongside your text without
                    switching apps.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </section>

        {/* 6. Audience Workflows */}
        <section
          id="use-cases"
          className="site-section scroll-mt-16 bg-surface [content-visibility:auto] [contain-intrinsic-size:auto_480px]"
        >
          <div className="site-container">
            <div className="mb-8 flex flex-col gap-2">
              <span className="type-eyebrow text-brand-purple">For every mind</span>
              <h2 className="type-heading text-foreground">
                One workspace that adapts to your work.
              </h2>
            </div>

            <Tabs defaultValue="students">
              <TabsList className="mb-6 grid group-data-horizontal/tabs:h-auto w-full grid-cols-2 gap-1 bg-card p-1 ring-1 ring-border sm:inline-flex sm:w-fit">
                {AUDIENCE_USE_CASES.map((useCase) => (
                  <TabsTrigger key={useCase.id} value={useCase.id} className="gap-1.5 px-3 py-1.5">
                    <PikaIcon icon={useCase.icon} aria-hidden="true" />
                    <span>{useCase.label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>

              {AUDIENCE_USE_CASES.map((useCase) => (
                <TabsContent key={useCase.id} value={useCase.id}>
                  <Card className="border border-border bg-card shadow-none ring-0">
                    <CardHeader>
                      <span className="type-eyebrow text-brand-purple">{useCase.badge}</span>
                      <CardTitle className="type-heading text-xl md:text-2xl">
                        {useCase.headline}
                      </CardTitle>
                      <CardDescription className="type-body measure-prose">
                        {useCase.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ul className="grid gap-3 md:grid-cols-3">
                        {useCase.highlights.map((point) => (
                          <li
                            key={point}
                            className="flex items-start gap-2.5 rounded-lg bg-surface/65 p-3 text-sm text-foreground"
                          >
                            <PikaIcon
                              icon={CheckTickCircleIcon}
                              className="mt-0.5 size-4 shrink-0 text-brand-purple"
                              aria-hidden="true"
                            />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </section>

        {/* 7. FAQ + Full-Screen CTA */}
        <section
          id="faq"
          className="relative flex min-h-[30rem] scroll-mt-16 items-center overflow-hidden border-b border-border py-16 sm:min-h-[33rem] sm:py-20 lg:min-h-[36rem] [content-visibility:auto] [contain-intrinsic-size:auto_540px]"
        >
          <div
            aria-hidden="true"
            className="faq-ellipse-glow pointer-events-none absolute inset-0"
          />
          <div className="site-container relative z-10">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col gap-4 lg:col-span-5">
                <h2 className="font-heading text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-foreground sm:text-[2.5rem] lg:text-5xl">
                  <CtaUnderlineWord variant="underline">Clear</CtaUnderlineWord> answers before you{" "}
                  <CtaUnderlineWord variant="loop">start</CtaUnderlineWord>.
                </h2>
                <p className="max-w-[23rem] text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                  Built to stay lightweight, portable, and readable on every device.
                </p>
              </div>

              <div className="min-h-[20.75rem] sm:min-h-[14.75rem] lg:col-span-7">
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
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_74%_68%_at_50%_50%,black_20%,transparent_80%)]"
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
