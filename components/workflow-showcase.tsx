"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightIcon,
  CheckTickCircleIcon,
  CodeIcon,
  CopyIcon,
  DatabaseIcon,
  DeleteDustbin01Icon,
  EyeOnIcon,
  File02Icon,
  GlobeIcon,
  GraphBarLineIcon,
  LockCloseIcon,
  LockOpenIcon,
  PaintBrushIcon,
  PhotoImagePlusIcon,
  PlusIcon,
  RefreshIcon,
  ThreeDotsMenuHorizontalIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  PageCoverPickerPopover,
  PageIconPickerPopover,
  PageIconView,
} from "@/components/vault/page-customization";
import { serializeBookmarkJson } from "@/lib/modus-bookmark";
import { createDefaultChartDoc, serializeChartJson } from "@/lib/modus-chart";
import { buildCitationHref } from "@/lib/modus-citation";
import { createStarterDatabaseDoc, serializeDatabaseJson } from "@/lib/modus-db";
import {
  combineMarkdownFrontmatter,
  getCoverDisplay,
  parsePageStyle,
  splitMarkdownFrontmatter,
  updatePageStyle,
  type PageStylePatch,
} from "@/lib/modus-page-style";
import type {
  VaultEditorSettings,
  VaultFileRecord,
  VaultFontStyle,
} from "@/lib/modus-vault";
import { cn } from "@/lib/utils";

function EditorBodySkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-3 px-3 py-4 sm:px-4">
      <div className="h-4 w-full max-w-xl animate-pulse rounded bg-surface" />
      <div className="h-4 w-4/5 max-w-lg animate-pulse rounded bg-surface" />
      <div className="mt-2 h-24 w-full animate-pulse rounded-xl border border-border bg-surface" />
    </div>
  );
}

const BlockNoteSurface = dynamic(
  () => import("@/components/vault/blocknote-surface").then((mod) => mod.BlockNoteSurface),
  {
    ssr: false,
    loading: () => <EditorBodySkeleton />,
  },
);

type SandboxViewMode = "blocks" | "split" | "source";

type SampleNote = {
  id: string;
  label: string;
  fileName: string;
  iconKey: "study" | "database" | "chart" | "bookmark" | "blank";
  raw: string;
};

type StoryChapter = {
  id: string;
  headline: string;
  description: string;
  highlights: readonly string[];
};

const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    id: "study-note",
    headline: "Write like Notion. Store plain Markdown.",
    description:
      "Cover banners, native emoji icons, inline citations, checklists, and [[WikiLinks]] all serialize cleanly into one readable .md file.",
    highlights: [
      "Hover the cover to swap or reposition",
      "Click the emoji for the full native picker",
      "Toggle .md anytime to watch YAML sync live",
    ],
  },
  {
    id: "project-db",
    headline: "Inline databases without leaving the note.",
    description:
      "Drop a live Sprint Board inside any Markdown page. Edit cells, add properties, and switch views right here.",
    highlights: [
      "Real modus-db block with editable rows",
      "Stored as portable fenced Markdown",
      "Switch to Split to inspect the raw JSON",
    ],
  },
  {
    id: "metrics-code",
    headline: "Live charts and syntax-highlighted code.",
    description:
      "Turn numbers into matte, theme-aware charts and drop Shiki-highlighted code snippets alongside your prose.",
    highlights: [
      "Interactive bar, line, area, pie, and radar charts",
      "Language-aware code blocks with zero layout shift",
      "Every change stays in your local file",
    ],
  },
  {
    id: "bookmarks",
    headline: "Rich bookmarks that load offline.",
    description:
      "Link previews save their title, summary, and metadata directly in Markdown so pages reopen instantly with no network lag.",
    highlights: [
      "Click-to-load embeds for YouTube, Maps & Excalidraw",
      "Clean Markdown tables right beside your references",
      "Jump across sample notes via [[WikiLinks]]",
    ],
  },
];

const PRESET_BANNER_URLS = [
  "/banners/banner-01.jpg",
  "/banners/banner-09.jpg",
  "/banners/banner-03.jpg",
  "/banners/banner-04.jpg",
] as const;

const MAX_SANDBOX_UPLOAD_BYTES = 4 * 1024 * 1024;

const SANDBOX_SETTINGS: VaultEditorSettings = {
  theme: "system",
  fontStyle: "sans",
  fontSize: "md",
  editorWidth: "readable",
  showWordCount: true,
  showOutline: false,
  autoSaveMs: 1200,
};

const SAMPLE_ICONS = {
  study: File02Icon,
  database: DatabaseIcon,
  chart: GraphBarLineIcon,
  bookmark: GlobeIcon,
  blank: PlusIcon,
} as const;

const FONT_CLASS_MAP: Record<VaultFontStyle, string> = {
  sans: "font-heading",
  serif: "font-serif",
  mono: "font-mono",
};

