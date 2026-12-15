"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { filterSuggestionItems } from "@blocknote/core";
import { SuggestionMenu } from "@blocknote/core/extensions";
import {
  type DefaultReactSuggestionItem,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  type SuggestionMenuProps,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";

import "@blocknote/shadcn/style.css";

import { isCanvasFilePath } from "@/lib/modus-canvas";
import {
  resolveVaultAssetUrl,
  saveVaultAsset,
  type VaultFileRecord,
  type VaultFontSize,
  type VaultFontStyle,
} from "@/lib/modus-vault";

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
  /** Triggered on user edits inside BlockNote, returning serialized Markdown */
  onChangeBody: (nextMarkdownBody: string) => void;
  /** Callback ref allowing the parent Document Outline sidebar to jump to a heading */
  scrollHandlerRef?: React.MutableRefObject<((headingIndex: number, text: string) => void) | null>;
  /** Callback ref allowing toolbar Insert button to open the `/` command palette */
  openSlashMenuRef?: React.MutableRefObject<(() => void) | null>;
  /** Callback ref allowing parent toolbar to insert linked `[[File]]` lines into BlockNote */
  insertLinksTextRef?: React.MutableRefObject<((targets: VaultFileRecord[]) => void) | null>;
}

const SLASH_SHORT_TAGS: Record<string, string> = {
  "Heading 1": "H1",
  "Heading 2": "H2",
  "Heading 3": "H3",
  "Heading 4": "H4",
  "Heading 5": "H5",
  "Heading 6": "H6",
  Paragraph: "¶",
  "Bullet List": "•",
  "Numbered List": "1.",
  "Check List": "☑",
  "Toggle List": "▸",
  "Toggle Heading 1": "T1",
  "Toggle Heading 2": "T2",
  "Toggle Heading 3": "T3",
  Quote: "”",
  "Code Block": "</>",
  Table: "⊞",
  Divider: "―",
  Image: "IMG",
  Video: "VID",
  Audio: "AUD",
  File: "FILE",
  Emoji: ":)",
  "Link Vault Note": "[[ ]]",
};

function formatShortcutBadge(raw?: string): string | null {
  if (!raw) return null;
  return raw.replace("Mod-", "Ctrl+").replace("Alt-", "Alt+").replace("Shift-", "Shift+");
}

