"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  filterSuggestionItems,
} from "@blocknote/core";
import { SuggestionMenu } from "@blocknote/core/extensions";
import {
  createReactBlockSpec,
  createReactInlineContentSpec,
  type DefaultReactSuggestionItem,
  FormattingToolbar,
  FormattingToolbarController,
  getDefaultReactSlashMenuItems,
  getFormattingToolbarItems,
  SuggestionMenuController,
  type SuggestionMenuProps,
  useBlockNoteEditor,
  useComponentsContext,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";

import "@blocknote/shadcn/style.css";

import { ModusInlineCitationView } from "@/components/vault/modus-inline-citation";
import {
  createDefaultBookmarkDoc,
  parseBookmarkJson,
  sanitizeHttpUrl,
  serializeBookmarkJson,
} from "@/lib/modus-bookmark";
import { buildCitationHref, parseCitationHref } from "@/lib/modus-citation";
import { buildCommentHref, createCommentThreadId, parseCommentHref } from "@/lib/modus-comments";

const DatabaseWorkspace = dynamic(
  () => import("@/components/vault/database-workspace").then((mod) => mod.DatabaseWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="h-32 w-full animate-pulse border-y border-border/60 bg-transparent" />
    ),
  },
);

const ModusChartBlockView = dynamic(
  () => import("@/components/vault/modus-chart-block").then((mod) => mod.ModusChartBlockView),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-xl border border-border bg-surface" />
    ),
  },
);

const ModusCodeBlockView = dynamic(
  () => import("@/components/vault/modus-code-block").then((mod) => mod.ModusCodeBlockView),
  {
    ssr: false,
    loading: () => (
      <div className="h-24 w-full animate-pulse rounded-xl border border-border bg-surface" />
    ),
  },
);

const ModusBookmarkBlockView = dynamic(
  () => import("@/components/vault/modus-bookmark-block").then((mod) => mod.ModusBookmarkBlockView),
  {
    ssr: false,
    loading: () => (
      <div className="h-24 w-full animate-pulse rounded-xl border border-border bg-surface" />
    ),
  },
);

const ModusExcalidrawBlockView = dynamic(
  () =>
    import("@/components/vault/modus-excalidraw-block").then((mod) => mod.ModusExcalidrawBlockView),
  {
    ssr: false,
    loading: () => (
      <div className="h-44 w-full animate-pulse rounded-xl border border-border bg-surface" />
    ),
  },
);

import {
  isCanvasFilePath,
  parseInlineExcalidrawJson,
  serializeInlineExcalidrawJson,
} from "@/lib/modus-canvas";
import {
  createDefaultChartDoc,
  type ModusChartType,
  parseChartJson,
  serializeChartJson,
} from "@/lib/modus-chart";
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
  /** Currently highlighted comment thread ID in the side panel */
  activeCommentId?: string | null;
  /** Set of resolved comment thread IDs (softens their inline highlight) */
  resolvedCommentIds?: Set<string>;
  /** Called when the user selects text and clicks Comment in the formatting toolbar */
  onRequestAddComment?: (input: { threadId: string; quote: string }) => void;
  /** Called when the user clicks an inline comment highlight inside the note */
  onSelectCommentThread?: (threadId: string) => void;
  /** Callback ref allowing parent to unwrap an inline comment highlight back to plain text */
  unwrapCommentAnchorRef?: React.MutableRefObject<((threadId: string) => void) | null>;
}

interface InlineDbHostContextValue {
  vaultFiles: VaultFileRecord[];
  currentFilePath: string;
  settings: VaultEditorSettings;
  editable: boolean;
  activeCommentId?: string | null;
  resolvedCommentIds?: Set<string>;
  onOpenWikiLink?: (target: string) => void;
  onCreateStandaloneNote?: (title: string, body: string, folder: string) => Promise<string | null>;
  onUpdateExternalFile?: (relPath: string, nextMarkdown: string) => Promise<void> | void;
  onOpenOrCreateCanvas?: () => void;
  onRequestAddComment?: (input: { threadId: string; quote: string }) => void;
  onSelectCommentThread?: (threadId: string) => void;
}

const DEFAULT_INLINE_SETTINGS: VaultEditorSettings = {
  theme: "system",
  fontStyle: "sans",
  fontSize: "md",
  editorWidth: "wide",
  showWordCount: true,
  showOutline: true,
  autoSaveMs: 1200,
};

const InlineDbHostContext = React.createContext<InlineDbHostContextValue>({
  vaultFiles: [],
  currentFilePath: "",
  settings: DEFAULT_INLINE_SETTINGS,
  editable: true,
});

const InlineModusDatabaseRenderer = React.memo(function InlineModusDatabaseRenderer({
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
  const blockId = block.id;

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
      editor.updateBlock(
        { id: blockId },
        {
          type: "modusDatabase",
          props: { dbJson: nextJson },
        },
      );
    },
    [blockId, editor],
  );

  const handleOpenWikiLink = React.useCallback(
    (target: string) => {
      hostCtx.onOpenWikiLink?.(target);
    },
    [hostCtx],
  );

  const handleRemoveBlock = React.useCallback(() => {
    editor.removeBlocks([{ id: blockId }]);
  }, [blockId, editor]);

  return (
    <div
      ref={hostRef}
      data-slot="database-card"
      contentEditable={false}
      className="my-4 w-full bg-transparent p-0 text-foreground"
    >
      <DatabaseWorkspace
        doc={doc}
        onChangeDoc={handleChangeDoc}
        allFiles={hostCtx.vaultFiles}
        settings={hostCtx.settings}
        currentFilePath={hostCtx.currentFilePath}
        variant="inline"
        onOpenWikiLink={handleOpenWikiLink}
        onCreateStandaloneNote={hostCtx.onCreateStandaloneNote}
        onUpdateExternalFile={hostCtx.onUpdateExternalFile}
        onRemoveInlineBlock={handleRemoveBlock}
      />
    </div>
  );
});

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

