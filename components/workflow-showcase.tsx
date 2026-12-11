"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CheckTickCircleIcon,
  CopyIcon,
  DeleteDustbin01Icon,
  File02Icon,
  GridDashboard02Icon,
  LinkChainHorizontalIcon,
  MultipleCrossCancelIcon,
  PaintBrushIcon,
  PlusIcon,
  RefreshIcon,
  ThreeDotsMenuVerticalIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type WorkflowStage = "markdown" | "blocks" | "canvas";
type TaskFilter = "all" | "open" | "done";

type DemoTask = {
  id: string;
  title: string;
  workspace: string;
  done: boolean;
  sketch: string;
  /** Canvas card centre, as a percentage of the canvas box. */
  x: number;
  y: number;
};

const WORKSPACES = ["Student Vault", "Home Hub", "Script Draft"] as const;

const MAX_TASKS = 6;

const INITIAL_TASKS: DemoTask[] = [
  {
    id: "exam",
    title: "Exam Revision Notes",
    workspace: "Student Vault",
    done: true,
    sketch: "neural-diagram.canvas",
    x: 24,
    y: 24,
  },
  {
    id: "family",
    title: "Family Weekly Meal & Budget",
    workspace: "Home Hub",
    done: false,
    sketch: "pantry-map.canvas",
    x: 50,
    y: 64,
  },
  {
    id: "script",
    title: "Act II — Turning Point Beat",
    workspace: "Script Draft",
    done: false,
    sketch: "arc-timeline.canvas",
    x: 76,
    y: 28,
  },
];

const INITIAL_TITLE = "Cognitive Systems — Study & Script Hub";
const INITIAL_TAGS = ["study", "screenplay", "canvas"];
const INITIAL_LINK_TARGET = "Memory Systems";
const INITIAL_LINK_NOTE = "link notes cleanly";

const NEW_TASK_SLOTS: Array<{ x: number; y: number }> = [
  { x: 50, y: 32 },
  { x: 26, y: 74 },
  { x: 74, y: 70 },
  { x: 36, y: 44 },
  { x: 64, y: 48 },
  { x: 50, y: 78 },
];

const STAGE_META: Record<WorkflowStage, { file: string }> = {
  markdown: { file: "vault/semester-plan.md" },
  blocks: { file: "view://semester-plan?view=blocks" },
  canvas: { file: "canvas://scene-flow.canvas" },
};

