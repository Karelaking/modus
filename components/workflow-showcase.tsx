"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  CheckTickCircleIcon,
  File02Icon,
  GridDashboard02Icon,
  LinkChainHorizontalIcon,
  PaintBrushIcon,
  PauseCircleIcon,
  PlayCircleIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type WorkflowStage = "markdown" | "blocks" | "canvas";

const STAGES: readonly WorkflowStage[] = ["markdown", "blocks", "canvas"];

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

const STAGE_META: Record<
  WorkflowStage,
  {
    step: string;
    label: string;
    file: string;
  }
> = {
  markdown: {
    step: "01",
    label: "Plain .md File",
    file: "vault/semester-plan.md",
  },
  blocks: {
    step: "02",
    label: "Structured Blocks",
    file: "view://database-table",
  },
  canvas: {
    step: "03",
    label: "Visual Canvas",
    file: "canvas://concept-map.excalidraw",
  },
};

const INITIAL_TASKS = [
  {
    id: "exam",
    title: "Exam Revision Notes",
    workspace: "Student Vault",
    done: true,
    sketch: "neural-diagram.canvas",
  },
  {
    id: "family",
    title: "Family Weekly Meal & Budget",
    workspace: "Home Hub",
    done: false,
    sketch: "pantry-map.canvas",
  },
  {
    id: "script",
    title: "Act II — Turning Point Beat",
    workspace: "Script Draft",
    done: false,
    sketch: "arc-timeline.canvas",
  },
];