const ShadcnCodeBlockRenderer = React.memo(function ShadcnCodeBlockRenderer({
  block,
  editor,
}: {
  block: { id: string; props: { language: string; code: string } };
  editor: {
    updateBlock: (
      target: { id: string },
      update: { type: "modusCodeBlock"; props: { language: string; code: string } },
    ) => void;
  };
}) {
  const hostCtx = React.useContext(InlineDbHostContext);
  const blockId = block.id;
  const handleChange = React.useCallback(
    (next: { language: string; code: string }) => {
      editor.updateBlock(
        { id: blockId },
        {
          type: "modusCodeBlock",
          props: next,
        },
      );
    },
    [blockId, editor],
  );
  return (
    <ModusCodeBlockView
      code={block.props.code}
      language={block.props.language}
      editable={hostCtx.editable}
      onChange={handleChange}
    />
  );
});

const ShadcnChartBlockRenderer = React.memo(function ShadcnChartBlockRenderer({
  block,
  editor,
}: {
  block: { id: string; props: { chartJson: string } };
  editor: {
    updateBlock: (
      target: { id: string },
      update: { type: "modusChart"; props: { chartJson: string } },
    ) => void;
    removeBlocks: (targets: Array<{ id: string }>) => void;
  };
}) {
  const hostCtx = React.useContext(InlineDbHostContext);
  const blockId = block.id;
  const handleChange = React.useCallback(
    (nextChartJson: string) => {
      editor.updateBlock(
        { id: blockId },
        {
          type: "modusChart",
          props: { chartJson: nextChartJson },
        },
      );
    },
    [blockId, editor],
  );
  const handleRemove = React.useCallback(() => {
    editor.removeBlocks([{ id: blockId }]);
  }, [blockId, editor]);
  return (
    <ModusChartBlockView
      chartJson={block.props.chartJson}
      editable={hostCtx.editable}
      onChange={handleChange}
      onRemove={handleRemove}
    />
  );
});

const createModusChartBlock = createReactBlockSpec(
  {
    type: "modusChart" as const,
    propSchema: {
      chartJson: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <ShadcnChartBlockRenderer
        block={props.block}
        editor={
          props.editor as unknown as {
            updateBlock: (
              target: { id: string },
              update: { type: "modusChart"; props: { chartJson: string } },
            ) => void;
            removeBlocks: (targets: Array<{ id: string }>) => void;
          }
        }
      />
    ),
    parse: (element) => {
      if (element.tagName === "PRE") {
        const code = element.querySelector("code.language-modus-chart");
        if (code?.textContent) {
          return { chartJson: code.textContent.trim() };
        }
      }
      if (element.hasAttribute("data-modus-chart")) {
        return { chartJson: element.getAttribute("data-modus-chart") ?? "" };
      }
      return undefined;
    },
    toExternalHTML: (props) => {
      const json = props.block.props.chartJson || serializeChartJson(createDefaultChartDoc("bar"));
      return (
        <pre>
          <code className="language-modus-chart">{json}</code>
        </pre>
      );
    },
  },
);

const createModusCodeBlock = createReactBlockSpec(
  {
    type: "modusCodeBlock" as const,
    propSchema: {
      language: { default: "text" },
      code: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <ShadcnCodeBlockRenderer
        block={props.block}
        editor={
          props.editor as unknown as {
            updateBlock: (
              target: { id: string },
              update: { type: "modusCodeBlock"; props: { language: string; code: string } },
            ) => void;
          }
        }
      />
    ),
    parse: (element) => {
      if (element.tagName !== "PRE") return undefined;
      const codeEl = element.querySelector("code");
      if (!codeEl) return undefined;
      if (
        codeEl.classList.contains("language-modus-db") ||
        codeEl.classList.contains("language-modus-chart") ||
        codeEl.classList.contains("language-modus-bookmark")
      ) {
        return undefined;
      }
      const langClass = Array.from(codeEl.classList).find((cls) => cls.startsWith("language-"));
      return {
        language: langClass ? langClass.slice("language-".length) : "text",
        code: codeEl.textContent ?? "",
      };
    },
    toExternalHTML: (props) => {
      const lang = (props.block.props.language || "text").trim().toLowerCase();
      const className =
        lang && lang !== "text" && lang !== "plaintext" ? `language-${lang}` : undefined;
      return (
        <pre>
          <code className={className}>{props.block.props.code}</code>
        </pre>
      );
    },
  },
);

function ModusCitationRenderer(props: {
  inlineContent: {
    props: {
      text: string;
      label: string;
      title: string;
      note: string;
      url: string;
    };
  };
  updateInlineContent: (update: {
    type: "modusCitation";
    props: {
      text: string;
      label: string;
      title: string;
      note: string;
      url: string;
    };
  }) => void;
  editor: {
    prosemirrorView?: {
      state: {
        tr: {
          replaceWith: (from: number, to: number, content: unknown) => unknown;
          delete: (from: number, to: number) => unknown;
        };
        schema: {
          text: (value: string) => unknown;
        };
      };
      dispatch: (tr: unknown) => void;
    };
  };
  node: { nodeSize: number };
  getPos: () => number | undefined;
}) {
  const hostCtx = React.useContext(InlineDbHostContext);

  const handleUpdate = React.useCallback(
    (next: { text: string; label: string; title: string; note: string; url: string }) => {
      props.updateInlineContent({
        type: "modusCitation",
        props: next,
      });
    },
    [props],
  );

  const handleUnwrap = React.useCallback(() => {
    const view = props.editor.prosemirrorView;
    const pos = typeof props.getPos === "function" ? props.getPos() : undefined;
    if (!view || typeof pos !== "number") return;
    const plain = props.inlineContent.props.text;
    const tr = plain
      ? view.state.tr.replaceWith(pos, pos + props.node.nodeSize, view.state.schema.text(plain))
      : view.state.tr.delete(pos, pos + props.node.nodeSize);
    view.dispatch(tr);
  }, [props]);

  return (
    <ModusInlineCitationView
      value={props.inlineContent.props}
      editable={hostCtx.editable}
      onUpdate={handleUpdate}
      onUnwrap={handleUnwrap}
    />
  );
}

