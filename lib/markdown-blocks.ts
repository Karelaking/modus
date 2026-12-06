import { isSafeVaultPath, sanitizeVaultUrl } from "@/lib/utils";

export type BlockType =
  | "paragraph"
  | "heading1"
  | "heading2"
  | "heading3"
  | "todo"
  | "bulletList"
  | "numberedList"
  | "quote"
  | "callout"
  | "code"
  | "toggle"
  | "divider"
  | "table";

export type CalloutKind = "note" | "tip" | "important" | "warning";

export interface DocBlock {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  language?: string;
  calloutKind?: CalloutKind;
  body?: string;
  open?: boolean;
  rows?: string[][];
}

export interface ParsedMarkdownDocument {
  frontmatter: string | null;
  blocks: DocBlock[];
}

export interface DocumentStats {
  wordCount: number;
  blockCount: number;
  headings: Array<{ id: string; level: 1 | 2 | 3; text: string }>;
  wikiLinks: string[];
}

export interface BlockTypeMeta {
  type: BlockType;
  label: string;
  shortTag: string;
  description: string;
  shortcut: string;
  keywords: string[];
}

export const BLOCK_CATALOG: readonly BlockTypeMeta[] = [
  {
    type: "paragraph",
    label: "Text",
    shortTag: "Aa",
    description: "Plain Markdown paragraph block",
    shortcut: "Plain text",
    keywords: ["text", "paragraph", "p", "plain"],
  },
  {
    type: "heading1",
    label: "Heading 1",
    shortTag: "H1",
    description: "Large top-level section title",
    shortcut: "#",
    keywords: ["h1", "heading", "title", "large"],
  },
  {
    type: "heading2",
    label: "Heading 2",
    shortTag: "H2",
    description: "Medium subsection heading",
    shortcut: "##",
    keywords: ["h2", "heading", "section"],
  },
  {
    type: "heading3",
    label: "Heading 3",
    shortTag: "H3",
    description: "Compact topic heading",
    shortcut: "###",
    keywords: ["h3", "heading", "small"],
  },
  {
    type: "todo",
    label: "To-do list",
    shortTag: "[]",
    description: "Track actionable tasks with checkboxes",
    shortcut: "- [ ]",
    keywords: ["todo", "task", "checkbox", "check"],
  },
  {
    type: "bulletList",
    label: "Bulleted list",
    shortTag: "•",
    description: "Create a simple bulleted item",
    shortcut: "-",
    keywords: ["bullet", "list", "ul", "dots"],
  },
  {
    type: "numberedList",
    label: "Numbered list",
    shortTag: "1.",
    description: "Ordered sequential list item",
    shortcut: "1.",
    keywords: ["number", "ordered", "list", "ol"],
  },
  {
    type: "toggle",
    label: "Toggle list",
    shortTag: "▸",
    description: "Collapsible section with nested notes",
    shortcut: "details",
    keywords: ["toggle", "collapse", "accordion", "details"],
  },
  {
    type: "quote",
    label: "Quote",
    shortTag: "”",
    description: "Capture an excerpt or thought",
    shortcut: ">",
    keywords: ["quote", "blockquote", "cite"],
  },
  {
    type: "callout",
    label: "Callout",
    shortTag: "!",
    description: "Highlight important context in a calm frame",
    shortcut: "> [!NOTE]",
    keywords: ["callout", "note", "tip", "alert", "info"],
  },
  {
    type: "code",
    label: "Code",
    shortTag: "</>",
    description: "Capture syntax-tagged snippets",
    shortcut: "```",
    keywords: ["code", "snippet", "pre", "fence"],
  },
  {
    type: "table",
    label: "Table",
    shortTag: "⊞",
    description: "Structured rows and columns synced to GFM",
    shortcut: "| col |",
    keywords: ["table", "grid", "rows", "columns"],
  },
  {
    type: "divider",
    label: "Divider",
    shortTag: "—",
    description: "Visually separate blocks with a hairline rule",
    shortcut: "---",
    keywords: ["divider", "hr", "line", "separator"],
  },
] as const;

