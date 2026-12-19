import {
  BulbOnIcon,
  CalendarCheckIcon,
  HomeSimpleIcon,
  PencilEditIcon,
} from "@pikaicons/core-free";

export type AudienceCase = {
  id: string;
  label: string;
  icon: typeof BulbOnIcon;
  badge: string;
  headline: string;
  description: string;
  highlights: readonly string[];
  screenshot: {
    src: string;
    alt: string;
    caption: string;
  };
};

export const AUDIENCE_USE_CASES: readonly AudienceCase[] = [
  {
    id: "students",
    label: "Students",
    icon: BulbOnIcon,
    badge: "Lecture vault",
    headline: "Turn messy lecture notes into visual exam maps.",
    description:
      "Keep syllabus checklists, spaced-repetition tables, and hand-drawn concept diagrams inside portable Markdown folders you own forever.",
    highlights: [
      "Link formulas and definitions with [[WikiLinks]]",
      "Track assignments and exam dates in clean tables",
      "Sketch mind-maps directly inside any study note",
    ],
    screenshot: {
      src: "/screenshots/landing-workflow.png",
      alt: "Threadboard workspace showing a Markdown note, linked blocks, and a visual canvas view.",
      caption: "Real Threadboard workspace: Markdown, blocks, and canvas",
    },
  },
  {
    id: "families",
    label: "Families",
    icon: HomeSimpleIcon,
    badge: "Shared home hub",
    headline: "Calm planning for trips, groceries, and home projects.",
    description:
      "Simple enough for everyone at home; organize budgets, meal plans, and renovation moodboards without cluttered enterprise menus.",
    highlights: [
      "Shared checklists and weekly calendar tables",
      "Visual room-layout and trip-itinerary boards",
      "Plain-text backups you can open anytime",
    ],
    screenshot: {
      src: "/screenshots/landing-workflow.png",
      alt: "Threadboard workspace showing a clean planning page with structured blocks and notes.",
      caption: "Real Threadboard workspace: lists, tables, and plans",
    },
  },
  {
    id: "scriptwriters",
    label: "Scriptwriters",
    icon: PencilEditIcon,
    badge: "Story & beat board",
    headline: "Draft scenes in Markdown, plot arcs on canvas.",
    description:
      "Move seamlessly from structured character sheets and act breakdowns to spatial storyboards without losing narrative flow.",
    highlights: [
      "Pin character profiles alongside scene drafts",
      "Visualize plot branches and timelines on canvas",
      "Export clean Markdown ready for any writing tool",
    ],
    screenshot: {
      src: "/screenshots/landing-workflow.png",
      alt: "Threadboard workspace showing connected notes and a canvas for plotting story beats.",
      caption: "Real Threadboard workspace: scenes, notes, and canvas",
    },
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
    screenshot: {
      src: "/screenshots/landing-workflow.png",
      alt: "Threadboard workspace showing a personal dashboard with notes and structured blocks.",
      caption: "Real Threadboard workspace: journals, trackers, and notes",
    },
  },
] as const;