const createModusCitationInlineContent = createReactInlineContentSpec(
  {
    type: "modusCitation" as const,
    propSchema: {
      text: { default: "" },
      label: { default: "" },
      title: { default: "" },
      note: { default: "" },
      url: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <ModusCitationRenderer
        inlineContent={props.inlineContent}
        updateInlineContent={props.updateInlineContent}
        editor={props.editor as unknown as Parameters<typeof ModusCitationRenderer>[0]["editor"]}
        node={props.node}
        getPos={props.getPos}
      />
    ),
    parse: (element) => {
      if (element.tagName !== "A") return undefined;
      const data = parseCitationHref(element.getAttribute("href"));
      if (!data) return undefined;
      return {
        text: element.textContent ?? "",
        label: data.label,
        title: data.title,
        note: data.note,
        url: data.url,
      };
    },
    toExternalHTML: (props) => {
      const p = props.inlineContent.props;
      const href = buildCitationHref({
        label: p.label,
        title: p.title,
        note: p.note,
        url: p.url,
      });
      return <a href={href}>{p.text || p.title || "citation"}</a>;
    },
  },
);

function CiteToolbarButton() {
  const editor = useBlockNoteEditor<
    typeof modusBlockNoteSchema.blockSchema,
    typeof modusBlockNoteSchema.inlineContentSchema,
    typeof modusBlockNoteSchema.styleSchema
  >();
  const Components = useComponentsContext();
  if (!Components) return null;

  return (
    <Components.FormattingToolbar.Button
      mainTooltip="Add inline citation (extra info on hover)"
      onClick={() => {
        const selected = editor.getSelectedText().trim();
        if (!selected) return;
        editor.insertInlineContent([
          {
            type: "modusCitation",
            props: {
              text: selected,
              label: "",
              title: "",
              note: "",
              url: "",
            },
          },
        ]);
      }}
    >
      Cite
    </Components.FormattingToolbar.Button>
  );
}

function ModusCommentRenderer({
  inlineContent,
}: {
  inlineContent: {
    type: "modusComment";
    props: { text: string; threadId: string };
  };
}) {
  const hostCtx = React.useContext(InlineDbHostContext);
  const threadId = inlineContent.props.threadId;
  const isActive = Boolean(threadId && hostCtx.activeCommentId === threadId);
  const isResolved = Boolean(threadId && hostCtx.resolvedCommentIds?.has(threadId));

  return (
    <button
      type="button"
      data-modus-comment-id={threadId}
      data-active={isActive ? "true" : undefined}
      data-resolved={isResolved ? "true" : undefined}
      title={isResolved ? "Resolved comment" : "View comment"}
      onClick={(e) => {
        e.stopPropagation();
        if (threadId) hostCtx.onSelectCommentThread?.(threadId);
      }}
      className="modus-comment-highlight"
    >
      {inlineContent.props.text || "comment"}
    </button>
  );
}

