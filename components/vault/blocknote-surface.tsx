"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { BlockNoteSchema, defaultBlockSpecs, filterSuggestionItems } from "@blocknote/core";
import { SuggestionMenu } from "@blocknote/core/extensions";
import {
  createReactBlockSpec,
  type DefaultReactSuggestionItem,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  type SuggestionMenuProps,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";

import "@blocknote/shadcn/style.css";

import { DatabaseWorkspace } from "@/components/vault/database-workspace";
import { isCanvasFilePath } from "@/lib/modus-canvas";
import {
  createBlankDatabaseDoc,
  type DbViewType,
  type ModusDatabaseDoc,
  parseDatabaseJson,
  serializeDatabaseJson,
} from "@/lib/modus-db";
import type {
  VaultEditorSettings,
  VaultFileRecord,
  VaultFontSize,
  VaultFontStyle,
} from "@/lib/modus-vault";
import { resolveVaultAssetUrl, saveVaultAsset } from "@/lib/modus-vault";

export interface BlockNoteSurfaceProps {
  /** Markdown body (without YAML frontmatter) to load into BlockNote */
  markdownBody: string;
  /** Monotonic revision key bumped when external raw `.md` edits occur in Split mode */
  externalRevision: number;
  fontStyle: VaultFontStyle;
  fontSize: VaultFontSize;
  /** Live vault files for reactive `[[` link autocomplete without manual re-indexing */
  vaultFiles: VaultFileRecord[];
  currentFilePath: string;
  /** Optional editor settings forwarded to inline databases */
  settings?: VaultEditorSettings;
  /** Optional callback for navigating `[[WikiLinks]]` from inline database blocks */
  onOpenWikiLink?: (target: string) => void;
  /** Optional callback to promote inline database rows into standalone `.md` notes */
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  /** Optional callback to persist updates to external `.db.md` files (two-way relations / linked DBs) */
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
  /** Optional callback to open or create a linked Excalidraw canvas */
  onOpenOrCreateCanvas?: () => void;
  /** Optional callback to open the Markdown/CSV vault import picker */
  onImportMarkdown?: () => void;
  /** Triggered on user edits inside BlockNote, returning serialized Markdown */
  onChangeBody: (nextMarkdownBody: string) => void;
  /** Whether the editor accepts user edits (false when page is locked) */
  editable?: boolean;
  /** Callback ref allowing the parent Document Outline sidebar to jump to a heading */
  scrollHandlerRef?: React.MutableRefObject<((headingIndex: number, text: string) => void) | null>;
  /** Callback ref allowing toolbar Insert button to open the `/` command palette */
  openSlashMenuRef?: React.MutableRefObject<(() => void) | null>;
  /** Callback ref allowing parent toolbar to insert linked `[[File]]` lines into BlockNote */
  insertLinksTextRef?: React.MutableRefObject<((targets: VaultFileRecord[]) => void) | null>;
  /** Callback ref allowing parent toolbar to insert an inline database into normal `.md` files */
  insertInlineDbRef?: React.MutableRefObject<((initialView?: DbViewType) => void) | null>;
}

interface InlineDbHostContextValue {
  vaultFiles: VaultFileRecord[];
  currentFilePath: string;
  settings: VaultEditorSettings;
  onOpenWikiLink?: (target: string) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
}

const DEFAULT_INLINE_SETTINGS: VaultEditorSettings = {
  theme: "system",
  fontStyle: "sans",
  fontSize: "md",
  editorWidth: "readable",
  showWordCount: true,
  showOutline: true,
  autoSaveMs: 1200,
};

const InlineDbHostContext = React.createContext<InlineDbHostContextValue>({
  vaultFiles: [],
  currentFilePath: "",
  settings: DEFAULT_INLINE_SETTINGS,
});

function InlineModusDatabaseRenderer({
  block,
  editor,
}: {
  block: { id: string; props: { dbJson: string } };
  editor: {
    updateBlock: (
      target: { id: string },
      update: { type: "modusDatabase"; props: { dbJson: string } },
    ) => void;
    removeBlocks: (targets: Array<{ id: string }>) => void;
  };
}) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const hostCtx = React.useContext(InlineDbHostContext);

  // Keep latest serialized JSON in a ref so rapid edits inside cells compose reliably
  const latestJsonRef = React.useRef(block.props.dbJson);
  React.useEffect(() => {
    latestJsonRef.current = block.props.dbJson;
  }, [block.props.dbJson]);

  // Prevent ProseMirror from intercepting keystrokes inside inline DB inputs, selects, or cells
  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const stopKey = (ev: Event) => {
      ev.stopPropagation();
    };
    el.addEventListener("keydown", stopKey);
    el.addEventListener("keyup", stopKey);
    el.addEventListener("keypress", stopKey);
    return () => {
      el.removeEventListener("keydown", stopKey);
      el.removeEventListener("keyup", stopKey);
      el.removeEventListener("keypress", stopKey);
    };
  }, []);

  const doc = React.useMemo(
    () => parseDatabaseJson(block.props.dbJson || "", "Inline Database"),
    [block.props.dbJson],
  );

  const handleChangeDoc = React.useCallback(
    (updater: (prev: ModusDatabaseDoc) => ModusDatabaseDoc) => {
      const current = parseDatabaseJson(latestJsonRef.current || "", "Inline Database");
      const nextDoc = updater(current);
      const nextJson = serializeDatabaseJson(nextDoc);
      latestJsonRef.current = nextJson;
      editor.updateBlock(block, {
        type: "modusDatabase",
        props: { dbJson: nextJson },
      });
    },
    [block, editor],
  );

  return (
    <div
      ref={hostRef}
      contentEditable={false}
      className="my-2.5 w-full rounded-2xl border border-border/85 bg-card/85 p-3.5 shadow-xs sm:p-4"
    >
      <DatabaseWorkspace
        doc={doc}
        onChangeDoc={handleChangeDoc}
        allFiles={hostCtx.vaultFiles}
        settings={hostCtx.settings}
        currentFilePath={hostCtx.currentFilePath}
        variant="inline"
        onOpenWikiLink={(target) => hostCtx.onOpenWikiLink?.(target)}
        onCreateStandaloneNote={hostCtx.onCreateStandaloneNote}
        onUpdateExternalFile={hostCtx.onUpdateExternalFile}
        onRemoveInlineBlock={() => editor.removeBlocks([block])}
      />
    </div>
  );
}