export function createBlockId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyBlock(type: BlockType = "paragraph", content = ""): DocBlock {
  const base: DocBlock = { id: createBlockId(), type, content };
  if (type === "todo") {
    base.checked = false;
  } else if (type === "code") {
    base.language = "typescript";
  } else if (type === "callout") {
    base.calloutKind = "note";
  } else if (type === "toggle") {
    base.body = "";
    base.open = true;
  } else if (type === "table") {
    base.rows = [
      ["Column 1", "Column 2", "Status"],
      ["Markdown sync", "Portable .md files", "Ready"],
      ["Block order", "Drag or Alt+Arrow", "Ready"],
    ];
  }
  return base;
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = parseTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

export function parseMarkdownToDocument(raw: string): ParsedMarkdownDocument {
  const normalized = raw.replace(/\0/g, "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  let index = 0;
  let frontmatter: string | null = null;

  if (lines[0]?.trim() === "---") {
    const endIdx = lines.slice(1).findIndex((l) => l.trim() === "---");
    if (endIdx !== -1) {
      frontmatter = lines.slice(1, endIdx + 1).join("\n");
      index = endIdx + 2;
    }
  }

  const blocks: DocBlock[] = [];

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();

    if (trimmed === "") {
      index++;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim() || "plaintext";
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index++;
      }
      if (index < lines.length && lines[index].trim().startsWith("```")) {
        index++;
      }
      blocks.push({
        id: createBlockId(),
        type: "code",
        content: codeLines.join("\n"),
        language,
      });
      continue;
    }

    // Collapsible <details><summary>...</summary>...</details>
    if (trimmed.startsWith("<details")) {
      const innerLines: string[] = [];
      if (!trimmed.includes("</details>")) {
        index++;
        while (index < lines.length && !lines[index].includes("</details>")) {
          innerLines.push(lines[index]);
          index++;
        }
        if (index < lines.length) index++;
      } else {
        innerLines.push(trimmed);
        index++;
      }
      const joined = innerLines.join("\n");
      const summaryMatch = joined.match(/<summary>([\s\S]*?)<\/summary>/i);
      const summary = summaryMatch ? summaryMatch[1].trim() : "Toggle section";
      const body = joined
        .replace(/<\/?details[^>]*>/gi, "")
        .replace(/<summary>[\s\S]*?<\/summary>/i, "")
        .trim();
      blocks.push({
        id: createBlockId(),
        type: "toggle",
        content: summary,
        body,
        open: true,
      });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ id: createBlockId(), type: "divider", content: "" });
      index++;
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push({ id: createBlockId(), type: "heading3", content: trimmed.slice(4) });
      index++;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push({ id: createBlockId(), type: "heading2", content: trimmed.slice(3) });
      index++;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push({ id: createBlockId(), type: "heading1", content: trimmed.slice(2) });
      index++;
      continue;
    }

    // Todo
    const todoMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (todoMatch) {
      blocks.push({
        id: createBlockId(),
        type: "todo",
        checked: todoMatch[1].toLowerCase() === "x",
        content: todoMatch[2],
      });
      index++;
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      blocks.push({
        id: createBlockId(),
        type: "bulletList",
        content: trimmed.replace(/^[-*]\s+/, ""),
      });
      index++;
      continue;
    }

    // Numbered list
    const numMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      blocks.push({
        id: createBlockId(),
        type: "numberedList",
        content: numMatch[1],
      });
      index++;
      continue;
    }

    // Callout or Blockquote (> [!NOTE] ...)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
        index++;
      }
      const firstLine = quoteLines[0] ?? "";
      const calloutMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING)\]$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toLowerCase() as CalloutKind;
        blocks.push({
          id: createBlockId(),
          type: "callout",
          calloutKind: kind,
          content: quoteLines.slice(1).join("\n"),
        });
      } else {
        blocks.push({
          id: createBlockId(),
          type: "quote",
          content: quoteLines.join("\n"),
        });
      }
      continue;
    }

    // GFM Table
    if (trimmed.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      const header = parseTableRow(trimmed);
      const rows: string[][] = [header];
      index += 2;
      while (index < lines.length && lines[index].trim().includes("|")) {
        const parsedRow = parseTableRow(lines[index]);
        const normalizedRow = header.map((_, colIdx) => parsedRow[colIdx] ?? "");
        rows.push(normalizedRow);
        index++;
      }
      blocks.push({
        id: createBlockId(),
        type: "table",
        content: "",
        rows,
      });
      continue;
    }

    // Paragraph (coalesce plain adjacent lines until blank line or another block opener)
    const paraLines: string[] = [line];
    index++;
    while (index < lines.length) {
      const next = lines[index];
      const nextTrimmed = next.trim();
      if (
        nextTrimmed === "" ||
        nextTrimmed.startsWith("#") ||
        nextTrimmed.startsWith(">") ||
        nextTrimmed.startsWith("```") ||
        nextTrimmed.startsWith("<details") ||
        /^[-*]\s+/.test(nextTrimmed) ||
        /^\d+\.\s+/.test(nextTrimmed) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrimmed) ||
        (nextTrimmed.includes("|") &&
          index + 1 < lines.length &&
          isTableSeparator(lines[index + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      index++;
    }

    blocks.push({
      id: createBlockId(),
      type: "paragraph",
      content: paraLines.join("\n"),
    });
  }

  if (blocks.length === 0) {
    blocks.push(createEmptyBlock("paragraph", ""));
  }

  return { frontmatter, blocks };
}

function isListLike(type: BlockType): boolean {
  return type === "todo" || type === "bulletList" || type === "numberedList";
}

export function serializeDocumentToMarkdown(doc: ParsedMarkdownDocument): string {
  const parts: string[] = [];

  if (doc.frontmatter !== null && doc.frontmatter.trim().length > 0) {
    parts.push(`---\n${doc.frontmatter.trim()}\n---`);
  }

  let numberedIndex = 1;
  const bodyChunks: string[] = [];

  doc.blocks.forEach((block, i) => {
    const prev = i > 0 ? doc.blocks[i - 1] : null;
    if (block.type === "numberedList") {
      numberedIndex = prev?.type === "numberedList" ? numberedIndex + 1 : 1;
    } else {
      numberedIndex = 1;
    }

    let serialized = "";
    switch (block.type) {
      case "heading1":
        serialized = `# ${block.content}`;
        break;
      case "heading2":
        serialized = `## ${block.content}`;
        break;
      case "heading3":
        serialized = `### ${block.content}`;
        break;
      case "todo":
        serialized = `- [${block.checked ? "x" : " "}] ${block.content}`;
        break;
      case "bulletList":
        serialized = `- ${block.content}`;
        break;
      case "numberedList":
        serialized = `${numberedIndex}. ${block.content}`;
        break;
      case "quote": {
        const quoteLines = block.content.split("\n").map((l) => `> ${l}`);
        serialized = quoteLines.join("\n");
        break;
      }
      case "callout": {
        const tag = (block.calloutKind ?? "note").toUpperCase();
        const bodyLines = (block.content || "").split("\n").map((l) => `> ${l}`);
        serialized = [`> [!${tag}]`, ...bodyLines].join("\n");
        break;
      }
      case "code": {
        const lang = block.language?.trim() || "";
        serialized = `\`\`\`${lang}\n${block.content}\n\`\`\``;
        break;
      }
      case "toggle": {
        const title = block.content || "Toggle";
        const body = block.body ? `\n\n${block.body}\n` : "\n";
        serialized = `<details>\n<summary>${title}</summary>${body}</details>`;
        break;
      }
      case "divider":
        serialized = "---";
        break;
      case "table": {
        const rows = block.rows && block.rows.length > 0 ? block.rows : [["Column 1", "Column 2"]];
        const header = rows[0] ?? ["Column 1"];
        const colCount = Math.max(1, header.length);
        const formatRow = (row: string[]) =>
          `| ${Array.from({ length: colCount }, (_, idx) => (row[idx] ?? "").replace(/\|/g, "\\|")).join(" | ")} |`;
        const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
        const tableLines = [formatRow(header), sep, ...rows.slice(1).map(formatRow)];
        serialized = tableLines.join("\n");
        break;
      }
      case "paragraph":
      default:
        serialized = block.content;
        break;
    }

    if (i > 0 && prev) {
      const compactGap = isListLike(prev.type) && prev.type === block.type;
      bodyChunks.push(compactGap ? `\n${serialized}` : `\n\n${serialized}`);
    } else {
      bodyChunks.push(serialized);
    }
  });

  const bodyString = bodyChunks.join("");
  if (parts.length > 0) {
    return `${parts.join("\n\n")}\n\n${bodyString}\n`;
  }
  return `${bodyString}\n`;
}

function countWordsFast(text: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    const isSpace = ch === 32 || ch === 9 || ch === 10 || ch === 13;
    if (isSpace) {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      count++;
    }
  }
  return count;
}

