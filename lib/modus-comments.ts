import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  format,
  isValid,
  parseISO,
} from "date-fns";
import { combineMarkdownFrontmatter, splitMarkdownFrontmatter } from "@/lib/modus-page-style";

export const COMMENT_HREF_PREFIX = "#modus-comment=";
const COMMENTS_FRONTMATTER_KEY = "comments";
const COMMENTS_KEY_RE = /^comments\s*:(.*)$/i;
const MAX_THREADS = 200;
const MAX_MESSAGES_PER_THREAD = 100;
const MAX_BODY_LENGTH = 4000;
const MAX_QUOTE_LENGTH = 280;

export interface ModusCommentMessage {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ModusCommentThread {
  id: string;
  /** Selected text snippet when attached inline, or empty string for page-level comments */
  quote: string;
  resolved: boolean;
  createdAt: string;
  messages: ModusCommentMessage[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(input.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

function randomShortId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

export function createCommentThreadId(): string {
  return randomShortId("c");
}

export function createCommentMessageId(): string {
  return randomShortId("m");
}

export function isCommentHref(href: string | null | undefined): href is string {
  return typeof href === "string" && href.startsWith(COMMENT_HREF_PREFIX);
}

export function buildCommentHref(threadId: string): string {
  return `${COMMENT_HREF_PREFIX}${encodeURIComponent(threadId.trim())}`;
}

export function parseCommentHref(href: string | null | undefined): string | null {
  if (!isCommentHref(href)) return null;
  const raw = href.slice(COMMENT_HREF_PREFIX.length).trim();
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw).replace(/[^a-zA-Z0-9_-]/g, "");
    return decoded || null;
  } catch {
    return null;
  }
}

function normalizeMessage(raw: unknown): ModusCommentMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const body = typeof rec.b === "string" ? rec.b : typeof rec.body === "string" ? rec.body : "";
  const trimmed = body.slice(0, MAX_BODY_LENGTH);
  if (!trimmed.trim()) return null;
  const id =
    typeof rec.i === "string" && rec.i
      ? rec.i
      : typeof rec.id === "string" && rec.id
        ? rec.id
        : createCommentMessageId();
  const author =
    typeof rec.a === "string" && rec.a.trim()
      ? rec.a.trim().slice(0, 48)
      : typeof rec.author === "string" && rec.author.trim()
        ? rec.author.trim().slice(0, 48)
        : "You";
  const createdAt =
    typeof rec.c === "string" && rec.c
      ? rec.c
      : typeof rec.createdAt === "string" && rec.createdAt
        ? rec.createdAt
        : new Date().toISOString();
  const updatedAt =
    typeof rec.u === "string" && rec.u
      ? rec.u
      : typeof rec.updatedAt === "string" && rec.updatedAt
        ? rec.updatedAt
        : undefined;
  return { id, author, body: trimmed, createdAt, ...(updatedAt ? { updatedAt } : {}) };
}

function normalizeThread(raw: unknown): ModusCommentThread | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const id =
    typeof rec.i === "string" && rec.i
      ? rec.i.replace(/[^a-zA-Z0-9_-]/g, "")
      : typeof rec.id === "string" && rec.id
        ? rec.id.replace(/[^a-zA-Z0-9_-]/g, "")
        : "";
  if (!id) return null;
  const rawMsgs = Array.isArray(rec.m) ? rec.m : Array.isArray(rec.messages) ? rec.messages : [];
  const messages = rawMsgs
    .slice(0, MAX_MESSAGES_PER_THREAD)
    .map(normalizeMessage)
    .filter((m): m is ModusCommentMessage => m !== null);
  if (messages.length === 0) return null;
  const quote =
    typeof rec.q === "string"
      ? rec.q.slice(0, MAX_QUOTE_LENGTH)
      : typeof rec.quote === "string"
        ? rec.quote.slice(0, MAX_QUOTE_LENGTH)
        : "";
  const resolved = Boolean(rec.r ?? rec.resolved);
  const createdAt =
    typeof rec.c === "string" && rec.c
      ? rec.c
      : typeof rec.createdAt === "string" && rec.createdAt
        ? rec.createdAt
        : messages[0].createdAt;
  return { id, quote, resolved, createdAt, messages };
}

function encodeThreads(threads: ModusCommentThread[]): string {
  const compact = threads.slice(0, MAX_THREADS).map((t) => ({
    i: t.id,
    ...(t.quote ? { q: t.quote.slice(0, MAX_QUOTE_LENGTH) } : {}),
    ...(t.resolved ? { r: 1 } : {}),
    c: t.createdAt,
    m: t.messages.slice(0, MAX_MESSAGES_PER_THREAD).map((m) => ({
      i: m.id,
      a: m.author,
      b: m.body.slice(0, MAX_BODY_LENGTH),
      c: m.createdAt,
      ...(m.updatedAt ? { u: m.updatedAt } : {}),
    })),
  }));
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  return bytesToBase64Url(bytes);
}

function decodeThreads(encoded: string): ModusCommentThread[] {
  const clean = encoded.trim().replace(/^["']|["']$/g, "");
  if (!clean) return [];
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(clean));
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, MAX_THREADS)
      .map(normalizeThread)
      .filter((t): t is ModusCommentThread => t !== null);
  } catch {
    return [];
  }
}

