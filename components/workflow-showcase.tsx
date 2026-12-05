"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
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
  const [activeStage, setActiveStage] = React.useState<WorkflowStage>("markdown");
  const [autoPlay, setAutoPlay] = React.useState(true);
  const [tasks, setTasks] = React.useState(INITIAL_TASKS);

  React.useEffect(() => {
    if (!autoPlay) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setActiveStage((prev) => {
        const index = STAGES.indexOf(prev);
        return STAGES[(index + 1) % STAGES.length];
      });
    }, 4200);

    return () => window.clearInterval(id);
  }, [autoPlay]);

  const toggleTask = (taskId: string) => {
    setAutoPlay(false);
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, done: !task.done } : task)),
    );
  };

  const currentMeta = STAGE_META[activeStage];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <motion.span
            aria-hidden="true"
            className="size-2 rounded-full bg-brand-purple"
            animate={{ scale: [1, 1.35, 1], opacity: [0.65, 1, 0.65] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
          />
          <span className="type-eyebrow text-muted-foreground">
            One file, three synchronized surfaces
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setAutoPlay((prev) => !prev)}
          className="text-muted-foreground hover:text-foreground"
        >
          <PikaIcon
            icon={autoPlay ? PauseCircleIcon : PlayCircleIcon}
            data-icon="inline-start"
            aria-hidden="true"
          />
          {autoPlay ? "Pause tour" : "Auto-play tour"}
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

        <AnimatePresence mode="wait" initial={false}>
          {activeStage === "markdown" && (
            <TabsContent value="markdown" key="markdown" className="mt-2">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="border border-border bg-card shadow-sm ring-0">
                  <CardHeader className="border-b border-border/70 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="font-mono text-sm">
                        # Cognitive Systems — Study &amp; Script Hub
                      </CardTitle>
                      <span className="type-eyebrow text-brand-purple">Standard Markdown</span>
                    </div>
                    <CardDescription>
                      Stored as plain `.md` on your disk—portable across Obsidian, VS Code, Git, or
                      any text editor.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 pt-4 md:grid-cols-12">
                    <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-4 font-mono text-xs leading-6 text-foreground md:col-span-7">
                      <code>{`---
tags: [study, screenplay, canvas]
updated: 2026-12-06
---

## Key Ideas
- [[Memory Systems]] — link notes cleanly
- [x] Outline Act II beat board

> [!canvas] Embed: ./sketches/scene-flow.canvas`}</code>
                    </pre>
                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={{
                        type: "spring",
                        stiffness: 360,
                        damping: 26,
                      }}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-dashed border-border bg-surface/70 p-4 md:col-span-5"
                    >
                      <div className="flex flex-col gap-2">
                        <span className="type-eyebrow text-brand-purple">Zero vendor lock-in</span>
                        <p className="type-body-sm text-foreground">
                          Your notes remain readable plain text forever—never trapped in proprietary
                          JSON blobs.
                        </p>
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        [[WikiLinks]] • YAML Frontmatter • Offline First
                      </p>
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>
          )}

          {activeStage === "blocks" && (
            <TabsContent value="blocks" key="blocks" className="mt-2">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="border border-border bg-card shadow-sm ring-0">
                  <CardHeader className="border-b border-border/70 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-sm">
                        Structured Tracker &amp; Modular Blocks
                      </CardTitle>
                      <span className="type-eyebrow text-brand-purple">
                        Click a status to toggle
                      </span>
                    </div>
                    <CardDescription>
                      The exact same `.md` properties render into interactive tables, checklists,
                      and task trackers automatically.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="overflow-x-auto rounded-lg border border-border bg-surface/50">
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
                                    task.done
                                      ? "text-muted-foreground line-through"
                                      : "text-foreground"
                                  }
                                >
                                  {task.title}
                                </span>
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {task.workspace}
                              </TableCell>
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
              </motion.div>
            </TabsContent>
          )}

          {activeStage === "canvas" && (
            <TabsContent value="canvas" key="canvas" className="mt-2">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="border border-border bg-card shadow-sm ring-0">
                  <CardHeader className="border-b border-border/70 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-sm">
                        Freehand Visual Canvas (Bidirectional Sync)
                      </CardTitle>
                      <span className="type-eyebrow text-brand-purple">Excalidraw-style Flow</span>
                    </div>
                    <CardDescription>
                      Drag notes onto a visual board, sketch connections, and jump straight back
                      into the underlying Markdown block.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="relative overflow-hidden rounded-lg border border-border bg-surface p-5">
                      <div className="grid items-center gap-4 md:grid-cols-5">
                        <motion.div
                          whileHover={{ y: -3 }}
                          transition={{
                            type: "spring",
                            stiffness: 360,
                            damping: 26,
                          }}
                          className="rounded-lg border border-border bg-card p-3.5 shadow-sm md:col-span-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-brand-purple">note.md</span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              Source
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-medium text-foreground">
                            Scene 04: Character Arc
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Synced directly with [[Worldbuilding]]
                          </p>
                        </motion.div>

                        <div className="flex items-center justify-center md:col-span-1">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 120 24"
                            className="h-6 w-24 text-brand-purple"
                          >
                            <motion.path
                              d="M4 12 H108"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeDasharray="6 6"
                              animate={{ strokeDashoffset: [0, -24] }}
                              transition={{
                                repeat: Infinity,
                                duration: 1.5,
                                ease: "linear",
                              }}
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

                        <motion.div
                          whileHover={{ y: -3 }}
                          transition={{
                            type: "spring",
                            stiffness: 360,
                            damping: 26,
                          }}
                          className="rounded-lg border border-dashed border-brand-purple/50 bg-card p-3.5 shadow-sm md:col-span-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-brand-purple">sketch-node</span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              Canvas
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-medium text-foreground">
                            Plot Beat Flow &amp; Mind Map
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <span>Double-click to edit block</span>
                            <PikaIcon icon={ArrowRightIcon} aria-hidden="true" />
                          </p>
                        </motion.div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>
          )}
        </AnimatePresence>
      </Tabs>
    </div>
  );
}