export function extractDocumentStats(blocks: DocBlock[]): DocumentStats {
  let wordCount = 0;
  const headings: Array<{ id: string; level: 1 | 2 | 3; text: string }> = [];
  const wikiLinkSet = new Set<string>();

  for (const block of blocks) {
    const isEmbeddedCanvasJson =
      block.type === "code" &&
      typeof block.language === "string" &&
      block.language.toLowerCase().startsWith("excalidraw");

    if (!isEmbeddedCanvasJson) {
      if (block.content) wordCount += countWordsFast(block.content);
      if (block.body) wordCount += countWordsFast(block.body);
      if (block.rows) {
        for (const row of block.rows) {
          for (const cell of row) {
            if (cell) wordCount += countWordsFast(cell);
          }
        }
      }
    }

    if (block.type === "heading1" || block.type === "heading2" || block.type === "heading3") {
      const level = block.type === "heading1" ? 1 : block.type === "heading2" ? 2 : 3;
      headings.push({
        id: block.id,
        level,
        text: block.content.trim() || "Untitled heading",
      });
    }

    if (!isEmbeddedCanvasJson) {
      const scanTargets = [block.content, block.body ?? ""];
      if (block.rows) {
        for (const row of block.rows) {
          for (const cell of row) {
            if (cell) scanTargets.push(cell);
          }
        }
      }
      for (const segment of scanTargets) {
        if (!segment.includes("[[")) continue;
        for (const match of segment.matchAll(/\[\[([^\]]+)\]\]/g)) {
          const target = match[1]?.trim();
          if (!target) continue;
          const [pathPart] = target.split(/[|#]/, 1);
          if (pathPart && isSafeVaultPath(pathPart.trim())) {
            wikiLinkSet.add(target);
          }
        }
      }
    }
  }

  return {
    wordCount,
    blockCount: blocks.length,
    headings,
    wikiLinks: Array.from(wikiLinkSet),
  };
}

export type InlineFormatKind = "bold" | "italic" | "strike" | "code" | "wikilink" | "link";

export function applyInlineFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  kind: InlineFormatKind,
): { nextValue: string; nextCursorStart: number; nextCursorEnd: number } {
  const start = Math.min(selectionStart, selectionEnd);
  const end = Math.max(selectionStart, selectionEnd);
  const selected = value.slice(start, end);
  const fallback =
    kind === "link"
      ? "link label"
      : kind === "wikilink"
        ? "Linked Note"
        : kind === "code"
          ? "code"
          : "text";
  const inner = selected || fallback;

  let prefix = "";
  let suffix = "";
  switch (kind) {
    case "bold":
      prefix = "**";
      suffix = "**";
      break;
    case "italic":
      prefix = "*";
      suffix = "*";
      break;
    case "strike":
      prefix = "~~";
      suffix = "~~";
      break;
    case "code":
      prefix = "`";
      suffix = "`";
      break;
    case "wikilink":
      prefix = "[[";
      suffix = "]]";
      break;
    case "link":
      prefix = "[";
      suffix = "](https://)";
      break;
  }

  // Toggle off if already wrapped
  if (
    selected.length > 0 &&
    selected.startsWith(prefix) &&
    selected.endsWith(suffix) &&
    selected.length >= prefix.length + suffix.length
  ) {
    const unwrapped = selected.slice(prefix.length, selected.length - suffix.length);
    const nextValue = value.slice(0, start) + unwrapped + value.slice(end);
    return { nextValue, nextCursorStart: start, nextCursorEnd: start + unwrapped.length };
  }

  const nextValue = value.slice(0, start) + prefix + inner + suffix + value.slice(end);
  const nextStart = start + prefix.length;
  const nextEnd = nextStart + inner.length;
  return { nextValue, nextCursorStart: nextStart, nextCursorEnd: nextEnd };
}