/** Parses all comment threads stored in a Markdown file's YAML frontmatter. */
export function parseComments(rawMarkdown: string): ModusCommentThread[] {
  const { frontmatter } = splitMarkdownFrontmatter(rawMarkdown);
  if (!frontmatter) return [];
  const inner = frontmatter.replace(/^---\r?\n/, "").replace(/\r?\n---\r?\n?$/, "");
  for (const line of inner.split(/\r?\n/)) {
    const match = line.match(COMMENTS_KEY_RE);
    if (match) {
      return decodeThreads(match[1] ?? "");
    }
  }
  return [];
}

/** Persists comment threads into YAML frontmatter without touching Markdown body content. */
export function saveComments(rawMarkdown: string, threads: ModusCommentThread[]): string {
  const { frontmatter, body } = splitMarkdownFrontmatter(rawMarkdown);
  const lines = frontmatter
    ? frontmatter
        .replace(/^---\r?\n/, "")
        .replace(/\r?\n---\r?\n?$/, "")
        .split(/\r?\n/)
        .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ""))
    : [];

  const nextLines = lines.filter((line) => !COMMENTS_KEY_RE.test(line));
  if (threads.length > 0) {
    while (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() === "") {
      nextLines.pop();
    }
    nextLines.push(`${COMMENTS_FRONTMATTER_KEY}: ${JSON.stringify(encodeThreads(threads))}`);
  }

  if (nextLines.length === 0) {
    return body;
  }
  const nextFrontmatter = `---\n${nextLines.join("\n")}\n---\n`;
  return combineMarkdownFrontmatter(nextFrontmatter, body);
}

export function addCommentThread(
  threads: ModusCommentThread[],
  input: { id?: string; quote?: string; body: string; author?: string },
): { threads: ModusCommentThread[]; created: ModusCommentThread } | null {
  const cleanBody = input.body.trim().slice(0, MAX_BODY_LENGTH);
  if (!cleanBody) return null;
  const now = new Date().toISOString();
  const created: ModusCommentThread = {
    id: input.id?.replace(/[^a-zA-Z0-9_-]/g, "") || createCommentThreadId(),
    quote: (input.quote ?? "").trim().slice(0, MAX_QUOTE_LENGTH),
    resolved: false,
    createdAt: now,
    messages: [
      {
        id: createCommentMessageId(),
        author: input.author?.trim().slice(0, 48) || "You",
        body: cleanBody,
        createdAt: now,
      },
    ],
  };
  return { threads: [created, ...threads].slice(0, MAX_THREADS), created };
}

export function addCommentReply(
  threads: ModusCommentThread[],
  threadId: string,
  body: string,
  author = "You",
): ModusCommentThread[] {
  const cleanBody = body.trim().slice(0, MAX_BODY_LENGTH);
  if (!cleanBody) return threads;
  const now = new Date().toISOString();
  return threads.map((t) => {
    if (t.id !== threadId) return t;
    return {
      ...t,
      resolved: false,
      messages: [
        ...t.messages,
        {
          id: createCommentMessageId(),
          author: author.trim().slice(0, 48) || "You",
          body: cleanBody,
          createdAt: now,
        },
      ].slice(0, MAX_MESSAGES_PER_THREAD),
    };
  });
}

export function updateCommentMessage(
  threads: ModusCommentThread[],
  threadId: string,
  messageId: string,
  nextBody: string,
): ModusCommentThread[] {
  const cleanBody = nextBody.trim().slice(0, MAX_BODY_LENGTH);
  if (!cleanBody) return threads;
  const now = new Date().toISOString();
  return threads.map((t) => {
    if (t.id !== threadId) return t;
    return {
      ...t,
      messages: t.messages.map((m) =>
        m.id === messageId ? { ...m, body: cleanBody, updatedAt: now } : m,
      ),
    };
  });
}

export function deleteCommentMessage(
  threads: ModusCommentThread[],
  threadId: string,
  messageId: string,
): { threads: ModusCommentThread[]; removedThread: boolean } {
  let removedThread = false;
  const next = threads
    .map((t) => {
      if (t.id !== threadId) return t;
      const messages = t.messages.filter((m) => m.id !== messageId);
      if (messages.length === 0) {
        removedThread = true;
        return null;
      }
      return { ...t, messages };
    })
    .filter((t): t is ModusCommentThread => t !== null);
  return { threads: next, removedThread };
}

export function toggleResolveThread(
  threads: ModusCommentThread[],
  threadId: string,
): ModusCommentThread[] {
  return threads.map((t) => (t.id === threadId ? { ...t, resolved: !t.resolved } : t));
}

export function deleteCommentThread(
  threads: ModusCommentThread[],
  threadId: string,
): ModusCommentThread[] {
  return threads.filter((t) => t.id !== threadId);
}

export function formatCommentTime(iso: string): string {
  const date = parseISO(iso);
  if (!isValid(date)) return "";
  const now = new Date();
  const diffSec = Math.max(0, differenceInSeconds(now, date));
  if (diffSec < 45) return "Just now";
  const diffMin = differenceInMinutes(now, date);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = differenceInHours(now, date);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = differenceInDays(now, date);
  if (diffDay < 7) return `${diffDay}d ago`;
  return format(date, "MMM d");
}