const createModusCommentInlineContent = createReactInlineContentSpec(
  {
    type: "modusComment" as const,
    propSchema: {
      text: { default: "" },
      threadId: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => <ModusCommentRenderer inlineContent={props.inlineContent} />,
    parse: (element) => {
      if (element.tagName !== "A") return undefined;
      const threadId = parseCommentHref(element.getAttribute("href"));
      if (!threadId) return undefined;
      return {
        text: element.textContent ?? "",
        threadId,
      };
    },
    toExternalHTML: (props) => {
      const p = props.inlineContent.props;
      return <a href={buildCommentHref(p.threadId)}>{p.text || "comment"}</a>;
    },
  },
);

function CommentToolbarButton() {
  const editor = useBlockNoteEditor<
    typeof modusBlockNoteSchema.blockSchema,
    typeof modusBlockNoteSchema.inlineContentSchema,
    typeof modusBlockNoteSchema.styleSchema
  >();
  const hostCtx = React.useContext(InlineDbHostContext);
  const Components = useComponentsContext();
  if (!Components || !hostCtx.onRequestAddComment || !hostCtx.editable) return null;

  return (
    <Components.FormattingToolbar.Button
      mainTooltip="Add comment on selection"
      onClick={() => {
        const selected = editor.getSelectedText().trim();
        if (!selected) return;
        const threadId = createCommentThreadId();
        editor.insertInlineContent([
          {
            type: "modusComment",
            props: {
              text: selected,
              threadId,
            },
          },
        ]);
        hostCtx.onRequestAddComment?.({ threadId, quote: selected });
      }}
    >
      Comment
    </Components.FormattingToolbar.Button>
  );
}

function ModusFormattingToolbar() {
  return (
    <FormattingToolbar>
      {getFormattingToolbarItems()}
      <CiteToolbarButton key="citeButton" />
      <CommentToolbarButton key="commentButton" />
    </FormattingToolbar>
  );
}

const ShadcnBookmarkBlockRenderer = React.memo(function ShadcnBookmarkBlockRenderer({
  block,
  editor,
}: {
  block: { id: string; props: { bookmarkJson: string } };
  editor: {
    updateBlock: (
      target: { id: string },
      update: { type: "modusBookmark"; props: { bookmarkJson: string } },
    ) => void;
    removeBlocks: (targets: Array<{ id: string }>) => void;
  };
}) {
  const hostCtx = React.useContext(InlineDbHostContext);
  const blockId = block.id;
  const handleChange = React.useCallback(
    (nextBookmarkJson: string) => {
      editor.updateBlock(
        { id: blockId },
        {
          type: "modusBookmark",
          props: { bookmarkJson: nextBookmarkJson },
        },
      );
    },
    [blockId, editor],
  );
  const handleRemove = React.useCallback(() => {
    editor.removeBlocks([{ id: blockId }]);
  }, [blockId, editor]);
  return (
    <ModusBookmarkBlockView
      bookmarkJson={block.props.bookmarkJson}
      editable={hostCtx.editable}
      onChange={handleChange}
      onRemove={handleRemove}
    />
  );
});

const ShadcnExcalidrawBlockRenderer = React.memo(function ShadcnExcalidrawBlockRenderer({
  block,
  editor,
}: {
  block: { id: string; props: { sceneJson: string } };
  editor: {
    updateBlock: (
      target: { id: string },
      update: { type: "modusExcalidraw"; props: { sceneJson: string } },
    ) => void;
    removeBlocks: (targets: Array<{ id: string }>) => void;
  };
}) {
  const hostCtx = React.useContext(InlineDbHostContext);
  const blockId = block.id;
  const handleChange = React.useCallback(
    (nextSceneJson: string) => {
      editor.updateBlock(
        { id: blockId },
        {
          type: "modusExcalidraw",
          props: { sceneJson: nextSceneJson },
        },
      );
    },
    [blockId, editor],
  );
  const handleRemove = React.useCallback(() => {
    editor.removeBlocks([{ id: blockId }]);
  }, [blockId, editor]);
  return (
    <ModusExcalidrawBlockView
      sceneJson={block.props.sceneJson}
      editable={hostCtx.editable}
      onChange={handleChange}
      onOpenLinkedTarget={hostCtx.onOpenWikiLink}
      onOpenFullCanvas={hostCtx.onOpenOrCreateCanvas}
      onRemove={handleRemove}
    />
  );
});

const createModusBookmarkBlock = createReactBlockSpec(
  {
    type: "modusBookmark" as const,
    propSchema: {
      bookmarkJson: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <ShadcnBookmarkBlockRenderer
        block={props.block}
        editor={
          props.editor as unknown as {
            updateBlock: (
              target: { id: string },
              update: { type: "modusBookmark"; props: { bookmarkJson: string } },
            ) => void;
            removeBlocks: (targets: Array<{ id: string }>) => void;
          }
        }
      />
    ),
    parse: (element) => {
      if (element.tagName === "PRE") {
        const code = element.querySelector("code.language-modus-bookmark");
        if (code?.textContent) {
          return { bookmarkJson: code.textContent.trim() };
        }
      }
      if (element.hasAttribute("data-modus-bookmark")) {
        return { bookmarkJson: element.getAttribute("data-modus-bookmark") ?? "" };
      }
      return undefined;
    },
    toExternalHTML: (props) => {
      const json =
        props.block.props.bookmarkJson || serializeBookmarkJson(createDefaultBookmarkDoc(""));
      return (
        <pre>
          <code className="language-modus-bookmark">{json}</code>
        </pre>
      );
    },
  },
);

const createModusExcalidrawBlock = createReactBlockSpec(
  {
    type: "modusExcalidraw" as const,
    propSchema: {
      sceneJson: { default: "" },
    },
    content: "none" as const,
  },
  {
    render: (props) => (
      <ShadcnExcalidrawBlockRenderer
        block={props.block}
        editor={
          props.editor as unknown as {
            updateBlock: (
              target: { id: string },
              update: { type: "modusExcalidraw"; props: { sceneJson: string } },
            ) => void;
            removeBlocks: (targets: Array<{ id: string }>) => void;
          }
        }
      />
    ),
    parse: (element) => {
      if (element.tagName === "PRE") {
        const code = element.querySelector("code.language-modus-excalidraw");
        if (code?.textContent) {
          return { sceneJson: code.textContent.trim() };
        }
      }
      return undefined;
    },
    toExternalHTML: (props) => {
      const json = props.block.props.sceneJson.trim();
      return (
        <pre>
          <code className="language-modus-excalidraw">{json}</code>
        </pre>
      );
    },
  },
);

const modusBlockNoteSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    modusDatabase: createModusDatabaseBlock(),
    modusChart: createModusChartBlock(),
    modusCodeBlock: createModusCodeBlock(),
    modusBookmark: createModusBookmarkBlock(),
    modusExcalidraw: createModusExcalidrawBlock(),
  },
  inlineContentSpecs: {
    ...defaultInlineContentSpecs,
    modusCitation: createModusCitationInlineContent,
    modusComment: createModusCommentInlineContent,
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
 * Builds the rich Modus replacement block for a parsed native `codeBlock`.
 * Shared between initial Markdown parsing and deferred live upgrade of pasted/typed code blocks.
 */
function buildUpgradedCodeBlock(language: string, raw: string) {
  if (language === "modus-db") {
    const dbJson = serializeDatabaseJson(parseDatabaseJson(raw, "Inline Database"));
    return { type: "modusDatabase" as const, props: { dbJson } };
  }
  if (language === "modus-chart") {
    const chartJson = serializeChartJson(parseChartJson(raw));
    return { type: "modusChart" as const, props: { chartJson } };
  }
  if (language === "modus-bookmark") {
    const bookmarkJson = serializeBookmarkJson(parseBookmarkJson(raw));
    return { type: "modusBookmark" as const, props: { bookmarkJson } };
  }
  if (language === "modus-excalidraw") {
    const sceneJson = serializeInlineExcalidrawJson(parseInlineExcalidrawJson(raw));
    return { type: "modusExcalidraw" as const, props: { sceneJson } };
  }
  return {
    type: "modusCodeBlock" as const,
    props: { language: language || "text", code: raw },
  };
}

/**
 * Zero-allocation check for any native `codeBlock` anywhere in the BlockNote document tree.
 */
function collectRawCodeBlockIds(nodes: unknown[], out?: string[] | null): string[] | null {
  let result = out ?? null;
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const block = node as { id?: string; type?: string; children?: unknown[] };
    if (block.type === "codeBlock" && block.id) {
      if (!result) result = [];
      result.push(block.id);
    }
    if (Array.isArray(block.children) && block.children.length > 0) {
      result = collectRawCodeBlockIds(block.children, result);
    }
  }
  return result;
}

/**
 * Upgrades parsed inline `link` nodes with `#modus-cite=...` hrefs into interactive
 * `modusCitation` inline content specs, preserving lossless Markdown round-tripping.
 */