function buildMarkdown({
  title,
  tags,
  linkTarget,
  linkNote,
  tasks,
}: {
  title: string;
  tags: string[];
  linkTarget: string;
  linkNote: string;
  tasks: DemoTask[];
}): string {
  const lines = [
    "---",
    `tags: [${tags.join(", ")}]`,
    "---",
    "",
    `# ${title.trim() || "Untitled note"}`,
    "",
    "## Key Ideas",
    `- [[${linkTarget.trim() || "Untitled"}]] — ${linkNote.trim() || "…"}`,
    ...tasks.map((task) => `- [${task.done ? "x" : " "}] ${task.title.trim() || "Untitled task"}`),
    "",
    "> [!canvas] Embed: ./sketches/scene-flow.canvas",
  ];
  return lines.join("\n");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const selectClassName =
  "h-8 shrink-0 rounded-lg border border-input bg-background px-2 text-sm text-foreground dark:bg-input/30";

export function WorkflowShowcase(): React.ReactNode {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const canvasRef = React.useRef<HTMLDivElement | null>(null);
  const idCounterRef = React.useRef(100);
  const announceCounterRef = React.useRef(0);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragRef = React.useRef<{
    id: string;
    title: string;
    offsetX: number;
    offsetY: number;
    halfW: number;
    halfH: number;
    cleanup: () => void;
  } | null>(null);

  const [activeStage, setActiveStage] = React.useState<WorkflowStage>("markdown");
  const [tasks, setTasks] = React.useState<DemoTask[]>(INITIAL_TASKS);
  const [title, setTitle] = React.useState(INITIAL_TITLE);
  const [tags, setTags] = React.useState<string[]>(INITIAL_TAGS);
  const [tagDraft, setTagDraft] = React.useState("");
  const [linkTarget, setLinkTarget] = React.useState(INITIAL_LINK_TARGET);
  const [linkNote, setLinkNote] = React.useState(INITIAL_LINK_NOTE);
  const [filter, setFilter] = React.useState<TaskFilter>("all");
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string>(INITIAL_TASKS[0].id);
  const [editingNodeId, setEditingNodeId] = React.useState<string | null>(null);
  const [nodeDraft, setNodeDraft] = React.useState("");
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [lastAction, setLastAction] = React.useState(
    "Make a change anywhere — it appears in the other two views.",
  );
  const [announcement, setAnnouncement] = React.useState<{ key: number; message: string }>({
    key: 0,
    message: "",
  });

  React.useEffect(() => {
    return () => {
      dragRef.current?.cleanup();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const announce = React.useCallback((message: string) => {
    announceCounterRef.current += 1;
    setAnnouncement({ key: announceCounterRef.current, message });
    setLastAction(message);
  }, []);

  const markdown = React.useMemo(
    () => buildMarkdown({ title, tags, linkTarget, linkNote, tasks }),
    [title, tags, linkTarget, linkNote, tasks],
  );

  const doneCount = tasks.filter((task) => task.done).length;
  const progress = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  const selectedTask = tasks.find((task) => task.id === selectedId) ?? null;
  const visibleTasks = tasks.filter((task) => {
    if (filter === "open") return !task.done;
    if (filter === "done") return task.done;
    return true;
  });
  const atTaskLimit = tasks.length >= MAX_TASKS;

  const updateTask = React.useCallback((taskId: string, patch: Partial<DemoTask>) => {
    setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, ...patch } : task)));
  }, []);

  const toggleTask = React.useCallback(
    (task: DemoTask) => {
      updateTask(task.id, { done: !task.done });
      announce(
        task.done
          ? `“${task.title}” reopened — synced everywhere.`
          : `“${task.title}” marked done — synced everywhere.`,
      );
    },
    [announce, updateTask],
  );

  const addTask = React.useCallback(
    (rawTitle: string): DemoTask | null => {
      const trimmed = rawTitle.trim();
      if (!trimmed || tasks.length >= MAX_TASKS) return null;
      idCounterRef.current += 1;
      const slot = NEW_TASK_SLOTS[tasks.length % NEW_TASK_SLOTS.length];
      const task: DemoTask = {
        id: `task-${idCounterRef.current}`,
        title: trimmed,
        workspace: WORKSPACES[0],
        done: false,
        sketch: `${
          trimmed
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "idea"
        }.canvas`,
        x: slot.x,
        y: slot.y,
      };
      setTasks((prev) => [...prev, task]);
      setSelectedId(task.id);
      announce(`“${trimmed}” added — find it in every view.`);
      return task;
    },
    [announce, tasks.length],
  );

  const deleteTask = React.useCallback(
    (task: DemoTask) => {
      setTasks((prev) => {
        const next = prev.filter((item) => item.id !== task.id);
        setSelectedId(next[0]?.id ?? "");
        return next;
      });
      setEditingNodeId((prev) => (prev === task.id ? null : prev));
      announce(`“${task.title}” removed from this demo note.`);
    },
    [announce],
  );

  const resetDemo = React.useCallback(() => {
    setTasks(INITIAL_TASKS.map((task) => ({ ...task })));
    setTitle(INITIAL_TITLE);
    setTags(INITIAL_TAGS);
    setTagDraft("");
    setLinkTarget(INITIAL_LINK_TARGET);
    setLinkNote(INITIAL_LINK_NOTE);
    setFilter("all");
    setNewTaskTitle("");
    setSelectedId(INITIAL_TASKS[0].id);
    setEditingNodeId(null);
    setCopied(false);
    announce("Demo reset to the sample note.");
  }, [announce]);

  const copyMarkdown = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      announce("Copied — this is exactly what your .md file would contain.");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      announce("Copy didn't work here — the .md preview is selectable text.");
    }
  }, [announce, markdown]);

  const addTag = React.useCallback(() => {
    const normalized = tagDraft.trim().toLowerCase().replace(/\s+/g, "-").replace(/^#/, "");
    if (!normalized) return;
    setTags((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
    setTagDraft("");
  }, [tagDraft]);

  /** Clamp a card centre (percent) so the whole card stays inside the canvas. */
  const clampTaskPosition = React.useCallback((taskId: string, x: number, y: number) => {
    const canvas = canvasRef.current;
    const node = canvas?.querySelector<HTMLElement>(`[data-node-id="${taskId}"]`);
    if (!canvas || !node) return { x: clamp(x, 8, 92), y: clamp(y, 10, 90) };
    const rect = canvas.getBoundingClientRect();
    const halfW = (node.offsetWidth / rect.width) * 50;
    const halfH = (node.offsetHeight / rect.height) * 50;
    return {
      x: clamp(x, halfW + 1, 100 - halfW - 1),
      y: clamp(y, halfH + 1, 100 - halfH - 1),
    };
  }, []);

  const moveTask = React.useCallback(
    (taskId: string, x: number, y: number) => {
      const next = clampTaskPosition(taskId, x, y);
      updateTask(taskId, next);
    },
    [clampTaskPosition, updateTask],
  );

  const startDrag = React.useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, task: DemoTask) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const node = event.currentTarget.closest<HTMLElement>("[data-node-root]");
      const halfW = node ? (node.offsetWidth / rect.width) * 50 : 8;
      const halfH = node ? (node.offsetHeight / rect.height) * 50 : 10;
      const offsetX = ((event.clientX - rect.left) / rect.width) * 100 - task.x;
      const offsetY = ((event.clientY - rect.top) / rect.height) * 100 - task.y;

      const onMove = (moveEvent: PointerEvent) => {
        const drag = dragRef.current;
        const box = canvasRef.current;
        if (!drag || !box) return;
        const boxRect = box.getBoundingClientRect();
        moveTask(
          drag.id,
          ((moveEvent.clientX - boxRect.left) / boxRect.width) * 100 - drag.offsetX,
          ((moveEvent.clientY - boxRect.top) / boxRect.height) * 100 - drag.offsetY,
        );
      };
      const onEnd = () => {
        const drag = dragRef.current;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        dragRef.current = null;
        setDraggingId(null);
        if (drag) announce(`“${drag.title}” moved.`);
      };

      dragRef.current?.cleanup();
      dragRef.current = {
        id: task.id,
        title: task.title,
        offsetX,
        offsetY,
        halfW,
        halfH,
        cleanup: onEnd,
      };
      setSelectedId(task.id);
      setDraggingId(task.id);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    },
    [announce, moveTask],
  );

  const moveTaskByKey = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, task: DemoTask) => {
      const step = event.shiftKey ? 6 : 2;
      const deltas: Record<string, { dx: number; dy: number; label: string }> = {
        ArrowLeft: { dx: -step, dy: 0, label: "moved left" },
        ArrowRight: { dx: step, dy: 0, label: "moved right" },
        ArrowUp: { dx: 0, dy: -step, label: "moved up" },
        ArrowDown: { dx: 0, dy: step, label: "moved down" },
      };
      const delta = deltas[event.key];
      if (!delta) return;
      event.preventDefault();
      moveTask(task.id, task.x + delta.dx, task.y + delta.dy);
      announce(`“${task.title}” ${delta.label}.`);
    },
    [announce, moveTask],
  );

  const startEditingNode = (task: DemoTask) => {
    setSelectedId(task.id);
    setEditingNodeId(task.id);
    setNodeDraft(task.title);
  };

  const commitEditingNode = (task: DemoTask) => {
    const trimmed = nodeDraft.trim();
    if (trimmed && trimmed !== task.title) updateTask(task.id, { title: trimmed });
    setEditingNodeId(null);
  };

  const currentMeta = STAGE_META[activeStage];

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Visually hidden status announcements for screen-reader users. */}
      <output className="sr-only" aria-live="polite">
        <span key={announcement.key}>{announcement.message}</span>
      </output>

      <header className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(17rem,0.9fr)] md:items-end md:gap-8">
        <h2 className="type-heading max-w-[20ch] text-balance text-foreground sm:text-4xl">
          Try it yourself — right here.
        </h2>
        <p className="type-body-sm max-w-[54ch] text-pretty text-muted-foreground md:justify-self-end">
          This is a working mini-vault, not a tour. Type in the note, tick a task, drag a card —
          every change syncs across Write, Blocks and Canvas. Nothing leaves this tab: no account,
          no vault to set up.
        </p>
      </header>

      <Tabs
        className="flex flex-col gap-3"
        value={activeStage}
        onValueChange={(value) => setActiveStage(value as WorkflowStage)}
      >
        {/* Toolbar height never depends on the active tab. */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <TabsList
            aria-label="Choose a demo view"
            className="grid h-10 w-full grid-cols-3 gap-1 bg-surface p-1 ring-1 ring-border sm:w-auto"
          >
            <TabsTrigger
              value="markdown"
              className="min-w-0 gap-1.5 px-1.5 text-xs sm:px-3 sm:text-sm"
            >
              <PikaIcon icon={File02Icon} aria-hidden="true" />
              <span>
                <span className="sm:hidden">Write</span>
                <span className="hidden sm:inline">Write .md</span>
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="blocks"
              className="min-w-0 gap-1.5 px-1.5 text-xs sm:px-3 sm:text-sm"
            >
              <PikaIcon icon={GridDashboard02Icon} aria-hidden="true" />
              <span>Blocks</span>
            </TabsTrigger>
            <TabsTrigger
              value="canvas"
              className="min-w-0 gap-1.5 px-1.5 text-xs sm:px-3 sm:text-sm"
            >
              <PikaIcon icon={PaintBrushIcon} aria-hidden="true" />
              <span>Canvas</span>
            </TabsTrigger>
          </TabsList>

          {/* Fixed-width chip: the active file changes, the layout doesn't. */}
          <span className="inline-flex h-8 w-full min-w-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 font-mono text-xs text-muted-foreground sm:w-64">
            <PikaIcon icon={LinkChainHorizontalIcon} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{currentMeta.file}</span>
          </span>
        </div>

        {/*
          Fixed-height stage: every panel is stacked in this same box, so
          switching tabs can never change the height of the section.
          Overflow scrolls inside a panel, never the page.
        */}
        <div className="relative h-[36rem] sm:h-[29rem] lg:h-[27rem]">
          {/* Write ---------------------------------------------------------- */}
          <TabsContent value="markdown" className="absolute inset-0 mt-0">
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-3 sm:px-4">
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                  semester-plan<span className="text-brand-purple">.md</span> — edit me
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={copyMarkdown}
                  className="w-[6.5rem] shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <PikaIcon
                    icon={copied ? CheckTickCircleIcon : CopyIcon}
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  {copied ? "Copied" : "Copy .md"}
                </Button>
              </div>

              <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
                {/* Editor */}
                <div className="flex flex-col gap-4 p-4 md:min-h-0 md:overflow-y-auto">
                  <div className="rounded-lg border border-border bg-surface/60 p-3 font-mono text-xs">
                    <p className="text-muted-foreground">---</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-foreground">tags:</span>
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex h-6 items-center gap-1 rounded-full bg-brand-purple-soft py-0.5 pr-1.5 pl-2.5 text-brand-purple"
                        >
                          {tag}
                          <button
                            type="button"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() => {
                              setTags((prev) => prev.filter((item) => item !== tag));
                              announce(`Tag “${tag}” removed from the frontmatter.`);
                            }}
                            className="flex size-4 items-center justify-center rounded-full hover:bg-brand-purple/15"
                          >
                            <PikaIcon
                              icon={MultipleCrossCancelIcon}
                              className="size-3"
                              aria-hidden="true"
                            />
                          </button>
                        </span>
                      ))}
                      <Input
                        value={tagDraft}
                        onChange={(event) => setTagDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            addTag();
                          }
                        }}
                        aria-label="Add a tag, then press Enter"
                        placeholder="add tag"
                        className="h-6 w-28 border-transparent bg-transparent px-1.5 font-mono text-xs shadow-none hover:border-input focus-visible:border-ring"
                      />
                    </div>
                    <p className="mt-1.5 text-muted-foreground">---</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="font-mono text-lg text-brand-purple">
                      #
                    </span>
                    <label htmlFor={`${uid}-title`} className="sr-only">
                      Note title
                    </label>
                    <Input
                      id={`${uid}-title`}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      className="h-9 border-transparent bg-transparent px-1 text-base font-semibold shadow-none hover:border-input focus-visible:border-ring"
                    />
                  </div>

                  <div>
                    <h3 className="font-mono text-sm font-medium text-foreground">## Key Ideas</h3>
                    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-2 font-mono text-xs text-muted-foreground">
                      <span aria-hidden="true">- [[</span>
                      <label htmlFor={`${uid}-link-target`} className="sr-only">
                        Linked note name
                      </label>
                      <Input
                        id={`${uid}-link-target`}
                        value={linkTarget}
                        onChange={(event) => setLinkTarget(event.target.value)}
                        className="h-7 w-36 border-transparent bg-transparent px-1 font-mono text-xs text-brand-purple shadow-none hover:border-input focus-visible:border-ring"
                      />
                      <span aria-hidden="true">]] —</span>
                      <label htmlFor={`${uid}-link-note`} className="sr-only">
                        Link description
                      </label>
                      <Input
                        id={`${uid}-link-note`}
                        value={linkNote}
                        onChange={(event) => setLinkNote(event.target.value)}
                        className="h-7 min-w-28 flex-1 border-transparent bg-transparent px-1 font-mono text-xs shadow-none hover:border-input focus-visible:border-ring"
                      />
                    </div>
                  </div>

                  <div>
                    <h3 className="sr-only">Checklist — shared with Blocks and Canvas</h3>
                    {tasks.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No tasks yet. Add one in Blocks — it appears here as a checklist.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {tasks.map((task, index) => (
                          <li key={task.id} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={task.done}
                              onChange={() => toggleTask(task)}
                              aria-label={`Mark “${task.title}” ${task.done ? "not done" : "done"}`}
                              className="size-4 shrink-0"
                            />
                            <label htmlFor={`${uid}-task-${task.id}`} className="sr-only">
                              Task {index + 1} title
                            </label>
                            <Input
                              id={`${uid}-task-${task.id}`}
                              value={task.title}
                              onChange={(event) =>
                                updateTask(task.id, { title: event.target.value })
                              }
                              className={`h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring ${
                                task.done ? "text-muted-foreground line-through" : ""
                              }`}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-3 font-mono text-xs text-muted-foreground">
                      &gt; [!canvas] Embed: ./sketches/scene-flow.canvas
                    </p>
                  </div>
                </div>

                {/* Live .md output */}
                <div className="flex min-h-0 flex-col border-t border-border/70 md:border-t-0 md:border-l">
                  <p className="flex h-9 shrink-0 items-center px-4 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
                    Your file, updated as you type
                  </p>
                  <pre
                    aria-label="Generated Markdown file preview"
                    className="min-h-0 flex-1 overflow-auto bg-surface/60 px-4 pt-1 pb-4 font-mono text-xs leading-6 whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]"
                  >
                    <code>{markdown}</code>
                  </pre>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Blocks --------------------------------------------------------- */}
          <TabsContent value="blocks" className="absolute inset-0 mt-0">
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-3 sm:px-4">
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                  semester-plan<span className="text-brand-purple">.md</span> — as blocks
                </span>
                <div
                  className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface p-0.5 ring-1 ring-border"
                  role="group"
                  aria-label="Filter tasks"
                >
                  {(["all", "open", "done"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                      className={`h-6 rounded-full px-2.5 text-xs font-medium capitalize transition-colors ${
                        filter === value
                          ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>

              <div className="shrink-0 px-3 pt-3 sm:px-4">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <p className="font-medium text-foreground">
                    {tasks.length === 0 ? "No tasks yet" : `${doneCount} of ${tasks.length} done`}
                    {atTaskLimit ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · demo holds {MAX_TASKS} — reset to start over
                      </span>
                    ) : null}
                  </p>
                  <p className="font-mono text-muted-foreground">{progress}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Demo tasks completed"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-brand-purple transition-[width] duration-300 motion-reduce:transition-none"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1 sm:px-3">
                {visibleTasks.length === 0 ? (
                  <p className="px-2 py-10 text-center text-sm text-muted-foreground">
                    {tasks.length === 0
                      ? "This demo note has no tasks. Add your first one below."
                      : filter === "done"
                        ? "Nothing done yet — tick a task in Write or here."
                        : "Nothing open — everything's done. Nice."}
                  </p>
                ) : (
                  <ul>
                    {visibleTasks.map((task, index) => (
                      <li
                        key={task.id}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 border-b border-border/60 py-2 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_9.5rem_minmax(0,9rem)_auto]"
                      >
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={() => toggleTask(task)}
                          aria-label={`Mark “${task.title}” ${task.done ? "not done" : "done"}`}
                          className="size-4 shrink-0"
                        />
                        <label htmlFor={`${uid}-block-${task.id}`} className="sr-only">
                          Task {index + 1} title
                        </label>
                        <Input
                          id={`${uid}-block-${task.id}`}
                          value={task.title}
                          onChange={(event) => updateTask(task.id, { title: event.target.value })}
                          className={`h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring ${
                            task.done ? "text-muted-foreground line-through" : ""
                          }`}
                        />
                        <div className="col-span-3 flex items-center gap-2 pl-6 sm:contents sm:pl-0">
                          <label htmlFor={`${uid}-ws-${task.id}`} className="sr-only">
                            Workspace for “{task.title}”
                          </label>
                          <select
                            id={`${uid}-ws-${task.id}`}
                            value={task.workspace}
                            onChange={(event) => {
                              updateTask(task.id, { workspace: event.target.value });
                              announce(`“${task.title}” moved to ${event.target.value}.`);
                            }}
                            className={selectClassName}
                          >
                            {WORKSPACES.map((workspace) => (
                              <option key={workspace} value={workspace}>
                                {workspace}
                              </option>
                            ))}
                          </select>
                          <span
                            className="min-w-0 truncate font-mono text-[11px] text-muted-foreground"
                            title={task.sketch}
                          >
                            {task.sketch}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete “${task.title}”`}
                          onClick={() => deleteTask(task)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <PikaIcon icon={DeleteDustbin01Icon} aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form
                className="flex shrink-0 items-center gap-2 border-t border-border/70 p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (addTask(newTaskTitle)) setNewTaskTitle("");
                }}
              >
                <label htmlFor={`${uid}-new-task`} className="sr-only">
                  New task title
                </label>
                <Input
                  id={`${uid}-new-task`}
                  value={newTaskTitle}
                  onChange={(event) => setNewTaskTitle(event.target.value)}
                  placeholder="Add a task — try “Revise chapter 4”"
                  className="h-9 flex-1"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={!newTaskTitle.trim() || atTaskLimit}
                  className="shrink-0"
                >
                  <PikaIcon icon={PlusIcon} data-icon="inline-start" aria-hidden="true" />
                  Add
                </Button>
              </form>
            </div>
          </TabsContent>

          {/* Canvas --------------------------------------------------------- */}
          <TabsContent value="canvas" className="absolute inset-0 mt-0">
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-3 sm:px-4">
                <p className="min-w-0 truncate text-xs text-muted-foreground">
                  Drag a card
                  <span className="hidden sm:inline">
                    , or focus its dots and use the arrow keys
                  </span>
                  <span className="sm:hidden"> — drag a card</span>
                  <span className="hidden md:inline">. Double-click a title to rename it.</span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={atTaskLimit}
                  onClick={() => {
                    const task = addTask("New idea");
                    if (task) startEditingNode(task);
                  }}
                  className="shrink-0"
                >
                  <PikaIcon icon={PlusIcon} data-icon="inline-start" aria-hidden="true" />
                  Add idea
                </Button>
              </div>

              <div
                ref={canvasRef}
                className="relative min-h-0 flex-1 overflow-hidden bg-surface/50"
                style={{
                  backgroundImage: "radial-gradient(var(--rail) 1px, transparent 1px)",
                  backgroundSize: "22px 22px",
                }}
              >
                {tasks.length > 1 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 h-full w-full"
                  >
                    {tasks.slice(0, -1).map((task, index) => {
                      const next = tasks[index + 1];
                      const selected = task.id === selectedId || next.id === selectedId;
                      return (
                        <line
                          key={task.id}
                          x1={task.x}
                          y1={task.y}
                          x2={next.x}
                          y2={next.y}
                          strokeWidth={selected ? 2 : 1.5}
                          strokeDasharray="5 4"
                          vectorEffect="non-scaling-stroke"
                          className={selected ? "stroke-brand-purple" : "stroke-brand-purple/35"}
                        />
                      );
                    })}
                  </svg>
                ) : null}

                {tasks.map((task) => (
                  <div
                    key={task.id}
                    data-node-root={task.id}
                    data-node-id={task.id}
                    onPointerDown={() => setSelectedId(task.id)}
                    className={`absolute w-36 max-w-[46%] -translate-x-1/2 -translate-y-1/2 sm:w-44 ${
                      draggingId === task.id ? "z-20" : "z-10"
                    }`}
                    style={{ left: `${task.x}%`, top: `${task.y}%` }}
                  >
                    <div
                      className={`rounded-lg border bg-card p-2.5 transition-shadow ${
                        task.id === selectedId
                          ? "border-brand-purple/60 ring-2 ring-brand-purple/40"
                          : "border-border"
                      } ${draggingId === task.id ? "shadow-lg" : "shadow-sm"}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="min-w-0 truncate font-mono text-[10px] leading-4 text-muted-foreground">
                          {task.workspace}
                        </p>
                        <button
                          type="button"
                          aria-label={`Move “${task.title}”. Drag it, or use the arrow keys to move.`}
                          onPointerDown={(event) => startDrag(event, task)}
                          onKeyDown={(event) => moveTaskByKey(event, task)}
                          className={`-mt-1 -mr-1 flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground select-none hover:bg-surface hover:text-foreground active:cursor-grabbing [touch-action:none] [-webkit-user-select:none] ${
                            draggingId === task.id
                              ? "cursor-grabbing bg-surface text-foreground"
                              : ""
                          }`}
                        >
                          <PikaIcon
                            icon={ThreeDotsMenuVerticalIcon}
                            className="size-4"
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {editingNodeId === task.id ? (
                        <>
                          <label htmlFor={`${uid}-node-${task.id}`} className="sr-only">
                            Rename “{task.title}”
                          </label>
                          <Input
                            id={`${uid}-node-${task.id}`}
                            autoFocus
                            value={nodeDraft}
                            onChange={(event) => setNodeDraft(event.target.value)}
                            onBlur={() => commitEditingNode(task)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                commitEditingNode(task);
                              } else if (event.key === "Escape") {
                                setNodeDraft(task.title);
                                setEditingNodeId(null);
                              }
                            }}
                            className="mt-1 h-8 px-1.5 text-sm"
                          />
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedId(task.id)}
                          onDoubleClick={() => startEditingNode(task)}
                          aria-label={`${task.title} — select to edit below, double-click to rename`}
                          className="mt-0.5 line-clamp-2 w-full cursor-pointer text-left text-sm font-medium text-foreground"
                        >
                          {task.title}
                        </button>
                      )}

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          aria-label={`Mark “${task.title}” ${task.done ? "not done" : "done"}`}
                          aria-pressed={task.done}
                          onClick={() => toggleTask(task)}
                          className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 font-mono text-[11px] ${
                            task.done
                              ? "border-brand-purple/30 bg-brand-purple-soft text-brand-purple"
                              : "border-border text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {task.done ? (
                            <PikaIcon
                              icon={CheckTickCircleIcon}
                              className="size-3"
                              aria-hidden="true"
                            />
                          ) : null}
                          {task.done ? "Done" : "Open"}
                        </button>
                        <span className="truncate font-mono text-[10px] text-muted-foreground">
                          .md synced
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {tasks.length === 0 ? (
                  <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
                    The board is empty. Add an idea above, or bring a task back from Blocks.
                  </p>
                ) : null}
              </div>

              <div className="flex min-h-12 shrink-0 items-center gap-2 border-t border-border/70 px-3 py-2 sm:px-4">
                {selectedTask ? (
                  <>
                    <label htmlFor={`${uid}-canvas-title`} className="sr-only">
                      Selected card title
                    </label>
                    <Input
                      id={`${uid}-canvas-title`}
                      value={selectedTask.title}
                      onChange={(event) =>
                        updateTask(selectedTask.id, { title: event.target.value })
                      }
                      className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring"
                    />
                    <label htmlFor={`${uid}-canvas-ws`} className="sr-only">
                      Workspace for selected card
                    </label>
                    <select
                      id={`${uid}-canvas-ws`}
                      value={selectedTask.workspace}
                      onChange={(event) => {
                        updateTask(selectedTask.id, { workspace: event.target.value });
                        announce(`“${selectedTask.title}” moved to ${event.target.value}.`);
                      }}
                      className={`${selectClassName} w-32 sm:w-40`}
                    >
                      {WORKSPACES.map((workspace) => (
                        <option key={workspace} value={workspace}>
                          {workspace}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Select a card to edit it here — or just drag it.
                  </p>
                )}
              </div>
            </div>
          </TabsContent>
        </div>

        {/* Fixed-height sync status + reset: text changes, height doesn't. */}
        <div className="flex h-10 items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3">
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <PikaIcon
              icon={CheckTickCircleIcon}
              className="size-4 shrink-0 text-brand-purple"
              aria-hidden="true"
            />
            <span className="truncate">
              <span className="font-medium text-foreground">Synced across all three views.</span>{" "}
              {lastAction}
            </span>
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetDemo}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <PikaIcon icon={RefreshIcon} data-icon="inline-start" aria-hidden="true" />
            Reset demo
          </Button>
        </div>
      </Tabs>
    </div>
  );
}