export function WorkflowShowcase(): React.ReactNode {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [activeStage, setActiveStage] = React.useState<WorkflowStage>("markdown");
  const [autoPlay, setAutoPlay] = React.useState(true);
  const [inView, setInView] = React.useState(false);
  const [tasks, setTasks] = React.useState(INITIAL_TASKS);

  const reducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );
  const tourRunning = autoPlay && !reducedMotion;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!tourRunning || !inView) return;

    const id = window.setInterval(() => {
      if (document.hidden) return;
      setActiveStage((prev) => {
        const index = STAGES.indexOf(prev);
        return STAGES[(index + 1) % STAGES.length];
      });
    }, 4200);

    return () => window.clearInterval(id);
  }, [tourRunning, inView]);

  const toggleTask = (taskId: string) => {
    setAutoPlay(false);
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, done: !task.done } : task)),
    );
  };

  const currentMeta = STAGE_META[activeStage];

  return (
    <div ref={containerRef} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="modus-anim-dot-pulse size-2 rounded-full bg-brand-purple"
          />
          <span className="type-eyebrow text-muted-foreground">
            One file, three synchronized surfaces
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={reducedMotion}
          aria-pressed={tourRunning}
          onClick={() => setAutoPlay((prev) => !prev)}
          className="text-muted-foreground hover:text-foreground"
        >
          <PikaIcon
            icon={tourRunning ? PauseCircleIcon : PlayCircleIcon}
            data-icon="inline-start"
            aria-hidden="true"
          />
          {reducedMotion
            ? "Auto-play off (reduced motion)"
            : tourRunning
              ? "Pause tour"
              : "Auto-play tour"}
        </Button>
      </div>

      <Tabs
        value={activeStage}
        onValueChange={(value) => {
          setAutoPlay(false);
          setActiveStage(value as WorkflowStage);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="group-data-horizontal/tabs:h-auto flex-wrap gap-1 bg-surface p-1 ring-1 ring-border">
            <TabsTrigger value="markdown" className="gap-1.5 px-3 py-1.5">
              <PikaIcon icon={File02Icon} aria-hidden="true" />
              <span>01. Write .md</span>
            </TabsTrigger>
            <TabsTrigger value="blocks" className="gap-1.5 px-3 py-1.5">
              <PikaIcon icon={GridDashboard02Icon} aria-hidden="true" />
              <span>02. Track Blocks</span>
            </TabsTrigger>
            <TabsTrigger value="canvas" className="gap-1.5 px-3 py-1.5">
              <PikaIcon icon={PaintBrushIcon} aria-hidden="true" />
              <span>03. Sketch Canvas</span>
            </TabsTrigger>
          </TabsList>

          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
            <PikaIcon icon={LinkChainHorizontalIcon} aria-hidden="true" />
            <span>{currentMeta.file}</span>
          </span>
        </div>

        <TabsContent value="markdown" className="mt-2 animate-in fade-in-0 duration-200">
          <Card className="border border-border bg-card shadow-sm ring-0">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-mono text-sm">
                  # Cognitive Systems — Study &amp; Script Hub
                </CardTitle>
                <span className="type-eyebrow text-brand-purple">Standard Markdown</span>
              </div>
              <CardDescription>
                Stored as plain `.md` on your disk—portable across Obsidian, VS Code, Git, or any
                text editor.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 pt-4 md:grid-cols-12 md:items-center">
              <pre
                aria-label="Example Modus Markdown file"
                className="overflow-x-auto rounded-lg border border-border bg-surface p-4 font-mono text-xs leading-6 text-foreground md:col-span-7"
              >
                <code>{`---
tags: [study, screenplay, canvas]
updated: 2026-12-06
---

## Key Ideas
- [[Memory Systems]] — link notes cleanly
- [x] Outline Act II beat board

> [!canvas] Embed: ./sketches/scene-flow.canvas`}</code>
              </pre>
              <div className="flex flex-col justify-between gap-3 border-s-2 border-brand-purple/45 ps-4 py-1 md:col-span-5">
                <div className="flex flex-col gap-2">
                  <span className="type-eyebrow text-brand-purple">Zero vendor lock-in</span>
                  <p className="type-body-sm max-w-[44ch] text-foreground">
                    Your notes remain readable plain text forever—never trapped in proprietary JSON
                    blobs.
                  </p>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  [[WikiLinks]] • YAML Frontmatter • Offline First
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="blocks" className="mt-2 animate-in fade-in-0 duration-200">
          <Card className="border border-border bg-card shadow-sm ring-0">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">Structured Tracker &amp; Modular Blocks</CardTitle>
                <span className="type-eyebrow text-brand-purple">Click a status to toggle</span>
              </div>
              <CardDescription>
                The exact same `.md` properties render into interactive tables, checklists, and task
                trackers automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="overflow-x-auto rounded-lg bg-surface/50">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Note / Scene</TableHead>
                      <TableHead>Workspace</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Linked Sketch</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map((task) => (
                      <TableRow key={task.id}>
                        <TableCell className="font-medium">
                          <span
                            className={
                              task.done ? "text-muted-foreground line-through" : "text-foreground"
                            }
                          >
                            {task.title}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{task.workspace}</TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => toggleTask(task.id)}
                            className={
                              task.done
                                ? "gap-1.5 text-brand-purple hover:text-brand-purple"
                                : "gap-1.5 text-muted-foreground hover:text-foreground"
                            }
                          >
                            <PikaIcon
                              icon={CheckTickCircleIcon}
                              className={task.done ? "opacity-100" : "opacity-40"}
                              aria-hidden="true"
                            />
                            <span>{task.done ? "Done" : "In Progress"}</span>
                          </Button>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {task.sketch}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="canvas" className="mt-2 animate-in fade-in-0 duration-200">
          <Card className="border border-border bg-card shadow-sm ring-0">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">
                  Freehand Visual Canvas (Bidirectional Sync)
                </CardTitle>
                <span className="type-eyebrow text-brand-purple">Excalidraw-style Flow</span>
              </div>
              <CardDescription>
                Drag notes onto a visual board, sketch connections, and jump straight back into the
                underlying Markdown block.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="relative overflow-hidden rounded-lg bg-surface/65 p-5">
                <div className="grid items-center gap-4 md:grid-cols-5">
                  <div className="border-s-2 border-foreground/30 ps-3.5 py-2 md:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-brand-purple">note.md</span>
                      <span className="font-mono text-[11px] text-muted-foreground">Source</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-foreground">
                      Scene 04: Character Arc
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Synced directly with [[Worldbuilding]]
                    </p>
                  </div>

                  <div className="flex items-center justify-center md:col-span-1">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 24"
                      className="h-6 w-24 text-brand-purple"
                    >
                      <path
                        d="M4 12 H108"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeDasharray="6 6"
                        className="modus-anim-dash-wide"
                      />
                      <path
                        d="M104 7 L114 12 L104 17"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div className="border-s-2 border-brand-purple ps-3.5 py-2 md:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-brand-purple">sketch-node</span>
                      <span className="font-mono text-[11px] text-muted-foreground">Canvas</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-foreground">
                      Plot Beat Flow &amp; Mind Map
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <span>Double-click to edit block</span>
                      <PikaIcon icon={ArrowRightIcon} aria-hidden="true" />
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