function splitTitleAndBody(content: string): { title: string; body: string } {
  const match = content.match(/^[ \t]*#[ \t]+([^\r\n]*)(?:\r?\n\r?\n|\r?\n|$)/);
  if (!match) return { title: "", body: content };
  return { title: match[1] ?? "", body: content.slice(match[0].length) };
}

function buildContent(title: string, body: string): string {
  const cleanTitle = title.trim();
  if (!cleanTitle) return body;
  if (!body.trim()) return `# ${cleanTitle}\n`;
  return `# ${cleanTitle}\n\n${body}`;
}

function composeSampleMarkdown(style: PageStylePatch, title: string, body: string): string {
  return updatePageStyle(buildContent(title, body), style);
}

function countWords(text: string): number {
  const cleaned = text.replace(/```[\s\S]*?```/g, " ").trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the selected image."));
    };
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

function buildInitialSamples(): SampleNote[] {
  const spacedRepCite = buildCitationHref({
    label: "1",
    title: "Spaced Repetition",
    note: "Reviewing material at expanding intervals strengthens long-term memory recall.",
    url: "https://en.wikipedia.org/wiki/Spaced_repetition",
  });

  const dbJson = serializeDatabaseJson(createStarterDatabaseDoc("Sprint Board", "table"));
  const chartJson = serializeChartJson({
    ...createDefaultChartDoc("bar"),
    title: "Weekly Deep Work",
    description: "Hours by focus area",
    height: "sm",
  });
  const bookmarkJson = serializeBookmarkJson({
    url: "https://nextjs.org/docs",
    title: "Next.js Documentation",
    description:
      "Learn about Next.js features, the App Router, Server Components, and building fast full-stack web apps.",
    siteName: "nextjs.org",
    image: "",
    favicon: "",
    fetchedAt: "2026-12-24T00:00:00.000Z",
  });

  return [
    {
      id: "study-note",
      label: "Study Note",
      fileName: "study-note.md",
      iconKey: "study",
      raw: composeSampleMarkdown(
        {
          icon: "📚",
          cover: "/banners/banner-01.jpg",
          coverPosition: 48,
        },
        "Memory Systems — Revision Note",
        [
          `Active recall paired with [spaced repetition](${spacedRepCite}) beats passive re-reading every time.`,
          "",
          "> Keep notes atomic so every concept links cleanly inside the knowledge graph.",
          "",
          "## Core Checklist",
          "",
          "- [x] Summarize encoding, storage, and retrieval cues",
          "- [ ] Draft 5 flashcards for [[Metrics & Code]]",
          "- [ ] Move sprint tasks into [[Project DB]]",
          "",
          "Type `/` on a new line to insert headings, tables, charts, code, or bookmarks.",
        ].join("\n"),
      ),
    },
    {
      id: "project-db",
      label: "Project DB",
      fileName: "project-db.md",
      iconKey: "database",
      raw: composeSampleMarkdown(
        {
          icon: "🗂️",
          cover: "/banners/banner-09.jpg",
          coverPosition: 50,
        },
        "Q1 Launch Workspace",
        [
          "Inline `.db.md` databases live right inside plain Markdown notes—edit cells, add properties, or switch views.",
          "",
          "```modus-db",
          dbJson,
          "```",
        ].join("\n"),
      ),
    },
    {
      id: "metrics-code",
      label: "Metrics & Code",
      fileName: "metrics-and-code.md",
      iconKey: "chart",
      raw: composeSampleMarkdown(
        {
          icon: "📊",
          cover: "/banners/banner-03.jpg",
          coverPosition: 50,
        },
        "Weekly Metrics & Snippet",
        [
          "Interactive charts and syntax-highlighted code blocks stay 100% portable as fenced Markdown.",
          "",
          "```modus-chart",
          chartJson,
          "```",
          "",
          "```typescript",
          "export function countWords(markdown: string): number {",
          '  const clean = markdown.replace(/```[\\s\\S]*?```/g, " ");',
          "  return clean.trim().split(/\\s+/).filter(Boolean).length;",
          "}",
          "```",
        ].join("\n"),
      ),
    },
    {
      id: "bookmarks",
      label: "Bookmarks",
      fileName: "reading-list.md",
      iconKey: "bookmark",
      raw: composeSampleMarkdown(
        {
          icon: "🔖",
          cover: "/banners/banner-04.jpg",
          coverPosition: 50,
        },
        "Reading List & References",
        [
          "Web bookmarks store their preview metadata directly inside Markdown so notes reopen instantaneously offline.",
          "",
          "```modus-bookmark",
          bookmarkJson,
          "```",
          "",
          "## Key Takeaways",
          "",
          "| Topic | Status | Next Action |",
          "| --- | --- | --- |",
          "| App Router | Read | Try dynamic routes |",
          "| Local Markdown | Active | Open [[Study Note]] |",
        ].join("\n"),
      ),
    },
    {
      id: "blank",
      label: "Blank",
      fileName: "new-page.md",
      iconKey: "blank",
      raw: "",
    },
  ];
}

export function WorkflowShowcase(): React.ReactNode {
  const [samples, setSamples] = React.useState<SampleNote[]>(buildInitialSamples);
  const [activeId, setActiveId] = React.useState<string>("study-note");
  const [displayId, setDisplayId] = React.useState<string>("study-note");
  const [isSwapping, setIsSwapping] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<SandboxViewMode>("blocks");
  const [revision, setRevision] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const [scrollSyncPaused, setScrollSyncPaused] = React.useState(false);

  // Real page customization state (icon, cover, drag-reposition, upload, options menu)
  const [iconPickerOpen, setIconPickerOpen] = React.useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = React.useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = React.useState(false);
  const [repositionMode, setRepositionMode] = React.useState(false);
  const [dragPosition, setDragPosition] = React.useState<number | null>(null);
  const [iconUploading, setIconUploading] = React.useState(false);
  const [iconUploadError, setIconUploadError] = React.useState<string | null>(null);
  const [coverUploading, setCoverUploading] = React.useState(false);
  const [coverUploadError, setCoverUploadError] = React.useState<string | null>(null);

  const stepRefs = React.useRef<(HTMLElement | null)[]>([]);
  const scrollSyncPausedRef = React.useRef(false);
  const displayIdRef = React.useRef(displayId);
  const activeIdRef = React.useRef(activeId);
  const mountedRef = React.useRef(true);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const swapTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeInRafRef = React.useRef<number | null>(null);
  const editorColumnRef = React.useRef<HTMLDivElement | null>(null);
  const noteScrollRef = React.useRef<HTMLDivElement | null>(null);
  const dragStateRef = React.useRef<{ startY: number; startPos: number; height: number } | null>(
    null,
  );
  const dragPositionRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    scrollSyncPausedRef.current = scrollSyncPaused;
  }, [scrollSyncPaused]);

  React.useEffect(() => {
    displayIdRef.current = displayId;
  }, [displayId]);

  React.useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  // Preload preset banner photographs so scrolling cross-fades with zero decode flash
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const preloads = PRESET_BANNER_URLS.map((src) => {
      const img = new window.Image();
      img.decoding = "async";
      img.src = src;
      return img;
    });
    return () => {
      preloads.length = 0;
    };
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
      if (fadeInRafRef.current !== null) cancelAnimationFrame(fadeInRafRef.current);
      dragStateRef.current = null;
      dragPositionRef.current = null;
    };
  }, []);

  // Coalesced two-phase transition: instant rail highlight, soft fade-out -> in-place swap -> fade-in
  const transitionToSample = React.useCallback((nextId: string) => {
    if (nextId === displayIdRef.current && nextId === activeIdRef.current) return;
    displayIdRef.current = nextId;
    setDisplayId(nextId);

    setRepositionMode(false);
    setDragPosition(null);
    dragStateRef.current = null;
    dragPositionRef.current = null;
    setIconPickerOpen(false);
    setCoverPickerOpen(false);

    if (swapTimerRef.current) {
      clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (fadeInRafRef.current !== null) {
      cancelAnimationFrame(fadeInRafRef.current);
      fadeInRafRef.current = null;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || nextId === activeIdRef.current) {
      activeIdRef.current = nextId;
      setActiveId(nextId);
      setIsSwapping(false);
      setRevision((n) => n + 1);
      if (noteScrollRef.current) noteScrollRef.current.scrollTop = 0;
      return;
    }

    setIsSwapping(true);
    swapTimerRef.current = setTimeout(() => {
      swapTimerRef.current = null;
      if (!mountedRef.current) return;
      activeIdRef.current = nextId;
      setActiveId(nextId);
      setRevision((n) => n + 1);
      if (noteScrollRef.current) noteScrollRef.current.scrollTop = 0;
      fadeInRafRef.current = requestAnimationFrame(() => {
        fadeInRafRef.current = requestAnimationFrame(() => {
          fadeInRafRef.current = null;
          if (mountedRef.current) setIsSwapping(false);
        });
      });
    }, 140);
  }, []);

  // Scroll-driven chapter tracking on desktop (matches UseCasesScrolly pattern)
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const mq = window.matchMedia("(min-width: 64rem)");
    if (!mq.matches) return;

    const elements = stepRefs.current.filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const visibleSet = new Set<number>();

    const pickClosestToCenter = () => {
      if (scrollSyncPausedRef.current) return;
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
        const nextId = STORY_CHAPTERS[bestIndex]?.id;
        if (nextId && nextId !== displayIdRef.current) {
          transitionToSample(nextId);
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const raw = (entry.target as HTMLElement).dataset.stepIndex;
          const idx = raw ? Number.parseInt(raw, 10) : Number.NaN;
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) visibleSet.add(idx);
          else visibleSet.delete(idx);
        }
        pickClosestToCenter();
      },
      {
        rootMargin: "-38% 0px -38% 0px",
        threshold: 0,
      },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [transitionToSample]);

  const activeNote = samples.find((s) => s.id === activeId) ?? samples[0]!;
  const { frontmatter, body: contentWithoutFrontmatter } = React.useMemo(
    () => splitMarkdownFrontmatter(activeNote.raw),
    [activeNote.raw],
  );
  const { title: activeTitle, body: activeBody } = React.useMemo(
    () => splitTitleAndBody(contentWithoutFrontmatter),
    [contentWithoutFrontmatter],
  );
  const pageStyle = React.useMemo(() => parsePageStyle(activeNote.raw), [activeNote.raw]);
  const coverDisplay = React.useMemo(() => getCoverDisplay(pageStyle.cover), [pageStyle.cover]);
  const wordCount = React.useMemo(
    () => countWords(`${activeTitle} ${activeBody}`),
    [activeBody, activeTitle],
  );

  const effectiveFont: VaultFontStyle = pageStyle.pageFont ?? "sans";
  const effectiveFontSize = pageStyle.smallText ? "sm" : "md";
  const effectiveWidth = pageStyle.pageWidth ?? "readable";
  const effectiveCoverPosition = dragPosition ?? pageStyle.coverPosition;
  const isLocked = pageStyle.locked;
  const breadcrumbTitle = activeTitle.trim() || "New page";
  const containerWidthClass = effectiveWidth === "wide" ? "max-w-full" : "max-w-[720px]";

  // Lightweight in-memory VaultFileRecord list so [[WikiLink]] autocomplete stays live
  const sandboxFiles = React.useMemo<VaultFileRecord[]>(
    () =>
      samples.map((s) => {
        const parsed = parsePageStyle(s.raw);
        const { body } = splitMarkdownFrontmatter(s.raw);
        const split = splitTitleAndBody(body);
        return {
          path: s.fileName,
          name: s.fileName,
          title: split.title || s.label,
          icon: parsed.icon,
          folder: "",
          content: s.raw,
          updatedAt: "2026-12-24T00:00:00.000Z",
          size: s.raw.length,
          wordCount: countWords(split.body),
          blockCount: Math.max(1, split.body.split("\n").length),
          pinned: false,
        };
      }),
    [samples],
  );

  const applyPageStylePatch = React.useCallback(
    (patch: PageStylePatch) => {
      setScrollSyncPaused(true);
      setSamples((prev) =>
        prev.map((item) =>
          item.id === activeId ? { ...item, raw: updatePageStyle(item.raw, patch) } : item,
        ),
      );
    },
    [activeId],
  );

  const handleSelectSample = React.useCallback(
    (id: string, options?: { fromChapter?: boolean }) => {
      transitionToSample(id);
      if (options?.fromChapter) {
        setScrollSyncPaused(false);
      } else if (id === "blank") {
        setScrollSyncPaused(true);
      }
    },
    [transitionToSample],
  );

  const handleChapterClick = React.useCallback(
    (id: string, index: number) => {
      handleSelectSample(id, { fromChapter: true });
      const node = stepRefs.current[index];
      if (node && typeof window !== "undefined") {
        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        node.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "center",
        });
      }
    },
    [handleSelectSample],
  );

  const handleTitleChange = React.useCallback(
    (nextTitle: string) => {
      setScrollSyncPaused(true);
      setSamples((prev) =>
        prev.map((item) => {
          if (item.id !== activeId) return item;
          const parts = splitMarkdownFrontmatter(item.raw);
          const current = splitTitleAndBody(parts.body);
          return {
            ...item,
            raw: combineMarkdownFrontmatter(parts.frontmatter, buildContent(nextTitle, current.body)),
          };
        }),
      );
    },
    [activeId],
  );

  const handleBodyChange = React.useCallback(
    (nextBody: string) => {
      setScrollSyncPaused(true);
      setSamples((prev) =>
        prev.map((item) => {
          if (item.id !== activeId) return item;
          const parts = splitMarkdownFrontmatter(item.raw);
          const current = splitTitleAndBody(parts.body);
          return {
            ...item,
            raw: combineMarkdownFrontmatter(parts.frontmatter, buildContent(current.title, nextBody)),
          };
        }),
      );
    },
    [activeId],
  );

  const handleRawMarkdownChange = React.useCallback(
    (nextRaw: string) => {
      setScrollSyncPaused(true);
      setSamples((prev) =>
        prev.map((item) => (item.id === activeId ? { ...item, raw: nextRaw } : item)),
      );
      setRevision((n) => n + 1);
    },
    [activeId],
  );

  const handleResetActive = React.useCallback(() => {
    const fresh = buildInitialSamples().find((s) => s.id === activeId);
    if (!fresh) return;
    setSamples((prev) => prev.map((item) => (item.id === activeId ? fresh : item)));
    setRepositionMode(false);
    setDragPosition(null);
    setScrollSyncPaused(false);
    setRevision((n) => n + 1);
  }, [activeId]);

  const handleOpenWikiLink = React.useCallback(
    (target: string) => {
      const needle = target.trim().toLowerCase();
      const match = samples.find((s) => {
        const { body } = splitMarkdownFrontmatter(s.raw);
        const split = splitTitleAndBody(body);
        return (
          s.label.toLowerCase() === needle ||
          split.title.toLowerCase() === needle ||
          s.fileName.toLowerCase() === needle
        );
      });
      if (match) {
        handleSelectSample(match.id);
      }
    },
    [handleSelectSample, samples],
  );

  const handleCopyMarkdown = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeNote.raw);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts; raw .md view stays selectable
    }
  }, [activeNote.raw]);

  const handleUploadIcon = React.useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setIconUploadError("Choose an image file (PNG, JPG, WebP, GIF, or AVIF).");
        return;
      }
      if (file.size > MAX_SANDBOX_UPLOAD_BYTES) {
        setIconUploadError("Image must be 4 MB or smaller for the in-memory demo.");
        return;
      }
      setIconUploading(true);
      setIconUploadError(null);
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (!mountedRef.current) return;
        applyPageStylePatch({ icon: dataUrl });
        setIconPickerOpen(false);
      } catch (err) {
        if (!mountedRef.current) return;
        setIconUploadError(err instanceof Error ? err.message : "Could not load icon image.");
      } finally {
        if (mountedRef.current) setIconUploading(false);
      }
    },
    [applyPageStylePatch],
  );

  const handleUploadCover = React.useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        setCoverUploadError("Choose an image file (PNG, JPG, WebP, GIF, or AVIF).");
        return;
      }
      if (file.size > MAX_SANDBOX_UPLOAD_BYTES) {
        setCoverUploadError("Image must be 4 MB or smaller for the in-memory demo.");
        return;
      }
      setCoverUploading(true);
      setCoverUploadError(null);
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (!mountedRef.current) return;
        applyPageStylePatch({ cover: dataUrl, coverPosition: 50 });
        setRepositionMode(false);
        setCoverPickerOpen(false);
      } catch (err) {
        if (!mountedRef.current) return;
        setCoverUploadError(err instanceof Error ? err.message : "Could not load cover image.");
      } finally {
        if (mountedRef.current) setCoverUploading(false);
      }
    },
    [applyPageStylePatch],
  );

  const handleCoverPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!repositionMode || !coverDisplay || coverDisplay.kind !== "image") return;
    if ((event.target as HTMLElement).closest("button, input, label")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      startY: event.clientY,
      startPos: pageStyle.coverPosition,
      height: Math.max(event.currentTarget.getBoundingClientRect().height, 1),
    };
  };

  const handleCoverPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const deltaPct = ((event.clientY - drag.startY) / drag.height) * -100;
    const next = Math.min(100, Math.max(0, Math.round(drag.startPos + deltaPct)));
    dragPositionRef.current = next;
    setDragPosition(next);
  };

  const handleCoverPointerUp = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    if (dragPositionRef.current !== null) {
      applyPageStylePatch({ coverPosition: dragPositionRef.current });
    }
    dragPositionRef.current = null;
    setDragPosition(null);
  };

  const iconPickerTrigger = (
    <button
      type="button"
      title={pageStyle.icon ? "Change icon" : "Add icon"}
      className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <span aria-hidden="true" className="inline-flex size-4 items-center justify-center leading-none">
        {pageStyle.icon ? (
          <PageIconView
            icon={pageStyle.icon}
            className="text-sm"
            imageClassName="size-4 object-contain"
          />
        ) : (
          <span className="text-sm leading-none">😀</span>
        )}
      </span>
      <span>{pageStyle.icon ? "Change icon" : "Add icon"}</span>
    </button>
  );

  const coverPickerTrigger = (
    <button
      type="button"
      title={pageStyle.cover ? "Change cover" : "Add cover"}
      className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-purple-soft hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
    >
      <PikaIcon icon={PhotoImagePlusIcon} className="size-3.5" aria-hidden="true" />
      <span>{pageStyle.cover ? "Change cover" : "Add cover"}</span>
    </button>
  );

  return (
    <div className="min-w-0">
      {/* Scroll-Driven Two-Column Showcase (matches UseCasesScrolly on desktop) */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(19rem,0.68fr)_minmax(0,1.32fr)] lg:items-start lg:gap-12 xl:gap-16">
        {/* Left: Scroll-Tracked Narrative Chapters (Desktop) */}
        <div className="hidden lg:flex lg:flex-col">
          {STORY_CHAPTERS.map((chapter, index) => {
            const isActive = chapter.id === displayId;
            return (
              <article
                key={chapter.id}
                data-step-index={index}
                data-active={isActive}
                ref={(node) => {
                  stepRefs.current[index] = node;
                }}
                onClick={() => handleChapterClick(chapter.id, index)}
                className="modus-scrolly-step relative flex min-h-[60svh] cursor-pointer flex-col justify-center py-12 pr-4 pl-6 transition-colors"
              >
                <span
                  aria-hidden="true"
                  className="modus-scrolly-rail pointer-events-none block"
                />
                <h3 className="font-heading text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground">
                  {chapter.headline}
                </h3>
                <p className="type-body mt-4 max-w-md leading-relaxed text-muted-foreground">
                  {chapter.description}
                </p>
                <ul className="mt-6 flex flex-col gap-3">
                  {chapter.highlights.map((point, pointIdx) => (
                    <li
                      key={point}
                      style={{ "--bullet-i": pointIdx } as React.CSSProperties}
                      className="modus-scrolly-bullet flex items-start gap-3 text-sm text-foreground"
                    >
                      <PikaIcon
                        icon={CheckTickCircleIcon}
                        className="mt-1 size-4 shrink-0 text-brand-purple"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed text-pretty">{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {/* Right: Sticky Scroll-Driven Real Note Editor Stage */}
        <div className="modus-editor-stage flex min-w-0 flex-col gap-3 lg:sticky lg:top-[max(4.5rem,calc(50svh-18.5rem))]">
          {/* Preset Switcher Tabs + Scroll Sync Indicator */}
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Choose an editor example"
              className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden"
            >
              {samples.map((sample, sampleIdx) => {
                const Icon = SAMPLE_ICONS[sample.iconKey];
                const sampleIcon = sandboxFiles[sampleIdx]?.icon ?? null;
                const isActive = sample.id === displayId;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectSample(sample.id)}
                    className={cn(
                      "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                      isActive
                        ? "border-foreground/20 bg-background text-foreground shadow-xs"
                        : "border-border bg-background/45 text-muted-foreground hover:bg-background/80 hover:text-foreground",
                    )}
                  >
                    {sampleIcon ? (
                      <PageIconView
                        icon={sampleIcon}
                        className="text-[13px] leading-none"
                        imageClassName="size-3.5 rounded object-cover"
                      />
                    ) : (
                      <PikaIcon icon={Icon} className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    )}
                    <span>{sample.label}</span>
                  </button>
                );
              })}
            </div>

            {scrollSyncPaused && (
              <button
                type="button"
                onClick={() => setScrollSyncPaused(false)}
                className="hidden h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple lg:inline-flex"
                title="Re-enable switching examples while scrolling"
              >
                <PikaIcon icon={RefreshIcon} className="size-3" aria-hidden="true" />
                <span>Resume scroll</span>
              </button>
            )}
          </div>

          {/* Compact active-example caption on mobile/tablet where side rail is hidden */}
          {(() => {
            const activeChapter = STORY_CHAPTERS.find((c) => c.id === displayId);
            if (!activeChapter) return null;
            return (
              <div className="min-w-0 px-0.5 lg:hidden">
                <p className="font-heading text-base leading-snug font-semibold tracking-tight text-foreground">
                  {activeChapter.headline}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {activeChapter.description}
                </p>
              </div>
            );
          })()}

          {/* Real In-Memory Note Editor Window (Viewport-Clamped Height) */}
          <div className="flex h-[min(30rem,calc(100svh-12rem))] min-h-[24rem] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm sm:h-[min(34rem,calc(100svh-13rem))] lg:h-[min(35.5rem,calc(100svh-11.5rem))]">
            {/* Minimal 44px Document Top Bar (mirrors BlockEditor) */}
            <div className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-border/80 bg-background/95 px-2.5 sm:gap-2 sm:px-4">
              {/* Left: live icon + note title breadcrumb */}
              <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="inline-flex size-5 shrink-0 items-center justify-center text-foreground/80">
                  {pageStyle.icon ? (
                    <PageIconView
                      icon={pageStyle.icon}
                      className="text-[15px] leading-none"
                      imageClassName="size-4 rounded object-contain"
                    />
                  ) : (
                    <PikaIcon
                      icon={File02Icon}
                      className="size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span
                  className={cn(
                    "hidden min-w-0 truncate font-medium sm:inline",
                    activeTitle.trim() ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {breadcrumbTitle}
                </span>
                {isLocked && (
                  <span className="hidden shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-flex">
                    <PikaIcon icon={LockCloseIcon} className="size-2.5" aria-hidden="true" />
                    Locked
                  </span>
                )}
              </div>

              {/* Right: View Switcher + Reset + Page Options Menu + Open vault */}
              <div className="flex shrink-0 items-center gap-1">
                <div
                  role="group"
                  aria-label="Editor view mode"
                  className="flex items-center rounded-md border border-border/80 bg-surface/50 p-0.5 text-[11px]"
                >
                  {(
                    [
                      { id: "blocks", label: "Editor", icon: EyeOnIcon },
                      { id: "split", label: "Split", icon: File02Icon },
                      { id: "source", label: ".md", icon: CodeIcon },
                    ] as const
                  ).map((mode) => {
                    const active = viewMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setViewMode(mode.id)}
                        className={cn(
                          "inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                          active
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                          mode.id === "split" && "hidden sm:inline-flex",
                        )}
                      >
                        <PikaIcon icon={mode.icon} className="size-3" aria-hidden="true" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleResetActive}
                  aria-label="Reset current example"
                  title="Reset example"
                  className="size-7 text-muted-foreground hover:text-foreground"
                >
                  <PikaIcon icon={RefreshIcon} className="size-3.5" aria-hidden="true" />
                </Button>

                <DropdownMenu open={styleMenuOpen} onOpenChange={setStyleMenuOpen}>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Page options and appearance"
                        title="Page options"
                        className="size-7 text-muted-foreground hover:text-foreground"
                      />
                    }
                  >
                    <PikaIcon
                      icon={ThreeDotsMenuHorizontalIcon}
                      className="size-4"
                      aria-hidden="true"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={6}
                    className="w-60 rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                  >
                    <DropdownMenuItem
                      className="h-8 rounded-md px-2 text-[13px]"
                      onClick={() => void handleCopyMarkdown()}
                    >
                      <PikaIcon
                        icon={copied ? CheckTickCircleIcon : CopyIcon}
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{copied ? "Copied .md" : "Copy Markdown"}</span>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator className="my-1.5" />

                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="h-8 rounded-md px-2 text-[13px]">
                        <span className="flex items-center gap-2.5">
                          <span aria-hidden="true" className="w-4 text-center font-serif text-[13px]">
                            Aa
                          </span>
                          <span>Appearance &amp; layout</span>
                        </span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent
                        sideOffset={6}
                        className="w-56 rounded-xl border border-border bg-popover p-2 shadow-lg"
                      >
                        <div className="mb-1 px-1 text-[11px] font-medium text-muted-foreground">
                          Font style
                        </div>
                        <div className="grid grid-cols-3 gap-1 pb-2">
                          {(
                            [
                              { id: "sans", label: "Sans", className: "font-sans" },
                              { id: "serif", label: "Serif", className: "font-serif" },
                              { id: "mono", label: "Mono", className: "font-mono" },
                            ] as const
                          ).map((fontOpt) => {
                            const active = effectiveFont === fontOpt.id;
                            return (
                              <button
                                key={fontOpt.id}
                                type="button"
                                onClick={() => applyPageStylePatch({ pageFont: fontOpt.id })}
                                className={cn(
                                  "flex cursor-pointer flex-col items-center justify-center rounded-lg py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple",
                                  active
                                    ? "bg-brand-purple-soft text-brand-purple"
                                    : "text-foreground/85 hover:bg-accent",
                                )}
                              >
                                <span
                                  className={cn(
                                    "text-lg leading-tight font-medium",
                                    fontOpt.className,
                                  )}
                                >
                                  Ag
                                </span>
                                <span className="mt-0.5 text-[10.5px]">{fontOpt.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <DropdownMenuSeparator className="my-1" />

                        <DropdownMenuCheckboxItem
                          closeOnClick={false}
                          checked={pageStyle.smallText}
                          onCheckedChange={(checked) =>
                            applyPageStylePatch({ smallText: Boolean(checked) })
                          }
                          className="h-8 rounded-md px-1.5 pr-8 text-[13px]"
                        >
                          <span
                            aria-hidden="true"
                            className="w-4 text-center text-[11px] text-muted-foreground"
                          >
                            A↓
                          </span>
                          <span>Small text</span>
                        </DropdownMenuCheckboxItem>

                        <DropdownMenuCheckboxItem
                          closeOnClick={false}
                          checked={effectiveWidth === "wide"}
                          onCheckedChange={(checked) =>
                            applyPageStylePatch({ pageWidth: checked ? "wide" : "readable" })
                          }
                          className="h-8 rounded-md px-1.5 pr-8 text-[13px]"
                        >
                          <span
                            aria-hidden="true"
                            className="w-4 text-center text-[12px] text-muted-foreground"
                          >
                            ↔
                          </span>
                          <span>Full width</span>
                        </DropdownMenuCheckboxItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>

                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="px-2 pt-1.5 pb-1 text-[11px] text-muted-foreground">
                        Page header
                      </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuItem
                      className="h-8 rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        if (viewMode === "source") setViewMode("blocks");
                        setIconPickerOpen(true);
                      }}
                    >
                      <PikaIcon
                        icon={PaintBrushIcon}
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{pageStyle.icon ? "Change icon" : "Add icon"}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="h-8 rounded-md px-2 text-[13px]"
                      onClick={() => {
                        setStyleMenuOpen(false);
                        if (viewMode === "source") setViewMode("blocks");
                        setCoverPickerOpen(true);
                      }}
                    >
                      <PikaIcon
                        icon={PhotoImagePlusIcon}
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{pageStyle.cover ? "Change cover" : "Add cover"}</span>
                    </DropdownMenuItem>
                    {coverDisplay?.kind === "image" && (
                      <DropdownMenuItem
                        className="h-8 rounded-md px-2 text-[13px]"
                        onClick={() => {
                          setStyleMenuOpen(false);
                          if (viewMode === "source") setViewMode("blocks");
                          setRepositionMode(true);
                        }}
                      >
                        <PikaIcon
                          icon={PhotoImagePlusIcon}
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Reposition cover</span>
                      </DropdownMenuItem>
                    )}
                    {pageStyle.cover && (
                      <DropdownMenuItem
                        className="h-8 rounded-md px-2 text-[13px] text-destructive focus:text-destructive"
                        onClick={() => {
                          applyPageStylePatch({ cover: null });
                          setRepositionMode(false);
                        }}
                      >
                        <PikaIcon icon={DeleteDustbin01Icon} className="size-4" aria-hidden="true" />
                        <span>Remove cover</span>
                      </DropdownMenuItem>
                    )}
                    {pageStyle.icon && (
                      <DropdownMenuItem
                        className="h-8 rounded-md px-2 text-[13px] text-destructive focus:text-destructive"
                        onClick={() => applyPageStylePatch({ icon: null })}
                      >
                        <PikaIcon icon={DeleteDustbin01Icon} className="size-4" aria-hidden="true" />
                        <span>Remove icon</span>
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuSeparator className="my-1.5" />

                    <DropdownMenuCheckboxItem
                      closeOnClick={false}
                      checked={isLocked}
                      onCheckedChange={(checked) =>
                        applyPageStylePatch({ locked: Boolean(checked) })
                      }
                      className="h-8 rounded-md px-2 pr-8 text-[13px]"
                    >
                      <PikaIcon
                        icon={isLocked ? LockCloseIcon : LockOpenIcon}
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>Lock page</span>
                    </DropdownMenuCheckboxItem>

                    <DropdownMenuSeparator className="my-1.5" />

                    <div className="px-2 py-1 text-[11px] text-muted-foreground">
                      <p className="font-medium">In-memory sandbox</p>
                      <p className="tabular-nums">
                        {wordCount} words · {frontmatter ? "YAML synced" : "No frontmatter"}
                      </p>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  variant="default"
                  size="sm"
                  nativeButton={false}
                  className="hidden h-7 gap-1 px-2.5 text-xs sm:inline-flex"
                  render={<Link href="/home" />}
                >
                  <span>Open vault</span>
                  <PikaIcon icon={ArrowRightIcon} className="size-3" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Scrollable Real Note Canvas + Optional Split/Source .md */}
            <div
              className={cn(
                "min-h-0 flex-1 overflow-hidden",
                viewMode === "split" ? "grid md:grid-cols-2" : "flex flex-col",
              )}
            >
              {viewMode !== "source" && (
                <div
                  ref={noteScrollRef}
                  className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
                >
                  {/* Full-bleed edge-to-edge cover banner with preloaded cross-fade */}
                  {coverDisplay && (
                    <div
                      className={cn(
                        "group/cover relative h-24 w-full shrink-0 overflow-hidden bg-surface sm:h-32 md:h-36",
                        repositionMode &&
                          coverDisplay.kind === "image" &&
                          "cursor-ns-resize touch-pan-x",
                      )}
                      style={
                        coverDisplay.kind === "image" ? undefined : { background: coverDisplay.css }
                      }
                      onPointerDown={handleCoverPointerDown}
                      onPointerMove={handleCoverPointerMove}
                      onPointerUp={handleCoverPointerUp}
                      onPointerCancel={handleCoverPointerUp}
                    >
                      {coverDisplay.kind === "image" &&
                        ((PRESET_BANNER_URLS as readonly string[]).includes(coverDisplay.source) ? (
                          PRESET_BANNER_URLS.map((src) => {
                            const visible = src === coverDisplay.source;
                            return (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={src}
                                src={src}
                                alt=""
                                aria-hidden={!visible}
                                draggable={false}
                                decoding="async"
                                data-repositioning={repositionMode}
                                className={cn(
                                  "modus-editor-cover-parallax pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                                  visible ? "opacity-100" : "opacity-0",
                                )}
                                style={
                                  visible
                                    ? { objectPosition: `center ${effectiveCoverPosition}%` }
                                    : undefined
                                }
                              />
                            );
                          })
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={coverDisplay.source}
                            alt=""
                            draggable={false}
                            decoding="async"
                            data-repositioning={repositionMode}
                            className="modus-editor-cover-parallax pointer-events-none size-full object-cover"
                            style={{ objectPosition: `center ${effectiveCoverPosition}%` }}
                          />
                        ))}
                      {repositionMode && coverDisplay.kind === "image" && (
                        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-3">
                          <span className="rounded-md bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                            Drag image to reposition
                          </span>
                        </div>
                      )}

                      <div className="absolute inset-x-2.5 top-2.5 flex flex-wrap items-center justify-end gap-1.5 sm:inset-x-4 sm:top-3">
                        {repositionMode && coverDisplay.kind === "image" && (
                          <div className="flex items-center gap-2 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] text-white backdrop-blur-sm">
                            <label htmlFor="sandbox-cover-position" className="sr-only">
                              Cover vertical position
                            </label>
                            <input
                              id="sandbox-cover-position"
                              type="range"
                              min={0}
                              max={100}
                              value={effectiveCoverPosition}
                              aria-valuetext={`${effectiveCoverPosition}%`}
                              onChange={(e) => {
                                const next = Number(e.target.value);
                                dragPositionRef.current = next;
                                setDragPosition(next);
                                applyPageStylePatch({ coverPosition: next });
                              }}
                              className="min-h-5 w-20 cursor-pointer bg-transparent accent-white sm:w-24"
                            />
                            <span className="font-mono">{effectiveCoverPosition}%</span>
                            <button
                              type="button"
                              onClick={() => setRepositionMode(false)}
                              className="cursor-pointer rounded px-1 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-white"
                            >
                              Done
                            </button>
                          </div>
                        )}
                        <div
                          className={cn(
                            "flex items-center divide-x divide-white/15 overflow-hidden rounded-md border border-white/15 bg-black/65 text-[11.5px] font-medium text-white backdrop-blur-sm transition-opacity",
                            repositionMode || coverPickerOpen
                              ? "opacity-100"
                              : "opacity-0 focus-within:opacity-100 group-hover/cover:opacity-100 [@media(hover:none)]:opacity-100",
                          )}
                        >
                          <PageCoverPickerPopover
                            cover={pageStyle.cover}
                            coverDisplay={coverDisplay}
                            coverPosition={pageStyle.coverPosition}
                            onSelect={(cover) => {
                              applyPageStylePatch({ cover });
                              setRepositionMode(false);
                            }}
                            onRemove={() => {
                              applyPageStylePatch({ cover: null });
                              setRepositionMode(false);
                            }}
                            onChangePosition={(position) =>
                              applyPageStylePatch({ coverPosition: position })
                            }
                            onUpload={handleUploadCover}
                            uploading={coverUploading}
                            uploadError={coverUploadError}
                            open={coverPickerOpen}
                            onOpenChange={setCoverPickerOpen}
                            align="end"
                            trigger={
                              <button
                                type="button"
                                className="inline-flex min-h-7 cursor-pointer items-center px-2.5 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                              >
                                Change
                              </button>
                            }
                          />
                          {coverDisplay.kind === "image" && (
                            <button
                              type="button"
                              onClick={() => setRepositionMode((v) => !v)}
                              title={repositionMode ? "Finish repositioning" : "Reposition cover"}
                              className="inline-flex min-h-7 cursor-pointer items-center px-2.5 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                            >
                              {repositionMode ? "Done" : "Reposition"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              applyPageStylePatch({ cover: null });
                              setRepositionMode(false);
                            }}
                            aria-label="Remove cover"
                            title="Remove cover"
                            className="inline-flex min-h-7 cursor-pointer items-center px-2 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <PikaIcon
                              icon={DeleteDustbin01Icon}
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div
                    className={cn(
                      "group/page-top relative z-1 mx-auto flex w-full flex-1 flex-col px-2 pb-10 transition-[opacity,transform] motion-reduce:transition-none sm:px-5",
                      isSwapping
                        ? "translate-y-1.5 opacity-0 duration-150 ease-out"
                        : "translate-y-0 opacity-100 duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      containerWidthClass,
                      coverDisplay ? "pt-0" : "pt-6 sm:pt-8",
                    )}
                  >
                    {/* Overlapping Icon + Hover Add Icon / Add Cover Row */}
                    <div className="relative flex items-end justify-between gap-2 px-3 sm:px-4">
                      <div
                        className={cn("min-w-0", coverDisplay && pageStyle.icon ? "-mt-7" : "pt-2.5")}
                      >
                        {pageStyle.icon ? (
                          <PageIconPickerPopover
                            icon={pageStyle.icon}
                            onSelect={(icon) => applyPageStylePatch({ icon })}
                            onRemove={() => applyPageStylePatch({ icon: null })}
                            onUpload={handleUploadIcon}
                            uploading={iconUploading}
                            uploadError={iconUploadError}
                            open={iconPickerOpen}
                            onOpenChange={(next) => {
                              setIconPickerOpen(next);
                              if (next) setIconUploadError(null);
                            }}
                            align="start"
                            trigger={
                              <button
                                type="button"
                                aria-label="Change page icon"
                                title="Change icon"
                                className="relative inline-flex size-14 cursor-pointer items-center justify-center rounded-2xl border border-transparent bg-transparent text-[3rem] leading-none transition-colors hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-brand-purple"
                              >
                                <PageIconView
                                  icon={pageStyle.icon}
                                  className="text-[3rem] leading-none"
                                  imageClassName="size-14 rounded-2xl border border-border/70 bg-background object-cover"
                                />
                              </button>
                            }
                          />
                        ) : (
                          <div className="flex items-center gap-1 opacity-75 transition-opacity focus-within:opacity-100 hover:opacity-100 group-hover/page-top:opacity-100">
                            <PageIconPickerPopover
                              icon={pageStyle.icon}
                              onSelect={(icon) => applyPageStylePatch({ icon })}
                              onRemove={() => applyPageStylePatch({ icon: null })}
                              onUpload={handleUploadIcon}
                              uploading={iconUploading}
                              uploadError={iconUploadError}
                              open={iconPickerOpen}
                              onOpenChange={(next) => {
                                setIconPickerOpen(next);
                                if (next) setIconUploadError(null);
                              }}
                              trigger={iconPickerTrigger}
                              align="start"
                            />
                            {!coverDisplay && (
                              <PageCoverPickerPopover
                                cover={pageStyle.cover}
                                coverDisplay={coverDisplay}
                                coverPosition={pageStyle.coverPosition}
                                onSelect={(cover) => {
                                  applyPageStylePatch({ cover });
                                  setRepositionMode(false);
                                }}
                                onRemove={() => {
                                  applyPageStylePatch({ cover: null });
                                  setRepositionMode(false);
                                }}
                                onChangePosition={(position) =>
                                  applyPageStylePatch({ coverPosition: position })
                                }
                                onUpload={handleUploadCover}
                                uploading={coverUploading}
                                uploadError={coverUploadError}
                                open={coverPickerOpen}
                                onOpenChange={setCoverPickerOpen}
                                trigger={coverPickerTrigger}
                                align="start"
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {pageStyle.icon && !coverDisplay && (
                        <div className="mb-1 flex shrink-0 items-center gap-1 opacity-70 transition-opacity focus-within:opacity-100 hover:opacity-100 group-hover/page-top:opacity-100">
                          <PageCoverPickerPopover
                            cover={pageStyle.cover}
                            coverDisplay={coverDisplay}
                            coverPosition={pageStyle.coverPosition}
                            onSelect={(cover) => {
                              applyPageStylePatch({ cover });
                              setRepositionMode(false);
                            }}
                            onRemove={() => {
                              applyPageStylePatch({ cover: null });
                              setRepositionMode(false);
                            }}
                            onChangePosition={(position) =>
                              applyPageStylePatch({ coverPosition: position })
                            }
                            onUpload={handleUploadCover}
                            uploading={coverUploading}
                            uploadError={coverUploadError}
                            open={coverPickerOpen}
                            onOpenChange={setCoverPickerOpen}
                            trigger={coverPickerTrigger}
                            align="end"
                          />
                        </div>
                      )}
                    </div>

                    {/* Title + Real BlockNote Surface */}
                    <div ref={editorColumnRef} className="flex flex-1 flex-col">
                      <div className="px-3 pt-2 pb-1 sm:px-4">
                        <textarea
                          rows={1}
                          value={activeTitle}
                          readOnly={isLocked}
                          spellCheck
                          autoCorrect="on"
                          autoCapitalize="sentences"
                          onChange={(e) => handleTitleChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                              const editable = editorColumnRef.current?.querySelector(
                                '.bn-editor [contenteditable="true"]',
                              );
                              if (editable instanceof HTMLElement) {
                                editable.focus();
                              }
                            }
                          }}
                          placeholder="New page"
                          aria-label="Example page title"
                          className={cn(
                            "h-auto min-h-[1.15em] w-full resize-none overflow-hidden bg-transparent text-[clamp(1.4rem,4.5vw,2.2rem)] leading-[1.15] font-bold tracking-tight text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground/38",
                            FONT_CLASS_MAP[effectiveFont],
                          )}
                        />
                      </div>
                      <React.Suspense fallback={<EditorBodySkeleton />}>
                        <BlockNoteSurface
                          markdownBody={activeBody}
                          externalRevision={revision}
                          fontStyle={effectiveFont}
                          fontSize={effectiveFontSize}
                          vaultFiles={sandboxFiles}
                          currentFilePath={activeNote.fileName}
                          settings={SANDBOX_SETTINGS}
                          editable={!isLocked}
                          onOpenWikiLink={handleOpenWikiLink}
                          onChangeBody={handleBodyChange}
                        />
                      </React.Suspense>
                    </div>
                  </div>
                </div>
              )}

              {viewMode !== "blocks" && (
                <div
                  className={cn(
                    "flex min-h-0 min-w-0 flex-1 flex-col bg-surface/40",
                    viewMode === "split" && "border-t border-border/80 md:border-t-0 md:border-l",
                  )}
                >
                  <div className="flex h-8 shrink-0 items-center justify-between border-b border-border/60 px-3 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      {activeNote.fileName} · YAML + Markdown
                    </span>
                    <span>Synced live</span>
                  </div>
                  <textarea
                    value={activeNote.raw}
                    onChange={(e) => handleRawMarkdownChange(e.target.value)}
                    spellCheck={false}
                    aria-label="Live Markdown source"
                    className="min-h-0 flex-1 resize-none border-0 bg-transparent p-4 font-mono text-[12.5px] leading-relaxed text-foreground outline-none"
                  />
                </div>
              )}
            </div>

            {/* Quiet Footer Status */}
            <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-border/70 bg-surface/35 px-2.5 text-[11px] text-muted-foreground sm:px-4">
              <span className="hidden truncate sm:inline">
                Hover the cover · Click the emoji · Type{" "}
                <kbd className="rounded bg-background px-1 font-mono ring-1 ring-border">/</kbd>{" "}
                for blocks
              </span>
              <span className="truncate sm:hidden">
                Tap cover or emoji ·{" "}
                <kbd className="rounded bg-background px-1 font-mono ring-1 ring-border">/</kbd>{" "}
                blocks
              </span>
              <span className="shrink-0 font-mono tabular-nums">
                {wordCount} {wordCount === 1 ? "word" : "words"}
                <span className="hidden sm:inline"> · In-memory</span>
              </span>
            </div>
          </div>

          {/* Mobile CTA */}
          <div className="flex justify-end sm:hidden">
            <Button
              variant="default"
              size="sm"
              nativeButton={false}
              className="h-9 w-full gap-1.5 text-xs"
              render={<Link href="/home" />}
            >
              <span>Open your vault</span>
              <PikaIcon icon={ArrowRightIcon} className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