/**
 * Custom Modus `/` Command Palette replacing BlockNote's unstyled default SuggestionMenu:
 * matches Modus monochrome surfaces, `--brand-purple` keyboard selection state,
 * `type-eyebrow` group headers, crisp monospace tags, and keyboard `<kbd>` caps.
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

  // Group items while preserving overall index order for keyboard selection alignment
  const groupedSections = React.useMemo(() => {
    const groups: Array<{
      label: string;
      entries: Array<{ item: DefaultReactSuggestionItem; index: number }>;
    }> = [];
    const groupMap = new Map<string, number>();

    items.forEach((item, index) => {
      const groupName = item.group || "Blocks";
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

  return (
    <nav
      aria-label="Insert block"
      className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-foreground/12 bg-popover/72 p-1.5 text-popover-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,white_55%,transparent),0_20px_48px_-14px_color-mix(in_oklab,var(--foreground)_18%,transparent)] backdrop-blur-2xl backdrop-saturate-180 dark:border-white/15 dark:bg-popover/65 dark:shadow-[inset_0_1px_0_color-mix(in_oklab,white_16%,transparent),0_22px_52px_-14px_oklch(0_0_0_/_0.65)]"
    >
      <div className="mb-1 flex items-center justify-between border-b border-foreground/10 px-2 pb-1.5 text-[11px] text-muted-foreground dark:border-white/10">
        <span className="font-medium text-foreground">Insert block</span>
        <span className="flex items-center gap-1 font-mono text-[10px]">
          <kbd className="rounded border border-foreground/12 bg-surface/65 px-1 py-0.5 backdrop-blur-xs dark:border-white/12">
            ↑↓
          </kbd>
          <kbd className="rounded border border-foreground/12 bg-surface/65 px-1 py-0.5 backdrop-blur-xs dark:border-white/12">
            ↵
          </kbd>
          <kbd className="rounded border border-foreground/12 bg-surface/65 px-1 py-0.5 backdrop-blur-xs dark:border-white/12">
            Esc
          </kbd>
        </span>
      </div>

      <div ref={listRef} className="modus-bn-slash-list max-h-72 overflow-y-auto pr-0.5">
        {items.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            No matching blocks
          </div>
        ) : (
          groupedSections.map((section, sectionIdx) => (
            <div
              key={section.label}
              className={
                sectionIdx > 0
                  ? "mt-1.5 border-t border-foreground/8 pt-1 dark:border-white/10"
                  : ""
              }
            >
              <div className="px-2 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {section.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {section.entries.map(({ item, index }) => {
                  const isSelected = selectedIndex === index;
                  const shortTag =
                    SLASH_SHORT_TAGS[item.title] ?? item.title.slice(0, 2).toUpperCase();
                  const shortcut = formatShortcutBadge(item.badge);

                  return (
                    <button
                      key={`${section.label}:${item.title}`}
                      type="button"
                      aria-current={isSelected ? "true" : undefined}
                      data-slash-index={index}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onItemClick?.(item)}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        isSelected
                          ? "bg-brand-purple-soft text-foreground ring-1 ring-brand-purple/35 backdrop-blur-xs"
                          : "hover:bg-foreground/[0.05] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] font-semibold backdrop-blur-xs transition-colors ${
                          isSelected
                            ? "border-brand-purple/40 bg-card/85 text-brand-purple"
                            : "border-foreground/10 bg-surface/65 text-muted-foreground dark:border-white/12"
                        }`}
                      >
                        {shortTag}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-foreground">
                          {item.title}
                        </span>
                        {item.subtext && (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {item.subtext}
                          </span>
                        )}
                      </span>

                      {shortcut && (
                        <kbd
                          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-xs ${
                            isSelected
                              ? "border-brand-purple/35 bg-card/85 text-brand-purple"
                              : "border-foreground/10 bg-surface/60 text-muted-foreground dark:border-white/12"
                          }`}
                        >
                          {shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </nav>
  );
}

/**
 * Client-only BlockNote editor surface styled with Modus monochrome & brand-purple tokens.
 * Loaded dynamically via `next/dynamic(..., { ssr: false })` inside `BlockEditor`.
 */
export const BlockNoteSurface = React.memo(function BlockNoteSurface({
  markdownBody,
  externalRevision,
  fontStyle,
  fontSize,
  vaultFiles,
  currentFilePath,
  onChangeBody,
  scrollHandlerRef,
  openSlashMenuRef,
  insertLinksTextRef,
}: BlockNoteSurfaceProps) {
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({
    uploadFile: async (file) => saveVaultAsset(file),
    resolveFileUrl: async (url) => resolveVaultAssetUrl(url),
  });
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const suppressNextChangeRef = React.useRef(false);
  const lastLoadedRevisionRef = React.useRef<number>(-1);
  const lastBodyRef = React.useRef<string>(markdownBody);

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

    const parsed = editor.tryParseMarkdownToBlocks(markdownBody);
    const targetBlocks = parsed.length > 0 ? parsed : [{ type: "paragraph" as const, content: "" }];

    suppressNextChangeRef.current = true;
    editor.replaceBlocks(editor.document, targetBlocks);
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

  const getAllSlashItems = React.useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const defaults = getDefaultReactSlashMenuItems(editor);

      const wikiLinkItem: DefaultReactSuggestionItem = {
        title: "Link Vault Note",
        subtext: "Suggest existing notes & canvases via [[WikiLinks]]",
        aliases: ["link", "wikilink", "note", "canvas", "backlink", "[["],
        group: "Vault",
        onItemClick: () => {
          editor.getExtension(SuggestionMenu)?.openSuggestionMenu("[", {
            deleteTriggerCharacter: false,
            ignoreQueryLength: true,
          });
        },
      };

      return filterSuggestionItems([...defaults, wikiLinkItem], query);
    },
    [editor],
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
    <div
      ref={containerRef}
      className={`modus-blocknote ${fontClass} ${sizeClass} min-h-[26rem] w-full`}
    >
      <BlockNoteView
        editor={editor}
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
  );
});
