"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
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
  done: boolean;
};

type DemoNote = {
  id: string;
  title: string;
  body: string;
  tags: string[];
  tasks: DemoTask[];
  /** Ids of linked notes. Links are always stored in both directions. */
  links: string[];
  /** Canvas card centre, as a percentage of the canvas box. */
  x: number;
  y: number;
};

const MAX_NOTES = 6;
const MAX_TASKS_PER_NOTE = 6;

const INITIAL_NOTES: DemoNote[] = [
  {
    id: "semester-plan",
    title: "Cognitive Systems — Study & Script Hub",
    body: "Weekly plan connecting study notes, script beats and revision tasks in one place.",
    tags: ["study", "screenplay", "canvas"],
    tasks: [
      { id: "exam", title: "Exam Revision Notes", done: true },
      { id: "family", title: "Family Weekly Meal & Budget", done: false },
      { id: "script", title: "Act II — Turning Point Beat", done: false },
    ],
    links: ["memory-systems", "scene-flow"],
    x: 22,
    y: 28,
  },
  {
    id: "memory-systems",
    title: "Memory Systems",
    body: "How recall works: encoding, storage and retrieval practice before the exam.",
    tags: ["study"],
    tasks: [
      { id: "flashcards", title: "Flashcards: spaced repetition deck", done: true },
      { id: "summary", title: "Summarise chapter 4 in own words", done: false },
    ],
    links: ["semester-plan"],
    x: 54,
    y: 66,
  },
  {
    id: "scene-flow",
    title: "Scene Flow — Act II",
    body: "Turning-point beat board for the second act, pinned next to the study plan.",
    tags: ["screenplay"],
    tasks: [
      { id: "beat-board", title: "Outline Act II beat board", done: true },
      { id: "characters", title: "Pin character profiles next to scene 04", done: false },
    ],
    links: ["semester-plan"],
    x: 82,
    y: 28,
  },
];

const NEW_NOTE_SLOTS: Array<{ x: number; y: number }> = [
  { x: 50, y: 32 },
  { x: 26, y: 74 },
  { x: 74, y: 70 },
  { x: 36, y: 44 },
  { x: 64, y: 48 },
  { x: 50, y: 78 },
];

function slugify(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "untitled";
}

function cloneNotes(notes: DemoNote[]): DemoNote[] {
  return notes.map((note) => ({
    ...note,
    tags: [...note.tags],
    tasks: note.tasks.map((task) => ({ ...task })),
    links: [...note.links],
  }));
}