const createModusDatabaseBlock = createReactBlockSpec(
  {
    type: "modusDatabase" as const,
    propSchema: {
      dbJson: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <InlineModusDatabaseRenderer
        block={props.block}
        editor={
          props.editor as unknown as {
            updateBlock: (
              target: { id: string },
              update: { type: "modusDatabase"; props: { dbJson: string } },
            ) => void;
            removeBlocks: (targets: Array<{ id: string }>) => void;
          }
        }
      />
    ),
    parse: (element) => {
      if (element.tagName === "PRE") {
        const code = element.querySelector("code.language-modus-db");
        if (code?.textContent) {
          return { dbJson: code.textContent.trim() };
        }
      }
      if (element.hasAttribute("data-modus-db")) {
        return { dbJson: element.getAttribute("data-modus-db") ?? "" };
      }
      return undefined;
    },
    toExternalHTML: (props) => {
      const json =
        props.block.props.dbJson ||
        serializeDatabaseJson(createBlankDatabaseDoc("Untitled Database"));
      return (
        <pre>
          <code className="language-modus-db">{json}</code>
        </pre>
      );
    },
  },
);

const modusBlockNoteSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    modusDatabase: createModusDatabaseBlock(),
  },
});

function extractPlainBlockText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((item) =>
      item && typeof item === "object" && "text" in item && typeof item.text === "string"
        ? item.text
        : "",
    )
    .join("");
}

/**
 * Upgrades parsed `codeBlock` nodes with language `"modus-db"` into interactive inline database blocks,
 * guaranteeing lossless Markdown round-tripping across both BlockNote and Raw `.md` / Split views.
 */
function upgradeModusDbCodeBlocks<
  T extends { type: string; props?: Record<string, unknown>; content?: unknown; children?: T[] },
>(blocks: T[]): T[] {
  return blocks.map((b) => {
    if (b.type === "codeBlock" && b.props?.language === "modus-db") {
      const raw = extractPlainBlockText(b.content);
      const dbJson = serializeDatabaseJson(parseDatabaseJson(raw, "Inline Database"));
      return {
        type: "modusDatabase",
        props: { dbJson },
      } as unknown as T;
    }
    if (Array.isArray(b.children) && b.children.length > 0) {
      return { ...b, children: upgradeModusDbCodeBlocks(b.children) };
    }
    return b;
  });
}

const SLASH_SHORT_TAGS: Record<string, string> = {
  Text: "T",
  Paragraph: "T",
  "Heading 1": "H1",
  "Heading 2": "H2",
  "Heading 3": "H3",
  "Heading 4": "H4",
  "Heading 5": "H5",
  "Heading 6": "H6",
  "Bullet List": "•",
  "Bulleted list": "•",
  "Numbered List": "1.",
  "Numbered list": "1.",
  "Check List": "☑",
  "To-do list": "☑",
  "Toggle List": "▸",
  "Toggle list": "▸",
  "Toggle Heading 1": "H1▸",
  "Toggle Heading 2": "H2▸",
  "Toggle Heading 3": "H3▸",
  Page: "PG",
  Callout: "!",
  Quote: "”",
  Table: "⊞",
  Divider: "―",
  "Link to page": "↗",
  "Link Vault Note": "[[",
  Image: "IMG",
  Video: "VID",
  Audio: "AUD",
  "Code Block": "</>",
  Code: "</>",
  File: "FILE",
  "Web bookmark": "BM",
  "Table view": "TB",
  "Board view": "BD",
  "Gallery view": "GL",
  "List view": "LS",
  "Feed view": "FD",
  "Calendar view": "CA",
  "Timeline view": "TL",
  "Vertical bar chart": "▮▮",
  "Horizontal bar chart": "≡",
  "Line chart": "∿",
  "Donut chart": "◔",
  Form: "FM",
  "Database - Inline": "DB",
  "Database - Full page": "DB↗",
  "Table of contents": "TOC",
  "Block equation": "∑",
  "2 columns": "2C",
  "3 columns": "3C",
  "4 columns": "4C",
  "5 columns": "5C",
  "Code - Mermaid": "MD",
  "Code - HTML": "HT",
  "Mention a page": "@",
  "Date or reminder": "DT",
  Emoji: "☺",
  "Inline equation": "√x",
  Embed: "<>",
  Excalidraw: "EX",
  PDF: "PDF",
  "GitHub Gist": "GH",
  Tweet: "𝕏",
  "Google Maps": "MAP",
  Figma: "FG",
  CodePen: "CP",
  Loom: "LM",
  YouTube: "YT",
  Replit: "RP",
  Miro: "MR",
  Linear: "LN",
  "Text and Markdown": ".MD",
  CSV: "CSV",
};