export type InlineSegment =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "strike"; value: string }
  | { kind: "code"; value: string }
  | { kind: "wikilink"; value: string }
  | { kind: "link"; label: string; href: string };

export function tokenizeInlineMarkdown(text: string): InlineSegment[] {
  if (!text) return [];
  const pattern = /(\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)/g;
  const segments: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ kind: "text", value: text.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith("[[") && token.endsWith("]]")) {
      const inner = token.slice(2, -2);
      const [pathPart] = inner.split(/[|#]/, 1);
      if (pathPart && isSafeVaultPath(pathPart.trim())) {
        segments.push({ kind: "wikilink", value: inner });
      } else {
        segments.push({ kind: "text", value: token });
      }
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const safeHref = m ? sanitizeVaultUrl(m[2]) : null;
      if (m && safeHref) {
        segments.push({ kind: "link", label: m[1], href: safeHref });
      } else {
        segments.push({ kind: "text", value: token });
      }
    } else if (token.startsWith("`") && token.endsWith("`")) {
      segments.push({ kind: "code", value: token.slice(1, -1) });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ kind: "bold", value: token.slice(2, -2) });
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      segments.push({ kind: "strike", value: token.slice(2, -2) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      segments.push({ kind: "italic", value: token.slice(1, -1) });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    segments.push({ kind: "text", value: text.slice(lastIndex) });
  }

  return segments;
}
