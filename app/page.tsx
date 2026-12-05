import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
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

import {
  HeroCtaWithPlanes,
  HeroWordDoodle,
  HeroWorkspaceIllustration,
  StepVisualIllustration,
} from "@/components/notion-visuals";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkflowShowcase } from "@/components/workflow-showcase";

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
      "Yes. Notes are built around portable Markdown and open canvas files so you can open, back up, or migrate your vault with Obsidian, VS Code, or any plain-text editor at any time.",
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

export default function Home() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      {/* 1. Full-Screen Sticky Navigation Bar */}
      <header className="site-header flex items-center">
        <div className="site-container flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-heading text-sm font-semibold tracking-tight text-foreground"
          >
            <span className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-brand-purple">
              <PikaIcon icon={File02Icon} aria-hidden="true" />
            </span>
            <span>Notes</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
          >
            <a href="#how-it-works" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <a href="#capabilities" className="transition-colors hover:text-foreground">
              Capabilities
            </a>
            <a href="#use-cases" className="transition-colors hover:text-foreground">
              Use cases
            </a>
            <a href="#faq" className="transition-colors hover:text-foreground">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              size="sm"
              nativeButton={false}
              render={<a href="#how-it-works" aria-label="Explore workflow" />}
              className="bg-primary text-primary-foreground"
            >
              <span>Explore workflow</span>
              <PikaIcon icon={ArrowRightIcon} data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 2. Unbounded Full-Viewport Notion-Style Hero */}
        <section className="relative flex min-h-[calc(100dvh-var(--header-height))] w-full flex-col justify-between gap-10 overflow-hidden border-b border-border pt-10 pb-0 sm:gap-12 sm:pt-14 lg:pt-16">
          <div
            aria-hidden="true"
            className="hero-white-gradient pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden="true"
            className="notion-grid-corner pointer-events-none absolute inset-0 opacity-75"
          />

          <div className="site-container relative flex flex-col items-center justify-start gap-5 pt-2 text-center sm:gap-6 sm:pt-4">
            <h1 className="type-display relative z-10">
              <span className="block text-foreground lg:whitespace-nowrap">
                Write in <HeroWordDoodle variant="plain">plain</HeroWordDoodle> Markdown.
              </span>
              <span className="block text-muted-foreground lg:whitespace-nowrap">
                Think on an <HeroWordDoodle variant="infinite">infinite</HeroWordDoodle> canvas.
              </span>
            </h1>

            <p className="type-body measure-prose relative z-10 mx-auto text-muted-foreground">
              A sleek, Notion-inspired workspace uniting portable `.md` files, modular blocks, and
              Excalidraw-style sketching—calm, fast, and forever yours.
            </p>

            <HeroCtaWithPlanes />
          </div>

          <div className="site-container relative">
            <HeroWorkspaceIllustration />
          </div>
        </section>

        {/* 3. Motion-Powered Interactive Workflow Showcase */}
        <section id="how-it-works" className="site-section scroll-mt-16">
          <div className="site-container">
            <WorkflowShowcase />
          </div>
        </section>

        {/* 4. Structured 3-Step Product Flow */}
        <section className="site-section-compact bg-surface">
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
                  className="flex flex-col gap-3.5 p-5 transition-colors hover:bg-surface/60 sm:p-6"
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
        <section id="capabilities" className="site-section scroll-mt-16">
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
        <section id="use-cases" className="site-section scroll-mt-16 bg-surface">
          <div className="site-container">
            <div className="mb-8 flex flex-col gap-2">
              <span className="type-eyebrow text-brand-purple">For every mind</span>
              <h2 className="type-heading text-foreground">
                One workspace that adapts to your work.
              </h2>
            </div>

            <Tabs defaultValue="students">
              <TabsList className="mb-6 grid h-auto w-full grid-cols-2 gap-1 bg-card p-1 ring-1 ring-border sm:inline-flex sm:w-fit">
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
                            className="flex items-start gap-2.5 rounded-lg border border-border bg-surface p-3.5 text-sm text-foreground"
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
        <section id="faq" className="site-section scroll-mt-16">
          <div className="site-container">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="flex flex-col gap-2 lg:col-span-5">
                <span className="type-eyebrow text-brand-purple">FAQ</span>
                <h2 className="type-heading text-foreground">Clear answers before you start.</h2>
                <p className="type-body-sm text-muted-foreground">
                  Built to stay lightweight, portable, and readable on every device.
                </p>
              </div>

              <div className="lg:col-span-7">
                <Accordion className="rounded-xl border border-border bg-card px-5">
                  {FAQ_ITEMS.map((item) => (
                    <AccordionItem key={item.id} value={item.id}>
                      <AccordionTrigger className="py-4 text-sm font-medium text-foreground">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-sm text-muted-foreground">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          </div>
        </section>

        <section className="site-section bg-surface text-center">
          <div className="site-container">
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-5">
              <span className="type-eyebrow text-brand-purple">Ready when you are</span>
              <h2 className="type-heading text-foreground">
                Your notes, blocks, and sketches—finally in one calm space.
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button
                  size="lg"
                  nativeButton={false}
                  render={<a href="#how-it-works" aria-label="Try the interactive flow" />}
                >
                  <span>Try the interactive flow</span>
                  <PikaIcon icon={ArrowRightIcon} data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Unbounded Full-Width Footer */}
      <footer className="w-full py-6 text-xs text-muted-foreground">
        <div className="site-container flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <PikaIcon icon={File02Icon} aria-hidden="true" />
            <span>Notes — Open Markdown &amp; Canvas Workspace</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#how-it-works" className="hover:text-foreground">
              Workflow
            </a>
            <a href="#capabilities" className="hover:text-foreground">
              Markdown Spec
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