const TEXT_COLOR_PREVIEW: Record<string, string> = {
  "Default text": "text-foreground",
  "Gray text": "text-zinc-400",
  "Brown text": "text-amber-600/80",
  "Orange text": "text-orange-400",
  "Yellow text": "text-yellow-400",
  "Green text": "text-emerald-400",
  "Blue text": "text-sky-400",
  "Purple text": "text-purple-400",
  "Pink text": "text-pink-400",
  "Red text": "text-rose-400",
};

const BG_COLOR_PREVIEW: Record<string, string> = {
  "Default background": "bg-transparent border-border",
  "Gray background": "bg-zinc-600/45 border-zinc-500/40",
  "Brown background": "bg-amber-900/55 border-amber-700/40",
  "Orange background": "bg-orange-800/55 border-orange-600/40",
  "Yellow background": "bg-yellow-700/50 border-yellow-500/40",
  "Green background": "bg-emerald-800/55 border-emerald-600/40",
  "Blue background": "bg-sky-800/55 border-sky-600/40",
  "Purple background": "bg-purple-800/55 border-purple-600/40",
  "Pink background": "bg-pink-800/55 border-pink-600/40",
  "Red background": "bg-rose-800/55 border-rose-600/40",
};

function formatShortcutBadge(raw?: string): string | null {
  if (!raw) return null;
  return raw.replace("Mod-", "Ctrl+").replace("Alt-", "Alt+").replace("Shift-", "Shift+");
}

/**
 * Custom Notion-style `/` Command Palette replacing BlockNote's default SuggestionMenu.
 * Matches matte popover surfaces, grouped sections, right-aligned shortcuts, color swatches,
 * and a pinned `Close menu (esc)` footer.
 */