function upgradeInlineCitationContent(content: unknown): unknown {
  if (Array.isArray(content)) {
    return content.map((item) => {
      if (item && typeof item === "object" && "type" in item) {
        const rec = item as { type?: unknown; href?: unknown; content?: unknown };
        if (rec.type === "link" && typeof rec.href === "string") {
          const data = parseCitationHref(rec.href);
          if (data) {
            return {
              type: "modusCitation",
              props: {
                text: extractPlainBlockText(rec.content),
                label: data.label,
                title: data.title,
                note: data.note,
                url: data.url,
              },
            };
          }
          const commentThreadId = parseCommentHref(rec.href);
          if (commentThreadId) {
            return {
              type: "modusComment",
              props: {
                text: extractPlainBlockText(rec.content),
                threadId: commentThreadId,
              },
            };
          }
        }
      }
      return item;
    });
  }
  if (content && typeof content === "object" && "type" in content) {
    const tc = content as { type?: unknown; rows?: Array<{ cells?: unknown[] }> };
    if (tc.type === "tableContent" && Array.isArray(tc.rows)) {
      return {
        ...tc,
        rows: tc.rows.map((row) => ({
          ...row,
          cells: Array.isArray(row.cells)
            ? row.cells.map((cell) =>
                cell && typeof cell === "object" && "content" in cell
                  ? {
                      ...cell,
                      content: upgradeInlineCitationContent(
                        (cell as { content?: unknown }).content,
                      ),
                    }
                  : upgradeInlineCitationContent(cell),
              )
            : row.cells,
        })),
      };
    }
  }
  return content;
}

/**
 * Upgrades parsed `codeBlock` nodes into interactive databases, charts, or shadcn code blocks,
 * and upgrades inline citation links into interactive hover-card citations.
 */
function upgradeModusDbCodeBlocks<
  T extends { type: string; props?: Record<string, unknown>; content?: unknown; children?: T[] },
>(blocks: T[]): T[] {
  return blocks.map((b) => {
    if (b.type === "codeBlock") {
      const raw = extractPlainBlockText(b.content);
      const language = typeof b.props?.language === "string" ? b.props.language : "text";
      return buildUpgradedCodeBlock(language, raw) as unknown as T;
    }
    const nextContent =
      b.content !== undefined ? upgradeInlineCitationContent(b.content) : b.content;
    const nextChildren =
      Array.isArray(b.children) && b.children.length > 0
        ? upgradeModusDbCodeBlocks(b.children)
        : b.children;
    if (nextContent !== b.content || nextChildren !== b.children) {
      return { ...b, content: nextContent, children: nextChildren };
    }
    return b;
  });
}