function buildMarkdown(note: DemoNote, linkedTitles: string[]): string {
  const lines: string[] = [
    "---",
    `tags: [${note.tags.join(", ")}]`,
    "---",
    "",
    `# ${note.title.trim() || "Untitled note"}`,
    "",
  ];
  if (note.body.trim()) lines.push(note.body.trim(), "");
  if (linkedTitles.length > 0) {
    lines.push("## Links", ...linkedTitles.map((title) => `- [[${title}]]`), "");
  }
  if (note.tasks.length > 0) {
    lines.push(
      "## Tasks",
      ...note.tasks.map(
        (task) => `- [${task.done ? "x" : " "}] ${task.title.trim() || "Untitled task"}`,
      ),
      "",
    );
  }
  return lines.join("\n");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const selectClassName =
  "h-8 shrink-0 rounded-lg border border-input bg-background px-2 text-sm text-foreground dark:bg-input/30";

const textareaClassName =
  "w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30";

export function WorkflowShowcase(): React.ReactNode {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const canvasRef = React.useRef<HTMLDivElement | null>(null);
  const idCounterRef = React.useRef(100);
  const announceCounterRef = React.useRef(0);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTitleRef = React.useRef(false);
  const dragRef = React.useRef<{
    id: string;
    title: string;
    offsetX: number;
    offsetY: number;
    cleanup: () => void;
  } | null>(null);

  const [activeStage, setActiveStage] = React.useState<WorkflowStage>("markdown");
  const [notes, setNotes] = React.useState<DemoNote[]>(() => cloneNotes(INITIAL_NOTES));
  const [activeNoteId, setActiveNoteId] = React.useState<string>(INITIAL_NOTES[0].id);
  const [selectedId, setSelectedId] = React.useState<string>(INITIAL_NOTES[0].id);
  const [tagDraft, setTagDraft] = React.useState("");
  const [filter, setFilter] = React.useState<TaskFilter>("all");
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const [writeLinkTargetId, setWriteLinkTargetId] = React.useState("");
  const [canvasLinkTargetId, setCanvasLinkTargetId] = React.useState("");
  const [editingNodeId, setEditingNodeId] = React.useState<string | null>(null);
  const [nodeDraft, setNodeDraft] = React.useState("");
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [lastAction, setLastAction] = React.useState(
    "Create a note above, link it to another one, then find it on Canvas.",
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

  function announce(message: string) {
    announceCounterRef.current += 1;
    setAnnouncement({ key: announceCounterRef.current, message });
    setLastAction(message);
  }

  const activeNote = notes.find((note) => note.id === activeNoteId) ?? notes[0]!;
  const selectedNote = notes.find((note) => note.id === selectedId) ?? activeNote;
  const otherNotes = notes.filter((note) => note.id !== activeNote.id);
  const writeTarget =
    otherNotes.find((note) => note.id === writeLinkTargetId) ?? otherNotes[0] ?? null;
  const canvasOtherNotes = notes.filter((note) => note.id !== selectedNote.id);
  const canvasTarget =
    canvasOtherNotes.find((note) => note.id === canvasLinkTargetId) ?? canvasOtherNotes[0] ?? null;

  const linkedNotes = activeNote.links
    .map((id) => notes.find((note) => note.id === id))
    .filter((note): note is DemoNote => Boolean(note));

  const markdown = buildMarkdown(
    activeNote,
    linkedNotes.map((note) => note.title),
  );

  const edges: Array<[DemoNote, DemoNote]> = (() => {
    const seen = new Set<string>();
    const pairs: Array<[DemoNote, DemoNote]> = [];
    for (const note of notes) {
      for (const targetId of note.links) {
        const target = notes.find((item) => item.id === targetId);
        if (!target || target.id === note.id) continue;
        const key = [note.id, target.id].sort().join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push([note, target]);
      }
    }
    return pairs;
  })();

  const doneCount = activeNote.tasks.filter((task) => task.done).length;
  const progress =
    activeNote.tasks.length === 0 ? 0 : Math.round((doneCount / activeNote.tasks.length) * 100);
  const visibleTasks = activeNote.tasks.filter((task) => {
    if (filter === "open") return !task.done;
    if (filter === "done") return task.done;
    return true;
  });
  const atNoteLimit = notes.length >= MAX_NOTES;
  const atTaskLimit = activeNote.tasks.length >= MAX_TASKS_PER_NOTE;
  const slug = slugify(activeNote.title);
  const fileLabel =
    activeStage === "markdown"
      ? `vault/${slug}.md`
      : activeStage === "blocks"
        ? `view://${slug}?view=blocks`
        : "canvas://vault-graph.canvas";

  // After creating a note, land in Write with its title selected so typing names it.
  React.useEffect(() => {
    if (!focusTitleRef.current || activeStage !== "markdown") return;
    focusTitleRef.current = false;
    const el = document.getElementById(`${uid}-note-title`) as HTMLInputElement | null;
    el?.focus();
    el?.select();
  }, [activeStage, activeNoteId, uid]);

  function updateNote(noteId: string, patch: Partial<DemoNote>) {
    setNotes((prev) => prev.map((note) => (note.id === noteId ? { ...note, ...patch } : note)));
  }

  function selectNote(noteId: string) {
    setActiveNoteId(noteId);
    setSelectedId(noteId);
    setTagDraft("");
    setNewTaskTitle("");
    setFilter("all");
  }

  function createNote(): DemoNote | null {
    if (notes.length >= MAX_NOTES) return null;
    idCounterRef.current += 1;
    const slot = NEW_NOTE_SLOTS[notes.length % NEW_NOTE_SLOTS.length];
    const note: DemoNote = {
      id: `note-${idCounterRef.current}`,
      title: "Untitled note",
      body: "",
      tags: [],
      tasks: [],
      links: [],
      x: slot.x,
      y: slot.y,
    };
    setNotes((prev) => [...prev, note]);
    selectNote(note.id);
    setActiveStage("markdown");
    focusTitleRef.current = true;
    announce("New note created — give it a title, write in the body, then link it to a note.");
    return note;
  }

  function openNote(noteId: string) {
    const note = notes.find((item) => item.id === noteId);
    if (!note) return;
    selectNote(noteId);
    setActiveStage("markdown");
    announce(`Opened “${note.title}” in Write.`);
  }

  function deleteActiveNote() {
    if (notes.length <= 1) return;
    const deleted = activeNote;
    const remaining = notes.filter((note) => note.id !== deleted.id);
    setNotes(
      remaining.map((note) => ({
        ...note,
        links: note.links.filter((id) => id !== deleted.id),
      })),
    );
    selectNote(remaining[0]!.id);
    setEditingNodeId((prev) => (prev === deleted.id ? null : prev));
    announce(`Deleted “${deleted.title}”. Its links were removed from every note.`);
  }

  function toggleLink(fromId: string, toId: string) {
    if (fromId === toId) return;
    const from = notes.find((note) => note.id === fromId);
    const to = notes.find((note) => note.id === toId);
    if (!from || !to) return;
    const alreadyLinked = from.links.includes(toId);
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id === fromId) {
          return {
            ...note,
            links: alreadyLinked ? note.links.filter((id) => id !== toId) : [...note.links, toId],
          };
        }
        if (note.id === toId) {
          return {
            ...note,
            links: alreadyLinked
              ? note.links.filter((id) => id !== fromId)
              : [...note.links, fromId],
          };
        }
        return note;
      }),
    );
    announce(
      alreadyLinked
        ? `Unlinked “${from.title}” and “${to.title}”.`
        : `Linked “${from.title}” and “${to.title}” — see the line on Canvas.`,
    );
  }

  function toggleTask(task: DemoTask) {
    setNotes((prev) =>
      prev.map((note) =>
        note.id !== activeNote.id
          ? note
          : {
              ...note,
              tasks: note.tasks.map((item) =>
                item.id === task.id ? { ...item, done: !item.done } : item,
              ),
            },
      ),
    );
    announce(
      task.done
        ? `“${task.title}” reopened in “${activeNote.title}”.`
        : `“${task.title}” marked done in “${activeNote.title}”.`,
    );
  }

  function addTask(rawTitle: string): boolean {
    const trimmed = rawTitle.trim();
    if (!trimmed || activeNote.tasks.length >= MAX_TASKS_PER_NOTE) return false;
    idCounterRef.current += 1;
    const task: DemoTask = { id: `task-${idCounterRef.current}`, title: trimmed, done: false };
    setNotes((prev) =>
      prev.map((note) =>
        note.id === activeNote.id ? { ...note, tasks: [...note.tasks, task] } : note,
      ),
    );
    announce(`Task “${trimmed}” added to “${activeNote.title}”.`);
    return true;
  }

  function deleteTask(task: DemoTask) {
    setNotes((prev) =>
      prev.map((note) =>
        note.id !== activeNote.id
          ? note
          : { ...note, tasks: note.tasks.filter((item) => item.id !== task.id) },
      ),
    );
    announce(`Task “${task.title}” removed from “${activeNote.title}”.`);
  }

  function resetDemo() {
    setNotes(cloneNotes(INITIAL_NOTES));
    selectNote(INITIAL_NOTES[0].id);
    setEditingNodeId(null);
    setCopied(false);
    announce("Demo reset to the three sample notes.");
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      announce(`Copied ${slug}.md — this is exactly what the file would contain.`);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      announce("Copy didn't work here — the .md preview is selectable text.");
    }
  }

  function addTag() {
    const normalized = tagDraft.trim().toLowerCase().replace(/\s+/g, "-").replace(/^#/, "");
    if (!normalized || activeNote.tags.includes(normalized)) {
      setTagDraft("");
      return;
    }
    updateNote(activeNote.id, { tags: [...activeNote.tags, normalized] });
    setTagDraft("");
  }

  /** Clamp a card centre (percent) so the whole card stays inside the canvas. */
  function clampNotePosition(noteId: string, x: number, y: number) {
    const canvas = canvasRef.current;
    const node = canvas?.querySelector<HTMLElement>(`[data-node-id="${noteId}"]`);
    if (!canvas || !node) return { x: clamp(x, 8, 92), y: clamp(y, 10, 90) };
    const rect = canvas.getBoundingClientRect();
    const halfW = (node.offsetWidth / rect.width) * 50;
    const halfH = (node.offsetHeight / rect.height) * 50;
    return {
      x: clamp(x, halfW + 1, 100 - halfW - 1),
      y: clamp(y, halfH + 1, 100 - halfH - 1),
    };
  }

  function moveNote(noteId: string, x: number, y: number) {
    updateNote(noteId, clampNotePosition(noteId, x, y));
  }

  function startDrag(event: React.PointerEvent<HTMLButtonElement>, note: DemoNote) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const offsetX = ((event.clientX - rect.left) / rect.width) * 100 - note.x;
    const offsetY = ((event.clientY - rect.top) / rect.height) * 100 - note.y;

    const onMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      const box = canvasRef.current;
      if (!drag || !box) return;
      const boxRect = box.getBoundingClientRect();
      moveNote(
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
      if (drag) announce(`“${drag.title}” moved on the canvas.`);
    };

    dragRef.current?.cleanup();
    dragRef.current = { id: note.id, title: note.title, offsetX, offsetY, cleanup: onEnd };
    setSelectedId(note.id);
    setDraggingId(note.id);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }

  function moveNoteByKey(event: React.KeyboardEvent<HTMLButtonElement>, note: DemoNote) {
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
    moveNote(note.id, note.x + delta.dx, note.y + delta.dy);
    announce(`“${note.title}” ${delta.label}.`);
  }

  const startEditingNode = (note: DemoNote) => {
    setSelectedId(note.id);
    setEditingNodeId(note.id);
    setNodeDraft(note.title);
  };

  const commitEditingNode = (note: DemoNote) => {
    const trimmed = nodeDraft.trim();
    if (trimmed && trimmed !== note.title) updateNote(note.id, { title: trimmed });
    setEditingNodeId(null);
  };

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
          A working mini-vault, not a tour. Create your own notes, write in them, tick tasks, link
          notes together and drag them around the canvas. Everything lives only in this tab — no
          account, no vault to set up.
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
            <span className="truncate">{fileLabel}</span>
          </span>
        </div>

        {/* Note switcher + creator. Fixed height in every view. */}
        <div className="flex h-10 items-center gap-2">
          <span className="shrink-0 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
            Notes
          </span>
          <div
            role="group"
            aria-label="Demo notes — choose the active note"
            className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto"
          >
            {notes.map((note) => {
              const isActive = note.id === activeNote.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => selectNote(note.id)}
                  className={`inline-flex h-7 max-w-44 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs whitespace-nowrap transition-colors ${
                    isActive
                      ? "border-brand-purple/40 bg-brand-purple-soft font-medium text-brand-purple"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <PikaIcon icon={File02Icon} className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{note.title.trim() || "Untitled note"}</span>
                </button>
              );
            })}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={atNoteLimit}
            onClick={createNote}
            className="shrink-0"
          >
            <PikaIcon icon={PlusIcon} data-icon="inline-start" aria-hidden="true" />
            New note
          </Button>
        </div>

        {/*
          Fixed-height stage: every panel is stacked in this same box, so
          switching tabs or notes can never change the height of the section.
          Overflow scrolls inside a panel, never the page.
        */}
        <div className="relative h-[36rem] sm:h-[29rem] lg:h-[27rem]">
          {/* Write ---------------------------------------------------------- */}
          <TabsContent value="markdown" className="absolute inset-0 mt-0">
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-3 sm:px-4">
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                  {slug}
                  <span className="text-brand-purple">.md</span> — edit me
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={notes.length <= 1}
                    aria-label={`Delete note “${activeNote.title}”`}
                    onClick={deleteActiveNote}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <PikaIcon
                      data-icon="inline-start"
                      icon={DeleteDustbin01Icon}
                      aria-hidden="true"
                    />
                  </Button>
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
              </div>

              <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
                {/* Editor */}
                <div className="flex flex-col gap-4 p-4 md:min-h-0 md:overflow-y-auto">
                  <div className="rounded-lg border border-border bg-surface/60 p-3 font-mono text-xs">
                    <p className="text-muted-foreground">---</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-foreground">tags:</span>
                      {activeNote.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex h-6 items-center gap-1 rounded-md bg-brand-purple-soft py-0.5 pr-1.5 pl-2 text-brand-purple"
                        >
                          {tag}
                          <button
                            type="button"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() => {
                              updateNote(activeNote.id, {
                                tags: activeNote.tags.filter((item) => item !== tag),
                              });
                              announce(`Tag “${tag}” removed from “${activeNote.title}”.`);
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
                            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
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
                    <label htmlFor={`${uid}-note-title`} className="sr-only">
                      Note title
                    </label>
                    <Input
                      id={`${uid}-note-title`}
                      value={activeNote.title}
                      onChange={(event) => updateNote(activeNote.id, { title: event.target.value })}
                      placeholder="Untitled note"
                      className="h-9 border-transparent bg-transparent px-1 text-base font-semibold shadow-none hover:border-input focus-visible:border-ring"
                    />
                  </div>

                  <div>
                    <label htmlFor={`${uid}-note-body`} className="sr-only">
                      Note body
                    </label>
                    <textarea
                      id={`${uid}-note-body`}
                      value={activeNote.body}
                      onChange={(event) => updateNote(activeNote.id, { body: event.target.value })}
                      placeholder="Start writing this note…"
                      rows={3}
                      className={textareaClassName}
                    />
                  </div>

                  <div>
                    <h3 className="font-mono text-sm font-medium text-foreground">## Links</h3>
                    {linkedNotes.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {linkedNotes.map((linked) => (
                          <span
                            key={linked.id}
                            className="inline-flex h-7 items-center rounded-md border border-brand-purple/30 bg-brand-purple-soft pr-1 pl-2 text-xs text-brand-purple"
                          >
                            <button
                              type="button"
                              aria-label={`Open linked note “${linked.title}”`}
                              onClick={() => openNote(linked.id)}
                              className="max-w-40 truncate font-mono hover:underline"
                            >
                              [[{linked.title.trim() || "Untitled note"}]]
                            </button>
                            <button
                              type="button"
                              aria-label={`Unlink “${linked.title}” from “${activeNote.title}”`}
                              onClick={() => toggleLink(activeNote.id, linked.id)}
                              className="ml-1 flex size-5 items-center justify-center rounded-full hover:bg-brand-purple/15"
                            >
                              <PikaIcon
                                icon={MultipleCrossCancelIcon}
                                className="size-3"
                                aria-hidden="true"
                              />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">
                        No links yet.{" "}
                        {otherNotes.length > 0
                          ? "Link another note below — the link works both ways."
                          : "Create another note above, then link it here."}
                      </p>
                    )}
                    {otherNotes.length > 0 ? (
                      <div className="mt-2.5 flex items-center gap-2">
                        <label htmlFor={`${uid}-write-link-target`} className="sr-only">
                          Choose a note to link to “{activeNote.title}”
                        </label>
                        <select
                          id={`${uid}-write-link-target`}
                          value={writeTarget?.id ?? ""}
                          onChange={(event) => setWriteLinkTargetId(event.target.value)}
                          className={`${selectClassName} min-w-0 flex-1`}
                        >
                          {otherNotes.map((note) => (
                            <option key={note.id} value={note.id}>
                              {note.title.trim() || "Untitled note"}
                              {activeNote.links.includes(note.id) ? " — linked" : ""}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!writeTarget || activeNote.links.includes(writeTarget.id)}
                          onClick={() => writeTarget && toggleLink(activeNote.id, writeTarget.id)}
                          className="shrink-0"
                        >
                          <PikaIcon
                            icon={LinkChainHorizontalIcon}
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          Link
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="sr-only">Tasks in this note</h3>
                    {activeNote.tasks.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No tasks in this note yet. Add one in Blocks — it appears here as a
                        checklist.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {activeNote.tasks.map((task, index) => (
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
                                setNotes((prev) =>
                                  prev.map((note) =>
                                    note.id !== activeNote.id
                                      ? note
                                      : {
                                          ...note,
                                          tasks: note.tasks.map((item) =>
                                            item.id === task.id
                                              ? { ...item, title: event.target.value }
                                              : item,
                                          ),
                                        },
                                  ),
                                )
                              }
                              className={`h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring ${
                                task.done ? "text-muted-foreground line-through" : ""
                              }`}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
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
                  {slug}
                  <span className="text-brand-purple">.md</span> — as blocks
                </span>
                <div
                  className="flex shrink-0 items-center gap-0.5 rounded-lg bg-surface p-0.5 ring-1 ring-border"
                  role="group"
                  aria-label="Filter tasks"
                >
                  {(["all", "open", "done"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                      className={`h-6 rounded-md px-2.5 text-xs font-medium capitalize transition-colors ${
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
                    {activeNote.tasks.length === 0
                      ? `No tasks in “${activeNote.title.trim() || "this note"}” yet`
                      : `${doneCount} of ${activeNote.tasks.length} done in this note`}
                    {atTaskLimit ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · demo holds {MAX_TASKS_PER_NOTE} per note
                      </span>
                    ) : null}
                  </p>
                  <p className="font-mono text-muted-foreground">{progress}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Demo tasks completed in the active note"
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
                    {activeNote.tasks.length === 0
                      ? "This note has no tasks. Add your first one below — or write a checklist in Write."
                      : filter === "done"
                        ? "Nothing done yet in this note — tick a task in Write or here."
                        : "Nothing open in this note — everything's done. Nice."}
                  </p>
                ) : (
                  <ul>
                    {visibleTasks.map((task, index) => (
                      <li
                        key={task.id}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/60 py-2 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_6.5rem_auto]"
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
                          onChange={(event) =>
                            setNotes((prev) =>
                              prev.map((note) =>
                                note.id !== activeNote.id
                                  ? note
                                  : {
                                      ...note,
                                      tasks: note.tasks.map((item) =>
                                        item.id === task.id
                                          ? { ...item, title: event.target.value }
                                          : item,
                                      ),
                                    },
                              ),
                            )
                          }
                          className={`h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring ${
                            task.done ? "text-muted-foreground line-through" : ""
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`hidden w-26 text-right font-mono text-[11px] sm:block ${
                            task.done ? "text-brand-purple" : "text-muted-foreground"
                          }`}
                        >
                          {task.done ? "Done" : "In progress"}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete “${task.title}”`}
                          onClick={() => deleteTask(task)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <PikaIcon
                            data-icon="inline-start"
                            icon={DeleteDustbin01Icon}
                            aria-hidden="true"
                          />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form
                className="flex shrink-0 items-center gap-2 border-t border-border/70 p-3"
                aria-busy={isPending}
                onSubmit={(event) => {
                  event.preventDefault();
                  startTransition(() => {
                    if (addTask(newTaskTitle)) setNewTaskTitle("");
                  });
                }}
              >
                <label htmlFor={`${uid}-new-task`} className="sr-only">
                  New task title for “{activeNote.title}”
                </label>
                <Input
                  id={`${uid}-new-task`}
                  minLength={1}
                  value={newTaskTitle}
                  onChange={(event) => setNewTaskTitle(event.target.value)}
                  placeholder="Add a task to this note — try “Revise chapter 4”"
                  className="h-9 flex-1"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={isPending || !newTaskTitle.trim() || atTaskLimit}
                  className="shrink-0"
                >
                  <PikaIcon icon={PlusIcon} data-icon="inline-start" aria-hidden="true" />
                  {isPending ? "Adding…" : "Add"}
                </Button>
              </form>
            </div>
          </TabsContent>

          {/* Canvas --------------------------------------------------------- */}
          <TabsContent value="canvas" className="absolute inset-0 mt-0">
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-3 sm:px-4">
                <p className="min-w-0 truncate text-xs text-muted-foreground">
                  Drag a note
                  <span className="hidden sm:inline">
                    , or focus its dots and use the arrow keys
                  </span>
                  <span className="sm:hidden"> — drag a note</span>
                  <span className="hidden md:inline">
                    . Lines are your links. Double-click a title to rename.
                  </span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={atNoteLimit}
                  onClick={createNote}
                  className="shrink-0"
                >
                  <PikaIcon icon={PlusIcon} data-icon="inline-start" aria-hidden="true" />
                  Add note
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
                {edges.length > 0 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 h-full w-full"
                  >
                    {edges.map(([from, to]) => {
                      const selected = from.id === selectedId || to.id === selectedId;
                      return (
                        <line
                          key={`${from.id}|${to.id}`}
                          x1={from.x}
                          y1={from.y}
                          x2={to.x}
                          y2={to.y}
                          strokeWidth={selected ? 2 : 1.5}
                          strokeDasharray="5 4"
                          vectorEffect="non-scaling-stroke"
                          className={selected ? "stroke-brand-purple" : "stroke-brand-purple/35"}
                        />
                      );
                    })}
                  </svg>
                ) : null}

                {notes.map((note) => {
                  const done = note.tasks.filter((task) => task.done).length;
                  return (
                    <div
                      key={note.id}
                      data-node-root={note.id}
                      data-node-id={note.id}
                      onPointerDown={() => setSelectedId(note.id)}
                      className={`absolute w-36 max-w-[46%] -translate-x-1/2 -translate-y-1/2 sm:w-44 ${
                        draggingId === note.id ? "z-20" : "z-10"
                      }`}
                      style={{ left: `${note.x}%`, top: `${note.y}%` }}
                    >
                      <div
                        className={`rounded-lg border bg-card p-2.5 transition-shadow ${
                          note.id === selectedId
                            ? "border-brand-purple/60 ring-2 ring-brand-purple/40"
                            : "border-border"
                        } ${draggingId === note.id ? "shadow-lg" : "shadow-sm"}`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="min-w-0 truncate font-mono text-[10px] leading-4 text-muted-foreground">
                            {note.tags[0] ? `#${note.tags[0]}` : "no tags"}
                            {note.id === activeNote.id ? " · open" : ""}
                          </p>
                          <button
                            type="button"
                            aria-label={`Move “${note.title}”. Drag it, or use the arrow keys to move.`}
                            onPointerDown={(event) => startDrag(event, note)}
                            onKeyDown={(event) => moveNoteByKey(event, note)}
                            className={`-mt-1 -mr-1 flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground select-none hover:bg-surface hover:text-foreground active:cursor-grabbing [touch-action:none] [-webkit-user-select:none] ${
                              draggingId === note.id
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

                        {editingNodeId === note.id ? (
                          <>
                            <label htmlFor={`${uid}-node-${note.id}`} className="sr-only">
                              Rename “{note.title}”
                            </label>
                            <Input
                              id={`${uid}-node-${note.id}`}
                              autoFocus
                              value={nodeDraft}
                              onChange={(event) => setNodeDraft(event.target.value)}
                              onBlur={() => commitEditingNode(note)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  if (event.nativeEvent.isComposing || event.keyCode === 229)
                                    return;
                                  commitEditingNode(note);
                                } else if (event.key === "Escape") {
                                  setNodeDraft(note.title);
                                  setEditingNodeId(null);
                                }
                              }}
                              className="mt-1 h-8 px-1.5 text-sm"
                            />
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedId(note.id)}
                            onDoubleClick={() => startEditingNode(note)}
                            aria-label={`${note.title} — select to link or edit below, double-click to rename`}
                            className="mt-0.5 line-clamp-2 w-full cursor-pointer text-left text-sm font-medium text-foreground"
                          >
                            {note.title.trim() || "Untitled note"}
                          </button>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-[11px] text-muted-foreground">
                            {note.tasks.length > 0
                              ? `${done}/${note.tasks.length} tasks`
                              : "No tasks"}
                          </span>
                          <button
                            type="button"
                            aria-label={`Open “${note.title}” in Write`}
                            onClick={() => openNote(note.id)}
                            className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md px-1.5 text-[11px] font-medium text-brand-purple hover:bg-brand-purple-soft"
                          >
                            Open
                            <PikaIcon icon={ArrowRightIcon} className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border/70 px-3 py-2 sm:px-4">
                <label htmlFor={`${uid}-canvas-title`} className="sr-only">
                  Selected note title
                </label>
                <Input
                  id={`${uid}-canvas-title`}
                  value={selectedNote.title}
                  onChange={(event) => updateNote(selectedNote.id, { title: event.target.value })}
                  className="h-8 min-w-0 flex-1 basis-40 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-ring"
                />
                <label htmlFor={`${uid}-canvas-link-target`} className="sr-only">
                  Choose a note to link to “{selectedNote.title}”
                </label>
                <select
                  id={`${uid}-canvas-link-target`}
                  value={canvasTarget?.id ?? ""}
                  onChange={(event) => setCanvasLinkTargetId(event.target.value)}
                  disabled={!canvasTarget}
                  className={`${selectClassName} w-36`}
                >
                  {canvasOtherNotes.map((note) => (
                    <option key={note.id} value={note.id}>
                      {note.title.trim() || "Untitled note"}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canvasTarget}
                  onClick={() => canvasTarget && toggleLink(selectedNote.id, canvasTarget.id)}
                  className="shrink-0"
                >
                  <PikaIcon
                    icon={LinkChainHorizontalIcon}
                    data-icon="inline-start"
                    aria-hidden="true"
                  />
                  {canvasTarget && selectedNote.links.includes(canvasTarget.id) ? "Unlink" : "Link"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openNote(selectedNote.id)}
                  className="shrink-0"
                >
                  Open in Write
                  <PikaIcon icon={ArrowRightIcon} data-icon="inline-end" aria-hidden="true" />
                </Button>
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