function ModusSlashMenu({
  items,
  selectedIndex,
  onItemClick,
}: SuggestionMenuProps<DefaultReactSuggestionItem>) {
  const listRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (selectedIndex === undefined || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-slash-index="${selectedIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const groupedSections = React.useMemo(() => {
    const groups: Array<{
      label: string;
      entries: Array<{ item: DefaultReactSuggestionItem; index: number }>;
    }> = [];
    const groupMap = new Map<string, number>();

    items.forEach((item, index) => {
      const groupName = item.group || "Basic blocks";
      let gIdx = groupMap.get(groupName);
      if (gIdx === undefined) {
        gIdx = groups.length;
        groupMap.set(groupName, gIdx);
        groups.push({ label: groupName, entries: [] });
      }
      groups[gIdx].entries.push({ item, index });
    });

    return groups;
  }, [items]);

  const handleCloseMenu = () => {
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
    document.activeElement?.dispatchEvent(event);
  };

  return (
    <nav
      aria-label="Insert block"
      className="w-[316px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
    >
      <div
        ref={listRef}
        className="modus-bn-slash-list max-h-[min(64vh,430px)] overflow-y-auto px-1.5 py-1.5"
      >
        {items.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            No matching blocks
          </div>
        ) : (
          groupedSections.map((section, sectionIdx) => (
            <div
              key={section.label}
              className={sectionIdx > 0 ? "mt-1.5 border-t border-border/80 pt-1.5" : ""}
            >
              <div className="px-2 pt-1 pb-1 text-[11px] font-medium text-muted-foreground">
                {section.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {section.entries.map(({ item, index }) => {
                  const isSelected = selectedIndex === index;
                  const shortTag =
                    SLASH_SHORT_TAGS[item.title] ?? item.title.slice(0, 2).toUpperCase();
                  const shortcut = formatShortcutBadge(item.badge);
                  const textColorClass = TEXT_COLOR_PREVIEW[item.title];
                  const bgColorClass = BG_COLOR_PREVIEW[item.title];

                  return (
                    <button
                      key={`${section.label}:${item.title}`}
                      type="button"
                      aria-current={isSelected ? "true" : undefined}
                      data-slash-index={index}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onItemClick?.(item)}
                      className={`flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        isSelected ? "bg-accent text-foreground" : "hover:bg-accent/70"
                      }`}
                    >
                      {textColorClass ? (
                        <span
                          className={`flex size-6 shrink-0 items-center justify-center rounded-md border border-border/70 bg-background/50 text-[13px] font-semibold ${textColorClass}`}
                        >
                          A
                        </span>
                      ) : bgColorClass ? (
                        <span
                          className={`size-6 shrink-0 rounded-md border ${bgColorClass}`}
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-muted-foreground">
                          {shortTag}
                        </span>
                      )}

                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                        {item.title}
                      </span>

                      {shortcut && (
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground/80">
                          {shortcut}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border bg-background/35 px-3 py-1.5 text-[12px] text-muted-foreground">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleCloseMenu}
          className="cursor-pointer rounded px-0.5 font-medium hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          Close menu
        </button>
        <span className="font-mono text-[11px] text-muted-foreground/80">esc</span>
      </div>
    </nav>
  );
}

/**
 * Client-only BlockNote editor surface styled with Threadboard monochrome & brand-purple tokens.
 * Supports inline Notion-style databases directly inside normal `.md` files via `/database`.
 * Loaded dynamically via `next/dynamic(..., { ssr: false })` inside `BlockEditor`.
 */
export const BlockNoteSurface = React.memo(function BlockNoteSurface({
  markdownBody,
  externalRevision,
  fontStyle,
  fontSize,
  vaultFiles,
  currentFilePath,
  settings,
  onOpenWikiLink,
  onCreateStandaloneNote,
  onUpdateExternalFile,
  onOpenOrCreateCanvas,
  onImportMarkdown,
  onChangeBody,
  editable = true,
  scrollHandlerRef,
  openSlashMenuRef,
  insertLinksTextRef,
  insertInlineDbRef,
}: BlockNoteSurfaceProps) {
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({
    schema: modusBlockNoteSchema,
    placeholders: {
      default: "Press / to insert blocks",
      heading: "Heading",
    },
    uploadFile: async (file) => saveVaultAsset(file),
    resolveFileUrl: async (url) => resolveVaultAssetUrl(url),
  });
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const suppressNextChangeRef = React.useRef(false);
  const lastLoadedRevisionRef = React.useRef<number>(-1);
  const lastBodyRef = React.useRef<string>(markdownBody);

  const hostCtxValue = React.useMemo<InlineDbHostContextValue>(
    () => ({
      vaultFiles,
      currentFilePath,
      settings: settings ?? DEFAULT_INLINE_SETTINGS,
      onOpenWikiLink,
      onCreateStandaloneNote,
      onUpdateExternalFile,
    }),
    [
      currentFilePath,
      onCreateStandaloneNote,
      onOpenWikiLink,
      onUpdateExternalFile,
      settings,
      vaultFiles,
    ],
  );

  // Enforce lazy & async image decoding inside the editor so large media vaults scroll smoothly
  React.useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const tagImages = () => {
      for (const img of root.querySelectorAll("img")) {
        if (!img.hasAttribute("loading")) img.setAttribute("loading", "lazy");
        if (!img.hasAttribute("decoding")) img.setAttribute("decoding", "async");
      }
    };
    tagImages();
    const observer = new MutationObserver(tagImages);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  // Sync Markdown into BlockNote cleanly on mount or external Raw `.md` updates without firing onChange
  React.useEffect(() => {
    if (lastLoadedRevisionRef.current === externalRevision) return;
    lastLoadedRevisionRef.current = externalRevision;
    lastBodyRef.current = markdownBody;

    const parsed = upgradeModusDbCodeBlocks(editor.tryParseMarkdownToBlocks(markdownBody));
    const targetBlocks = parsed.length > 0 ? parsed : [{ type: "paragraph" as const, content: "" }];

    suppressNextChangeRef.current = true;
    editor.replaceBlocks(
      editor.document,
      targetBlocks as unknown as Parameters<typeof editor.replaceBlocks>[1],
    );
    queueMicrotask(() => {
      suppressNextChangeRef.current = false;
    });
  }, [editor, externalRevision, markdownBody]);

  // Register heading scroll handler for the sticky right Document Outline sidebar
  React.useEffect(() => {
    if (!scrollHandlerRef) return;
    scrollHandlerRef.current = (headingIndex: number, text: string) => {
      const root = containerRef.current;
      if (!root) return;
      const headings = Array.from(root.querySelectorAll('[data-content-type="heading"]'));
      const target =
        headings[headingIndex] ??
        headings.find((el) => el.textContent?.trim() === text.trim()) ??
        null;
      if (target instanceof HTMLElement) {
        const prefersReducedMotion =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "center",
        });
      }
    };
    return () => {
      scrollHandlerRef.current = null;
    };
  }, [scrollHandlerRef]);

  // Expose toolbar command trigger to open BlockNote's `/` palette from anywhere
  React.useEffect(() => {
    if (!openSlashMenuRef) return;
    openSlashMenuRef.current = () => {
      editor.focus();
      editor.getExtension(SuggestionMenu)?.openSuggestionMenu("/", {
        deleteTriggerCharacter: false,
        ignoreQueryLength: true,
      });
    };
    return () => {
      openSlashMenuRef.current = null;
    };
  }, [editor, openSlashMenuRef]);

  const insertInlineDatabaseBlock = React.useCallback(
    (
      initialView: DbViewType = "table",
      replaceCurrentEmpty = false,
      options?: { chartKind?: "bar" | "hbar" | "line" | "donut" },
    ) => {
      const doc = createBlankDatabaseDoc("Database", initialView);
      if (initialView === "chart" && options?.chartKind) {
        const chartView = doc.views.find((v) => v.type === "chart");
        if (chartView) {
          chartView.chart = {
            ...(chartView.chart ?? { xProp: "title", agg: "count" }),
            kind: options.chartKind,
          };
        }
      }
      const dbJson = serializeDatabaseJson(doc);
      const newBlock = {
        type: "modusDatabase" as const,
        props: { dbJson },
      };

      const cursorBlock = editor.getTextCursorPosition().block;
      if (
        replaceCurrentEmpty &&
        cursorBlock &&
        extractPlainBlockText(cursorBlock.content).trim() === ""
      ) {
        editor.replaceBlocks([cursorBlock], [newBlock]);
        return;
      }

      const anchor = cursorBlock ?? editor.document[editor.document.length - 1];
      if (anchor) {
        editor.insertBlocks([newBlock], anchor, "after");
      } else {
        editor.replaceBlocks(editor.document, [newBlock]);
      }
    },
    [editor],
  );

  React.useEffect(() => {
    if (!insertInlineDbRef) return;
    insertInlineDbRef.current = (initialView?: DbViewType) => {
      editor.focus();
      insertInlineDatabaseBlock(initialView ?? "table", false);
    };
    return () => {
      insertInlineDbRef.current = null;
    };
  }, [editor, insertInlineDatabaseBlock, insertInlineDbRef]);

  // Expose multi-file link insertion helper from toolbar Link Files dialog
  React.useEffect(() => {
    if (!insertLinksTextRef) return;
    insertLinksTextRef.current = (targets: VaultFileRecord[]) => {
      if (targets.length === 0) return;
      editor.focus();
      const inlineLinks = targets.flatMap((file, index) => [
        ...(index > 0 ? [{ type: "text" as const, text: " · ", styles: {} }] : []),
        { type: "text" as const, text: `[[${file.title}]]`, styles: {} },
      ]);
      const lastBlock = editor.document[editor.document.length - 1];
      if (lastBlock) {
        editor.insertBlocks([{ type: "paragraph", content: inlineLinks }], lastBlock, "after");
      } else {
        editor.insertInlineContent(inlineLinks);
      }
    };
    return () => {
      insertLinksTextRef.current = null;
    };
  }, [editor, insertLinksTextRef]);

  const insertMarkdownSnippet = React.useCallback(
    (snippet: string) => {
      const parsed = upgradeModusDbCodeBlocks(editor.tryParseMarkdownToBlocks(snippet));
      const blocks =
        parsed.length > 0 ? parsed : [{ type: "paragraph" as const, content: snippet }];
      const cursorBlock = editor.getTextCursorPosition().block;
      const anchor = cursorBlock ?? editor.document[editor.document.length - 1];
      if (
        cursorBlock &&
        extractPlainBlockText(cursorBlock.content).trim() === ""
      ) {
        editor.replaceBlocks(
          [cursorBlock],
          blocks as unknown as Parameters<typeof editor.replaceBlocks>[1],
        );
      } else if (anchor) {
        editor.insertBlocks(
          blocks as unknown as Parameters<typeof editor.insertBlocks>[0],
          anchor,
          "after",
        );
      }
    },
    [editor],
  );

  const insertCodeBlock = React.useCallback(
    (language: string, body = "") => {
      const cursorBlock = editor.getTextCursorPosition().block;
      const codeBlock = {
        type: "codeBlock" as const,
        props: { language },
        content: body,
      };
      if (
        cursorBlock &&
        extractPlainBlockText(cursorBlock.content).trim() === ""
      ) {
        editor.replaceBlocks(
          [cursorBlock],
          [codeBlock] as unknown as Parameters<typeof editor.replaceBlocks>[1],
        );
      } else if (cursorBlock) {
        editor.insertBlocks(
          [codeBlock] as unknown as Parameters<typeof editor.insertBlocks>[0],
          cursorBlock,
          "after",
        );
      }
    },
    [editor],
  );

  const insertLinkCardBlock = React.useCallback(
    (label: string, urlPlaceholder = "https://") => {
      const rawUrl =
        typeof window !== "undefined"
          ? window.prompt(`Paste ${label} URL`, urlPlaceholder)
          : null;
      const trimmed = rawUrl?.trim();
      if (!trimmed) return;
      const safeUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      insertMarkdownSnippet(`> **${label}** — [${safeUrl}](${safeUrl})\n`);
    },
    [insertMarkdownSnippet],
  );

  const insertTableOfContents = React.useCallback(() => {
    const headings = editor.document
      .filter((b) => b.type === "heading")
      .map((b) => ({
        level: Number((b.props as { level?: number } | undefined)?.level ?? 1),
        text: extractPlainBlockText(b.content).trim(),
      }))
      .filter((h) => h.text.length > 0);
    if (headings.length === 0) {
      insertMarkdownSnippet("**Table of contents**\n\n- Add headings to populate this outline.\n");
      return;
    }
    const md = [
      "**Table of contents**",
      "",
      ...headings.map((h) => `${"  ".repeat(Math.max(0, h.level - 1))}- ${h.text}`),
    ].join("\n");
    insertMarkdownSnippet(md);
  }, [editor, insertMarkdownSnippet]);

  const insertColumnsScaffold = React.useCallback(
    (count: number) => {
      const headers = Array.from({ length: count }, (_, i) => `Column ${i + 1}`).join(" | ");
      const sep = Array.from({ length: count }, () => "---").join(" | ");
      const row = Array.from({ length: count }, () => " ").join(" | ");
      insertMarkdownSnippet(`| ${headers} |\n| ${sep} |\n| ${row} |\n`);
    },
    [insertMarkdownSnippet],
  );

  const getAllSlashItems = React.useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const defaults = getDefaultReactSlashMenuItems(editor);
      const basicShortcutByTitle: Record<string, string> = {
        Paragraph: "",
        "Heading 1": "#",
        "Heading 2": "##",
        "Heading 3": "###",
        "Heading 4": "####",
        "Bullet List": "-",
        "Numbered List": "1.",
        "Check List": "[]",
        "Toggle List": ">",
        "Toggle Heading 1": "# >",
        "Toggle Heading 2": "## >",
        "Toggle Heading 3": "### >",
        Quote: '"',
        Divider: "---",
      };

      const normalizedDefaults = defaults.map((item) => {
        if (item.title === "Paragraph") {
          return { ...item, title: "Text", group: "Basic blocks", badge: undefined };
        }
        if (item.title === "Bullet List") {
          return { ...item, title: "Bulleted list", group: "Basic blocks", badge: "-" };
        }
        if (item.title === "Numbered List") {
          return { ...item, title: "Numbered list", group: "Basic blocks", badge: "1." };
        }
        if (item.title === "Check List") {
          return { ...item, title: "To-do list", group: "Basic blocks", badge: "[]" };
        }
        if (item.title === "Toggle List") {
          return { ...item, title: "Toggle list", group: "Basic blocks", badge: ">" };
        }
        if (item.title === "Code Block") {
          return { ...item, title: "Code", group: "Media", badge: undefined };
        }
        if (item.title.startsWith("Toggle Heading")) {
          return {
            ...item,
            group: "Advanced blocks",
            badge: basicShortcutByTitle[item.title] ?? item.badge,
          };
        }
        if (["Heading 1", "Heading 2", "Heading 3", "Heading 4", "Quote", "Table", "Divider"].includes(item.title)) {
          return {
            ...item,
            group: "Basic blocks",
            badge: basicShortcutByTitle[item.title] || undefined,
          };
        }
        if (["Image", "Video", "Audio", "File"].includes(item.title)) {
          return { ...item, group: "Media", badge: undefined };
        }
        if (item.title === "Emoji") {
          return { ...item, group: "Inline", badge: undefined };
        }
        return { ...item, badge: undefined };
      });

      const extraBasicItems: DefaultReactSuggestionItem[] = [
        ...(onCreateStandaloneNote
          ? [
              {
                title: "Page",
                subtext: "Create a linked sub-page inside this vault",
                aliases: ["page", "subpage", "new page", "note"],
                group: "Basic blocks",
                onItemClick: () => {
                  const rawTitle =
                    typeof window !== "undefined" ? window.prompt("New page title", "") : "";
                  if (rawTitle === null) return;
                  const cleanTitle = rawTitle.trim();
                  const folder = currentFilePath.includes("/")
                    ? currentFilePath.slice(0, currentFilePath.lastIndexOf("/"))
                    : "";
                  void onCreateStandaloneNote(cleanTitle, "", folder).then((createdPath) => {
                    if (!createdPath) return;
                    const label = cleanTitle || "New page";
                    editor.insertInlineContent([
                      { type: "text", text: `[[${label}]] `, styles: {} },
                    ]);
                  });
                },
              } satisfies DefaultReactSuggestionItem,
            ]
          : []),
        {
          title: "Callout",
          subtext: "Highlight an important note or tip",
          aliases: ["callout", "note", "info", "tip", "alert", "banner"],
          group: "Basic blocks",
          onItemClick: () => insertMarkdownSnippet("> [!NOTE] Write your callout here\n"),
        },
        {
          title: "Link to page",
          subtext: "Link to another note or canvas via [[WikiLinks]]",
          aliases: ["link", "wikilink", "note", "backlink", "page", "[["],
          group: "Basic blocks",
          onItemClick: () => {
            editor.getExtension(SuggestionMenu)?.openSuggestionMenu("[", {
              deleteTriggerCharacter: false,
              ignoreQueryLength: true,
            });
          },
        },
      ];

      const extraMediaItems: DefaultReactSuggestionItem[] = [
        {
          title: "Web bookmark",
          subtext: "Save a clean link card in Markdown",
          aliases: ["bookmark", "web", "url", "link card"],
          group: "Media",
          onItemClick: () => insertLinkCardBlock("Bookmark"),
        },
      ];

      const databaseItems: DefaultReactSuggestionItem[] = [
        {
          title: "Table view",
          aliases: ["table", "database", "db", "grid", "spreadsheet"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("table", true),
        },
        {
          title: "Board view",
          aliases: ["board", "kanban", "status", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("board", true),
        },
        {
          title: "Gallery view",
          aliases: ["gallery", "cards", "grid", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("gallery", true),
        },
        {
          title: "List view",
          aliases: ["list", "database", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("list", true),
        },
        {
          title: "Feed view",
          aliases: ["feed", "updates", "stream", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("feed", true),
        },
        {
          title: "Calendar view",
          aliases: ["calendar", "schedule", "events", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("calendar", true),
        },
        {
          title: "Timeline view",
          aliases: ["timeline", "gantt", "roadmap", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("timeline", true),
        },
        {
          title: "Vertical bar chart",
          aliases: ["bar chart", "chart", "vertical", "graph", "analytics"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "bar" }),
        },
        {
          title: "Horizontal bar chart",
          aliases: ["horizontal bar", "chart", "graph"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "hbar" }),
        },
        {
          title: "Line chart",
          aliases: ["line chart", "chart", "trend", "graph"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "line" }),
        },
        {
          title: "Donut chart",
          aliases: ["donut", "pie", "chart", "ring"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "donut" }),
        },
        {
          title: "Form",
          aliases: ["form", "survey", "input", "db"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("form", true),
        },
        {
          title: "Database - Inline",
          aliases: ["database", "inline database", "db", "collection"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("table", true),
        },
        ...(onCreateStandaloneNote
          ? [
              {
                title: "Database - Full page",
                aliases: ["full page database", "db page", "new database"],
                group: "Database",
                onItemClick: () => {
                  const rawTitle =
                    typeof window !== "undefined" ? window.prompt("Database name", "Database") : "";
                  const cleanTitle = (rawTitle ?? "").trim();
                  if (!cleanTitle) return;
                  const folder = currentFilePath.includes("/")
                    ? currentFilePath.slice(0, currentFilePath.lastIndexOf("/"))
                    : "";
                  const dbBody = `# ${cleanTitle}\n\n\`\`\`modus-db\n${serializeDatabaseJson(createBlankDatabaseDoc(cleanTitle, "table"))}\n\`\`\`\n`;
                  void onCreateStandaloneNote(cleanTitle, dbBody, folder).then(
                    (createdPath) => {
                      if (!createdPath) return;
                      editor.insertInlineContent([
                        { type: "text", text: `[[${cleanTitle}]] `, styles: {} },
                      ]);
                    },
                  );
                },
              } satisfies DefaultReactSuggestionItem,
            ]
          : []),
      ];

      const advancedItems: DefaultReactSuggestionItem[] = [
        {
          title: "Table of contents",
          aliases: ["toc", "table of contents", "outline", "headings"],
          group: "Advanced blocks",
          onItemClick: insertTableOfContents,
        },
        {
          title: "Block equation",
          aliases: ["equation", "math", "latex", "katex", "$$"],
          group: "Advanced blocks",
          onItemClick: () => insertCodeBlock("latex", "$$\nE = mc^2\n$$"),
        },
        {
          title: "2 columns",
          aliases: ["2 columns", "columns", "two columns", "layout"],
          group: "Advanced blocks",
          onItemClick: () => insertColumnsScaffold(2),
        },
        {
          title: "3 columns",
          aliases: ["3 columns", "columns", "three columns", "layout"],
          group: "Advanced blocks",
          onItemClick: () => insertColumnsScaffold(3),
        },
        {
          title: "4 columns",
          aliases: ["4 columns", "columns", "four columns", "layout"],
          group: "Advanced blocks",
          onItemClick: () => insertColumnsScaffold(4),
        },
        {
          title: "5 columns",
          aliases: ["5 columns", "columns", "five columns", "layout"],
          group: "Advanced blocks",
          onItemClick: () => insertColumnsScaffold(5),
        },
        {
          title: "Code - Mermaid",
          aliases: ["mermaid", "diagram", "flowchart", "sequence"],
          group: "Advanced blocks",
          onItemClick: () =>
            insertCodeBlock("mermaid", "flowchart LR\n  A[Idea] --> B[Draft] --> C[Ship]"),
        },
        {
          title: "Code - HTML",
          aliases: ["html", "embed", "markup"],
          group: "Advanced blocks",
          onItemClick: () => insertCodeBlock("html", "<div>\n  \n</div>"),
        },
      ];

      const inlineItems: DefaultReactSuggestionItem[] = [
        {
          title: "Mention a page",
          aliases: ["mention", "page", "link", "@", "[["],
          group: "Inline",
          onItemClick: () => {
            editor.getExtension(SuggestionMenu)?.openSuggestionMenu("[", {
              deleteTriggerCharacter: false,
              ignoreQueryLength: true,
            });
          },
        },
        {
          title: "Date or reminder",
          aliases: ["date", "today", "reminder", "time"],
          group: "Inline",
          onItemClick: () => {
            const iso = new Date().toISOString().slice(0, 10);
            editor.insertInlineContent([{ type: "text", text: `${iso} `, styles: {} }]);
          },
        },
        {
          title: "Inline equation",
          aliases: ["inline equation", "math", "formula", "latex", "$"],
          group: "Inline",
          onItemClick: () => {
            editor.insertInlineContent([{ type: "text", text: "$x + y$ ", styles: {} }]);
          },
        },
      ];

      const embedServices: Array<{ title: string; placeholder: string; aliases: string[] }> = [
        { title: "Embed", placeholder: "https://", aliases: ["embed", "iframe", "url"] },
        { title: "PDF", placeholder: "https://example.com/document.pdf", aliases: ["pdf", "doc"] },
        { title: "GitHub Gist", placeholder: "https://gist.github.com/", aliases: ["github", "gist"] },
        { title: "Tweet", placeholder: "https://x.com/", aliases: ["tweet", "twitter", "x"] },
        { title: "Google Maps", placeholder: "https://maps.google.com/", aliases: ["maps", "location"] },
        { title: "Figma", placeholder: "https://www.figma.com/file/", aliases: ["figma", "design"] },
        { title: "CodePen", placeholder: "https://codepen.io/", aliases: ["codepen", "pen"] },
        { title: "Loom", placeholder: "https://www.loom.com/share/", aliases: ["loom", "video"] },
        { title: "YouTube", placeholder: "https://www.youtube.com/watch?v=", aliases: ["youtube", "video"] },
        { title: "Replit", placeholder: "https://replit.com/", aliases: ["replit", "code"] },
        { title: "Miro", placeholder: "https://miro.com/app/board/", aliases: ["miro", "whiteboard"] },
        { title: "Linear", placeholder: "https://linear.app/", aliases: ["linear", "issue"] },
      ];

      const embedItems: DefaultReactSuggestionItem[] = [
        ...(onOpenOrCreateCanvas
          ? [
              {
                title: "Excalidraw",
                aliases: ["excalidraw", "canvas", "draw", "sketch", "whiteboard"],
                group: "Embeds",
                onItemClick: () => onOpenOrCreateCanvas(),
              } satisfies DefaultReactSuggestionItem,
            ]
          : []),
        ...embedServices.map((svc) => ({
          title: svc.title,
          aliases: svc.aliases,
          group: "Embeds",
          onItemClick: () => insertLinkCardBlock(svc.title, svc.placeholder),
        })),
      ];

      const importItems: DefaultReactSuggestionItem[] = [
        ...(onImportMarkdown
          ? [
              {
                title: "Text and Markdown",
                aliases: ["import", "markdown", "md", "text"],
                group: "Import",
                onItemClick: () => onImportMarkdown(),
              } satisfies DefaultReactSuggestionItem,
            ]
          : []),
        {
          title: "CSV",
          aliases: ["csv", "spreadsheet", "table", "import"],
          group: "Import",
          onItemClick: () => insertInlineDatabaseBlock("table", true),
        },
      ];

      const colorNames = [
        { key: "default", label: "Default" },
        { key: "gray", label: "Gray" },
        { key: "brown", label: "Brown" },
        { key: "orange", label: "Orange" },
        { key: "yellow", label: "Yellow" },
        { key: "green", label: "Green" },
        { key: "blue", label: "Blue" },
        { key: "purple", label: "Purple" },
        { key: "pink", label: "Pink" },
        { key: "red", label: "Red" },
      ] as const;

      const textColorItems: DefaultReactSuggestionItem[] = colorNames.map((c) => ({
        title: `${c.label} text`,
        aliases: [c.label.toLowerCase(), `${c.label.toLowerCase()} text`, "color", "text color"],
        group: "Text color",
        onItemClick: () => {
          editor.focus();
          editor.toggleStyles({ textColor: c.key });
        },
      }));

      const bgColorItems: DefaultReactSuggestionItem[] = colorNames.map((c) => ({
        title: `${c.label} background`,
        aliases: [c.label.toLowerCase(), `${c.label.toLowerCase()} background`, "bg", "highlight"],
        group: "Background color",
        onItemClick: () => {
          editor.focus();
          editor.toggleStyles({ backgroundColor: c.key });
        },
      }));

      const ordered = [
        ...normalizedDefaults.filter((i) => i.group === "Basic blocks"),
        ...extraBasicItems,
        ...normalizedDefaults.filter((i) => i.group === "Media"),
        ...extraMediaItems,
        ...databaseItems,
        ...normalizedDefaults.filter((i) => i.group === "Advanced blocks"),
        ...advancedItems,
        ...inlineItems,
        ...normalizedDefaults.filter((i) => i.group === "Inline"),
        ...embedItems,
        ...importItems,
        ...textColorItems,
        ...bgColorItems,
      ];

      return filterSuggestionItems(ordered, query);
    },
    [
      currentFilePath,
      editor,
      insertCodeBlock,
      insertColumnsScaffold,
      insertInlineDatabaseBlock,
      insertLinkCardBlock,
      insertMarkdownSnippet,
      insertTableOfContents,
      onCreateStandaloneNote,
      onImportMarkdown,
      onOpenOrCreateCanvas,
    ],
  );

  // Reactive autocomplete for `[` or `[[` powered automatically by `vaultFiles`
  const getWikiLinkItems = React.useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const clean = query.replace(/^\[+/, "").trim().toLowerCase();
      return vaultFiles
        .filter((file) => file.path !== currentFilePath)
        .filter((file) => {
          if (!clean) return true;
          return (
            file.title.toLowerCase().includes(clean) ||
            file.path.toLowerCase().includes(clean) ||
            file.folder.toLowerCase().includes(clean)
          );
        })
        .slice(0, 24)
        .map((file) => {
          const isCanvas = isCanvasFilePath(file.path);
          return {
            title: file.title,
            subtext: `${isCanvas ? "Canvas" : "Page"} · ${file.folder || "Vault root"}`,
            badge: isCanvas ? "CANVAS" : "PAGE",
            group: isCanvas ? "Canvases" : "Pages",
            onItemClick: () => {
              editor.insertInlineContent([
                { type: "text", text: `[[${file.title}]] `, styles: {} },
              ]);
            },
          };
        });
    },
    [editor, vaultFiles, currentFilePath],
  );

  const fontClass =
    fontStyle === "mono" ? "font-mono" : fontStyle === "serif" ? "font-serif" : "font-sans";
  const sizeClass =
    fontSize === "sm" ? "modus-bn-sm" : fontSize === "lg" ? "modus-bn-lg" : "modus-bn-md";

  return (
    <InlineDbHostContext.Provider value={hostCtxValue}>
      <div
        ref={containerRef}
        className={`modus-blocknote ${fontClass} ${sizeClass} min-h-[26rem] w-full`}
      >
        <BlockNoteView
          editor={editor}
          editable={editable}
          slashMenu={false}
          theme={resolvedTheme === "dark" ? "dark" : "light"}
          onChange={(bnEditor) => {
            if (suppressNextChangeRef.current) return;
            const nextMarkdown = bnEditor.blocksToMarkdownLossy(bnEditor.document);
            if (nextMarkdown === lastBodyRef.current) return;
            lastBodyRef.current = nextMarkdown;
            onChangeBody(nextMarkdown);
          }}
        >
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={getAllSlashItems}
            suggestionMenuComponent={ModusSlashMenu}
          />
          <SuggestionMenuController
            triggerCharacter="["
            getItems={getWikiLinkItems}
            suggestionMenuComponent={ModusSlashMenu}
          />
        </BlockNoteView>
      </div>
    </InlineDbHostContext.Provider>
  );
});