const BASIC_SHORTCUT_BY_TITLE: Record<string, string> = {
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

const SLASH_COLOR_NAMES = [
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
  "Bar chart": "▮▮",
  "Horizontal bar": "≡",
  "Line chart": "∿",
  "Area chart": "◭",
  "Pie chart": "◕",
  "Donut chart": "◔",
  "Radar chart": "⬢",
  "DB vertical bar chart": "▮▮",
  "DB horizontal bar chart": "≡",
  "DB line chart": "∿",
  "DB donut chart": "◔",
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
  "Inline citation": "CIT",
  Embed: "<>",
  Excalidraw: "EX",
  "Excalidraw block": "EX",
  "Excalidraw link": "EX",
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
const ModusSlashMenu = React.memo(function ModusSlashMenu({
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
      className="w-79 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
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
});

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
  activeCommentId,
  resolvedCommentIds,
  onRequestAddComment,
  onSelectCommentThread,
  unwrapCommentAnchorRef,
}: BlockNoteSurfaceProps) {
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({
    schema: modusBlockNoteSchema,
    domAttributes: {
      editor: {
        "aria-label": "Page content editor",
        spellcheck: "true",
        autocorrect: "on",
        autocapitalize: "sentences",
      },
    },
    placeholders: {
      default: "Press / to insert blocks",
      heading: "Heading",
    },
    uploadFile: async (file) => saveVaultAsset(file),
    resolveFileUrl: async (url) => resolveVaultAssetUrl(url),
  });
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const suppressNextChangeRef = React.useRef(false);
  const hasHydratedRef = React.useRef(false);
  const loadFailedRef = React.useRef(false);
  const userInteractedRef = React.useRef(false);
  const hydrationTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const upgradeRafRef = React.useRef<number | null>(null);
  const a11yRafRef = React.useRef<number | null>(null);
  const upgradingCodeRef = React.useRef(false);
  const lastLoadedRevisionRef = React.useRef<number>(-1);
  const lastBodyRef = React.useRef<string>(markdownBody);
  const [parseWarning, setParseWarning] = React.useState(false);

  const markUserInteracted = React.useCallback(() => {
    userInteractedRef.current = true;
  }, []);

  const scheduleA11ySync = React.useCallback(() => {
    if (a11yRafRef.current !== null) return;
    a11yRafRef.current = requestAnimationFrame(() => {
      a11yRafRef.current = null;
      const root = containerRef.current;
      if (!root) return;

      const tiptapEl = root.querySelector<HTMLElement>(".tiptap");
      if (
        tiptapEl &&
        !tiptapEl.getAttribute("aria-label") &&
        !tiptapEl.getAttribute("aria-labelledby")
      ) {
        tiptapEl.setAttribute("aria-label", "Page content editor");
      }

      for (const checkbox of root.querySelectorAll<HTMLInputElement>(
        '.bn-block-content[data-content-type="checkListItem"] input[type="checkbox"]',
      )) {
        const blockContent = checkbox.closest(".bn-block-content");
        const rawText =
          blockContent
            ?.querySelector(".bn-inline-content")
            ?.textContent?.replace(/\s+/g, " ")
            .trim() ?? "";
        const nextLabel = rawText
          ? `Toggle to-do: ${rawText.length > 80 ? `${rawText.slice(0, 79)}…` : rawText}`
          : "Toggle to-do item";
        if (checkbox.getAttribute("aria-label") !== nextLabel) {
          checkbox.setAttribute("aria-label", nextLabel);
        }
      }

      for (const img of root.querySelectorAll("img")) {
        if (!img.hasAttribute("loading")) img.setAttribute("loading", "lazy");
        if (!img.hasAttribute("decoding")) img.setAttribute("decoding", "async");
      }
      for (const codeEl of root.querySelectorAll(".tiptap code, .tiptap pre")) {
        if (codeEl.getAttribute("spellcheck") !== "false") {
          codeEl.setAttribute("spellcheck", "false");
        }
      }
    });
  }, []);

  React.useEffect(() => {
    return () => {
      if (upgradeRafRef.current !== null) {
        cancelAnimationFrame(upgradeRafRef.current);
        upgradeRafRef.current = null;
      }
      if (a11yRafRef.current !== null) {
        cancelAnimationFrame(a11yRafRef.current);
        a11yRafRef.current = null;
      }
    };
  }, []);

  const hostCtxValue = React.useMemo<InlineDbHostContextValue>(
    () => ({
      vaultFiles,
      currentFilePath,
      settings: settings ?? DEFAULT_INLINE_SETTINGS,
      editable,
      activeCommentId,
      resolvedCommentIds,
      onOpenWikiLink,
      onCreateStandaloneNote,
      onUpdateExternalFile,
      onOpenOrCreateCanvas,
      onRequestAddComment,
      onSelectCommentThread,
    }),
    [
      activeCommentId,
      currentFilePath,
      editable,
      onCreateStandaloneNote,
      onOpenOrCreateCanvas,
      onOpenWikiLink,
      onRequestAddComment,
      onSelectCommentThread,
      onUpdateExternalFile,
      resolvedCommentIds,
      settings,
      vaultFiles,
    ],
  );

  // ProseMirror cancels `mousedown` on editor DOM to manage text selection. That also
  // suppresses native checkbox activation (no `click`/`change` event), so to-do check
  // buttons never toggle on a real pointer click. Stop the event in the capture phase
  // before it reaches ProseMirror's bubble listener, while keeping default browser
  // checkbox behavior and BlockNote's own `change` handler intact.
  // Media attributes are synced once on mount (never via a MutationObserver),
  // since writing attributes into ProseMirror's DOM can trigger continuous redraws.
  React.useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const onChecklistMouseDownCapture = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement &&
        target.type === "checkbox" &&
        target.closest('[data-content-type="checkListItem"]')
      ) {
        event.stopPropagation();
      }
    };

    root.addEventListener("mousedown", onChecklistMouseDownCapture, true);
    scheduleA11ySync();

    return () => {
      root.removeEventListener("mousedown", onChecklistMouseDownCapture, true);
    };
  }, [editor, scheduleA11ySync]);

  // Sync Markdown into BlockNote cleanly on mount or external Raw `.md` updates without firing onChange.
  // Strict Mode runs effect -> cleanup -> effect, so hydration unlocking must always reschedule if not yet unlocked.
  React.useEffect(() => {
    const needsLoad = lastLoadedRevisionRef.current !== externalRevision;

    if (needsLoad) {
      lastLoadedRevisionRef.current = externalRevision;
      lastBodyRef.current = markdownBody;
      hasHydratedRef.current = false;
      loadFailedRef.current = false;
      userInteractedRef.current = false;
      queueMicrotask(() => setParseWarning(false));

      const hasSourceContent = markdownBody.trim().length > 0;
      let parsed: ReturnType<typeof upgradeModusDbCodeBlocks>;
      try {
        parsed = upgradeModusDbCodeBlocks(editor.tryParseMarkdownToBlocks(markdownBody));
      } catch (err) {
        console.error(
          "[BlockNoteSurface] Failed to parse Markdown; refusing to overwrite note.",
          err,
        );
        loadFailedRef.current = true;
        queueMicrotask(() => setParseWarning(true));
        return;
      }

      if (hasSourceContent && parsed.length === 0) {
        console.error("[BlockNoteSurface] Parser returned empty blocks for non-empty note.");
        loadFailedRef.current = true;
        queueMicrotask(() => setParseWarning(true));
        return;
      }

      const targetBlocks =
        parsed.length > 0 ? parsed : [{ type: "paragraph" as const, content: "" }];

      suppressNextChangeRef.current = true;
      try {
        editor.replaceBlocks(
          editor.document,
          targetBlocks as unknown as Parameters<typeof editor.replaceBlocks>[1],
        );
      } catch (err) {
        console.error("[BlockNoteSurface] Failed to load blocks into editor.", err);
        loadFailedRef.current = true;
        queueMicrotask(() => setParseWarning(true));
        suppressNextChangeRef.current = false;
        return;
      }
    }

    if (loadFailedRef.current || hasHydratedRef.current) return;

    if (hydrationTimerRef.current !== null) {
      clearTimeout(hydrationTimerRef.current);
    }
    hydrationTimerRef.current = setTimeout(() => {
      suppressNextChangeRef.current = false;
      hasHydratedRef.current = true;
      hydrationTimerRef.current = null;
      scheduleA11ySync();
    }, 0);

    return () => {
      if (hydrationTimerRef.current !== null) {
        clearTimeout(hydrationTimerRef.current);
        hydrationTimerRef.current = null;
      }
    };
  }, [editor, externalRevision, markdownBody, scheduleA11ySync]);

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

  React.useEffect(() => {
    if (!unwrapCommentAnchorRef) return;
    unwrapCommentAnchorRef.current = (threadId: string) => {
      const view = editor.prosemirrorView;
      if (!view) return;
      const targets: Array<{ from: number; to: number; text: string }> = [];
      view.state.doc.descendants((node, pos) => {
        if (node.type.name === "modusComment" && node.attrs?.threadId === threadId) {
          targets.push({
            from: pos,
            to: pos + node.nodeSize,
            text: typeof node.attrs?.text === "string" ? node.attrs.text : "",
          });
        }
      });
      if (targets.length === 0) return;
      let tr = view.state.tr;
      for (let i = targets.length - 1; i >= 0; i--) {
        const target = targets[i];
        tr = target.text
          ? tr.replaceWith(target.from, target.to, view.state.schema.text(target.text))
          : tr.delete(target.from, target.to);
      }
      view.dispatch(tr);
    };
    return () => {
      unwrapCommentAnchorRef.current = null;
    };
  }, [editor, unwrapCommentAnchorRef]);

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
      if (cursorBlock && extractPlainBlockText(cursorBlock.content).trim() === "") {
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

  const insertChartBlock = React.useCallback(
    (chartType: ModusChartType = "bar", replaceCurrentEmpty = false) => {
      const chartJson = serializeChartJson(createDefaultChartDoc(chartType));
      const newBlock = {
        type: "modusChart" as const,
        props: { chartJson },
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

  const insertCodeBlock = React.useCallback(
    (language: string, body = "") => {
      const cursorBlock = editor.getTextCursorPosition().block;
      const codeBlock = {
        type: "modusCodeBlock" as const,
        props: { language: language || "text", code: body },
      };
      if (cursorBlock && extractPlainBlockText(cursorBlock.content).trim() === "") {
        editor.replaceBlocks([cursorBlock], [codeBlock] as unknown as Parameters<
          typeof editor.replaceBlocks
        >[1]);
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

  const insertExcalidrawBlock = React.useCallback(() => {
    const sceneJson = serializeInlineExcalidrawJson({
      elements: [],
      appState: { viewBackgroundColor: "#ffffff" },
      files: {},
    });
    const cursorBlock = editor.getTextCursorPosition().block;
    const drawBlock = {
      type: "modusExcalidraw" as const,
      props: { sceneJson },
    };
    if (cursorBlock && extractPlainBlockText(cursorBlock.content).trim() === "") {
      editor.replaceBlocks([cursorBlock], [drawBlock] as unknown as Parameters<
        typeof editor.replaceBlocks
      >[1]);
    } else if (cursorBlock) {
      editor.insertBlocks(
        [drawBlock] as unknown as Parameters<typeof editor.insertBlocks>[0],
        cursorBlock,
        "after",
      );
    }
  }, [editor]);

  const insertLinkCardBlock = React.useCallback(
    (label: string, urlPlaceholder = "https://") => {
      const rawUrl =
        typeof window !== "undefined" ? window.prompt(`Paste ${label} URL`, urlPlaceholder) : null;
      const safeUrl = sanitizeHttpUrl(rawUrl);
      if (!safeUrl) return;
      const bookmarkJson = serializeBookmarkJson(createDefaultBookmarkDoc(safeUrl, label));
      const cursorBlock = editor.getTextCursorPosition().block;
      const bookmarkBlock = {
        type: "modusBookmark" as const,
        props: { bookmarkJson },
      };
      if (cursorBlock && extractPlainBlockText(cursorBlock.content).trim() === "") {
        editor.replaceBlocks([cursorBlock], [bookmarkBlock] as unknown as Parameters<
          typeof editor.replaceBlocks
        >[1]);
      } else if (cursorBlock) {
        editor.insertBlocks(
          [bookmarkBlock] as unknown as Parameters<typeof editor.insertBlocks>[0],
          cursorBlock,
          "after",
        );
      }
    },
    [editor],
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
      const basicShortcutByTitle = BASIC_SHORTCUT_BY_TITLE;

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
          return {
            ...item,
            title: "Code",
            group: "Media",
            badge: undefined,
            onItemClick: () => insertCodeBlock("typescript", ""),
          };
        }
        if (item.title.startsWith("Toggle Heading")) {
          return {
            ...item,
            group: "Advanced blocks",
            badge: basicShortcutByTitle[item.title] ?? item.badge,
          };
        }
        if (
          [
            "Heading 1",
            "Heading 2",
            "Heading 3",
            "Heading 4",
            "Quote",
            "Table",
            "Divider",
          ].includes(item.title)
        ) {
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

      const chartItems: DefaultReactSuggestionItem[] = [
        {
          title: "Bar chart",
          aliases: ["chart", "bar", "column", "graph", "shadcn", "analytics"],
          group: "Charts",
          onItemClick: () => insertChartBlock("bar", true),
        },
        {
          title: "Horizontal bar",
          aliases: ["chart", "horizontal", "hbar", "bar", "graph", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("horizontalBar", true),
        },
        {
          title: "Line chart",
          aliases: ["chart", "line", "trend", "graph", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("line", true),
        },
        {
          title: "Area chart",
          aliases: ["chart", "area", "trend", "graph", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("area", true),
        },
        {
          title: "Pie chart",
          aliases: ["chart", "pie", "slice", "distribution", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("pie", true),
        },
        {
          title: "Donut chart",
          aliases: ["chart", "donut", "ring", "pie", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("donut", true),
        },
        {
          title: "Radar chart",
          aliases: ["chart", "radar", "spider", "web", "shadcn"],
          group: "Charts",
          onItemClick: () => insertChartBlock("radar", true),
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
          title: "DB vertical bar chart",
          aliases: ["db bar chart", "database chart", "vertical", "graph", "analytics"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "bar" }),
        },
        {
          title: "DB horizontal bar chart",
          aliases: ["db horizontal bar", "database chart", "graph"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "hbar" }),
        },
        {
          title: "DB line chart",
          aliases: ["db line chart", "database chart", "trend", "graph"],
          group: "Database",
          onItemClick: () => insertInlineDatabaseBlock("chart", true, { chartKind: "line" }),
        },
        {
          title: "DB donut chart",
          aliases: ["db donut", "database chart", "pie", "ring"],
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
                  void onCreateStandaloneNote(cleanTitle, dbBody, folder).then((createdPath) => {
                    if (!createdPath) return;
                    editor.insertInlineContent([
                      { type: "text", text: `[[${cleanTitle}]] `, styles: {} },
                    ]);
                  });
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
        {
          title: "Inline citation",
          aliases: [
            "citation",
            "cite",
            "reference",
            "footnote",
            "tooltip",
            "info",
            "note",
            "source",
          ],
          group: "Inline",
          onItemClick: () => {
            editor.insertInlineContent([
              {
                type: "modusCitation",
                props: {
                  text: "term",
                  label: "",
                  title: "",
                  note: "",
                  url: "",
                },
              },
              { type: "text", text: " ", styles: {} },
            ]);
          },
        },
      ];

      const embedServices: Array<{ title: string; placeholder: string; aliases: string[] }> = [
        { title: "Embed", placeholder: "https://", aliases: ["embed", "iframe", "url"] },
        { title: "PDF", placeholder: "https://example.com/document.pdf", aliases: ["pdf", "doc"] },
        {
          title: "GitHub Gist",
          placeholder: "https://gist.github.com/",
          aliases: ["github", "gist"],
        },
        { title: "Tweet", placeholder: "https://x.com/", aliases: ["tweet", "twitter", "x"] },
        {
          title: "Google Maps",
          placeholder: "https://maps.google.com/",
          aliases: ["maps", "location"],
        },
        {
          title: "Figma",
          placeholder: "https://www.figma.com/file/",
          aliases: ["figma", "design"],
        },
        { title: "CodePen", placeholder: "https://codepen.io/", aliases: ["codepen", "pen"] },
        { title: "Loom", placeholder: "https://www.loom.com/share/", aliases: ["loom", "video"] },
        {
          title: "YouTube",
          placeholder: "https://www.youtube.com/watch?v=",
          aliases: ["youtube", "video"],
        },
        { title: "Replit", placeholder: "https://replit.com/", aliases: ["replit", "code"] },
        {
          title: "Miro",
          placeholder: "https://miro.com/app/board/",
          aliases: ["miro", "whiteboard"],
        },
        { title: "Linear", placeholder: "https://linear.app/", aliases: ["linear", "issue"] },
      ];

      const embedItems: DefaultReactSuggestionItem[] = [
        {
          title: "Excalidraw block",
          subtext: "Add an inbuilt Excalidraw drawing block in this note",
          aliases: ["excalidraw", "draw", "sketch", "canvas", "whiteboard", "inbuilt", "block"],
          group: "Embeds",
          onItemClick: () => insertExcalidrawBlock(),
        },
        {
          title: "Excalidraw link",
          subtext: "Embed an external Excalidraw link card",
          aliases: ["excalidraw", "excalidraw link", "external", "url", "whiteboard"],
          group: "Embeds",
          onItemClick: () => insertLinkCardBlock("Excalidraw", "https://excalidraw.com/"),
        },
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

      const textColorItems: DefaultReactSuggestionItem[] = SLASH_COLOR_NAMES.map((c) => ({
        title: `${c.label} text`,
        aliases: [c.label.toLowerCase(), `${c.label.toLowerCase()} text`, "color", "text color"],
        group: "Text color",
        onItemClick: () => {
          editor.focus();
          editor.toggleStyles({ textColor: c.key });
        },
      }));

      const bgColorItems: DefaultReactSuggestionItem[] = SLASH_COLOR_NAMES.map((c) => ({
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
        ...chartItems,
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
      insertChartBlock,
      insertCodeBlock,
      insertColumnsScaffold,
      insertExcalidrawBlock,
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

  const handleEditorChange = React.useCallback(
    (bnEditor: typeof editor) => {
      if (suppressNextChangeRef.current || !hasHydratedRef.current || loadFailedRef.current) {
        return;
      }
      // Defer upgrading pasted/typed native codeBlock nodes outside ProseMirror's dispatch phase
      if (!upgradingCodeRef.current) {
        const rawIds = collectRawCodeBlockIds(bnEditor.document as unknown[]);
        if (rawIds && rawIds.length > 0) {
          upgradingCodeRef.current = true;
          upgradeRafRef.current = requestAnimationFrame(() => {
            upgradeRafRef.current = null;
            try {
              for (const id of rawIds) {
                const live = bnEditor.getBlock(id) as
                  | {
                      id: string;
                      type?: string;
                      props?: Record<string, unknown>;
                      content?: unknown;
                    }
                  | undefined;
                if (!live || live.type !== "codeBlock") continue;
                const language =
                  typeof live.props?.language === "string" ? live.props.language : "text";
                const raw = extractPlainBlockText(live.content);
                bnEditor.replaceBlocks([{ id: live.id }], [
                  buildUpgradedCodeBlock(language, raw),
                ] as unknown as Parameters<typeof bnEditor.replaceBlocks>[1]);
              }
            } catch (err) {
              console.error("[BlockNoteSurface] Deferred codeBlock upgrade failed.", err);
            } finally {
              upgradingCodeRef.current = false;
            }
          });
        }
      }
      let nextMarkdown: string;
      try {
        nextMarkdown = bnEditor.blocksToMarkdownLossy(bnEditor.document);
      } catch (err) {
        console.error("[BlockNoteSurface] Failed to serialize blocks to Markdown.", err);
        return;
      }
      if (
        !userInteractedRef.current &&
        lastBodyRef.current.trim().length > 0 &&
        nextMarkdown.trim().length === 0
      ) {
        return;
      }
      if (nextMarkdown === lastBodyRef.current) return;
      lastBodyRef.current = nextMarkdown;
      scheduleA11ySync();
      onChangeBody(nextMarkdown);
    },
    [onChangeBody, scheduleA11ySync],
  );

  const fontClass =
    fontStyle === "mono" ? "font-mono" : fontStyle === "serif" ? "font-serif" : "font-sans";
  const sizeClass =
    fontSize === "sm" ? "modus-bn-sm" : fontSize === "lg" ? "modus-bn-lg" : "modus-bn-md";

  return (
    <InlineDbHostContext.Provider value={hostCtxValue}>
      <div
        ref={containerRef}
        onKeyDownCapture={markUserInteracted}
        onPasteCapture={markUserInteracted}
        onInputCapture={markUserInteracted}
        onDropCapture={markUserInteracted}
        onPointerDownCapture={markUserInteracted}
        className={`modus-blocknote ${fontClass} ${sizeClass} min-h-104 w-full`}
      >
        {parseWarning && (
          <div
            role="alert"
            className="mx-3 mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-foreground sm:mx-4"
          >
            Could not safely render this note in block view. Your original Markdown has been kept
            intact — switch to Split or Raw Markdown mode to view or edit it.
          </div>
        )}
        <BlockNoteView
          editor={editor}
          editable={editable && !parseWarning}
          slashMenu={false}
          formattingToolbar={false}
          theme={resolvedTheme === "dark" ? "dark" : "light"}
          onChange={handleEditorChange}
        >
          <FormattingToolbarController formattingToolbar={ModusFormattingToolbar} />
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
