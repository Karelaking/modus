"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { loadHighlighter } from "@/lib/highlighter";
import { cn } from "@/lib/utils";

export const CODE_BLOCK_LANGUAGES = [
  { value: "text", label: "Plain text" },
  { value: "typescript", label: "TypeScript" },
  { value: "tsx", label: "TSX" },
  { value: "javascript", label: "JavaScript" },
  { value: "jsx", label: "JSX" },
  { value: "python", label: "Python" },
  { value: "bash", label: "Bash" },
  { value: "json", label: "JSON" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "sql", label: "SQL" },
  { value: "markdown", label: "Markdown" },
  { value: "yaml", label: "YAML" },
  { value: "diff", label: "Diff" },
  { value: "mermaid", label: "Mermaid" },
  { value: "latex", label: "LaTeX" },
] as const;

const LANGUAGE_NORMALIZE_MAP: Record<string, string> = {
  ts: "typescript",
  js: "javascript",
  py: "python",
  sh: "bash",
  shell: "bash",
  shellscript: "bash",
  zsh: "bash",
  md: "markdown",
  yml: "yaml",
  plaintext: "text",
  plain: "text",
  txt: "text",
};

const SYNC_DEBOUNCE_MS = 120;
const HIGHLIGHT_DEBOUNCE_MS = 70;
const SYNC_HIGHLIGHT_MAX_CHARS = 6000;

type LoadedHighlighter = Awaited<ReturnType<typeof loadHighlighter>>;

function normalizeLanguage(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return "text";
  return LANGUAGE_NORMALIZE_MAP[clean] ?? clean;
}

/**
 * Memoized, zero-extra-render Shiki highlighter hook.
 * Keeps line count strictly 1:1 with `code.split("\n")` (including trailing blank lines)
 * so the transparent editing textarea and highlighted overlay stay pixel-aligned.
 */
function useStableHighlightedLines(code: string, language: string): React.ReactNode[] | null {
  const normalizedLang = normalizeLanguage(language);
  const shikiLang = normalizedLang === "text" ? "plaintext" : normalizedLang;

  const [loaded, setLoaded] = React.useState<{
    lang: string;
    instance: LoadedHighlighter;
  } | null>(null);

  const [debounced, setDebounced] = React.useState<{
    lang: string;
    code: string;
    lines: React.ReactNode[];
  } | null>(null);

  const activeInstance = loaded?.lang === shikiLang ? loaded.instance : null;
  const isSmallSnippet = code.length <= SYNC_HIGHLIGHT_MAX_CHARS;

  React.useEffect(() => {
    let cancelled = false;
    loadHighlighter(shikiLang)
      .then((instance) => {
        if (!cancelled) {
          setLoaded({ lang: shikiLang, instance });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ lang: shikiLang, instance: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shikiLang]);

  // Fast path: snippets <= 6KB tokenize synchronously via memo with zero color flash on typing
  const syncLines = React.useMemo(() => {
    if (!activeInstance || !isSmallSnippet || code.length === 0) return null;
    try {
      return activeInstance.highlight(code).lines;
    } catch {
      return null;
    }
  }, [activeInstance, code, isSmallSnippet]);

  // Large-file path: debounce tokenization so pasting/editing huge code blocks stays 60fps
  React.useEffect(() => {
    if (!activeInstance || isSmallSnippet || code.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      try {
        const result = activeInstance.highlight(code);
        setDebounced({ lang: shikiLang, code, lines: result.lines });
      } catch {
        setDebounced(null);
      }
    }, HIGHLIGHT_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeInstance, code, isSmallSnippet, shikiLang]);

  if (!activeInstance || code.length === 0) return null;
  if (isSmallSnippet) return syncLines;
  if (debounced && debounced.lang === shikiLang && debounced.code === code) {
    return debounced.lines;
  }
  return null;
}

export interface ModusCodeBlockViewProps {
  code: string;
  language: string;
  editable: boolean;
  onChange: (next: { code: string; language: string }) => void;
}

export const ModusCodeBlockView = React.memo(function ModusCodeBlockView({
  code,
  language,
  editable,
  onChange,
}: ModusCodeBlockViewProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [draft, setDraft] = React.useState(code);
  const [wrap, setWrap] = React.useState(false);
  const [lineNumbers, setLineNumbers] = React.useState(true);

  const focusedRef = React.useRef(false);
  const lastCommittedRef = React.useRef({ code, language });
  const pendingRef = React.useRef<{ code: string; language: string } | null>(null);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = React.useRef(onChange);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Sync external updates (e.g. Raw Markdown / Split edits) without clobbering active typing
  React.useEffect(() => {
    const matchesOwnCommit = code === lastCommittedRef.current.code;
    if (matchesOwnCommit) return;
    if (focusedRef.current) return;
    lastCommittedRef.current = { code, language };
    setDraft(code);
  }, [code, language]);

  const flushPendingCommit = React.useCallback(() => {
    if (syncTimerRef.current !== null) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const next = pendingRef.current;
    if (!next) return;
    pendingRef.current = null;
    if (
      next.code === lastCommittedRef.current.code &&
      next.language === lastCommittedRef.current.language
    ) {
      return;
    }
    lastCommittedRef.current = next;
    onChangeRef.current(next);
  }, []);

  const scheduleCommit = React.useCallback(
    (nextCode: string, nextLanguage: string, immediate = false) => {
      pendingRef.current = { code: nextCode, language: nextLanguage };
      if (immediate) {
        flushPendingCommit();
        return;
      }
      if (syncTimerRef.current !== null) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        flushPendingCommit();
      }, SYNC_DEBOUNCE_MS);
    },
    [flushPendingCommit],
  );

  // Flush any unsaved code edit if the user closes/switches pages before the debounce elapses
  React.useEffect(() => {
    return () => {
      flushPendingCommit();
    };
  }, [flushPendingCommit]);

  // Isolate keyboard events inside the code editor & language select from ProseMirror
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

  const normalizedLang = normalizeLanguage(language);
  const knownLanguage = CODE_BLOCK_LANGUAGES.some((item) => item.value === normalizedLang);
  const rawLines = React.useMemo(() => draft.split("\n"), [draft]);
  const highlightedLines = useStableHighlightedLines(draft, normalizedLang);
  const showGutter = lineNumbers && !wrap;
  const lineCount = rawLines.length;
  const isEmpty = draft.length === 0;
  const gutterWidthClass =
    lineCount >= 1000 ? "min-w-10" : lineCount >= 100 ? "min-w-8" : "min-w-7";

  // Keep shared typography metrics strictly identical across <pre> and <textarea> for zero CLS
  const textMetricClasses = cn(
    "m-0 p-0 font-mono text-[13px] leading-[1.625] tracking-normal [tab-size:2]",
    wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre",
  );

  const handleLanguageChange = (nextLang: string) => {
    scheduleCommit(draft, nextLang, true);
  };

  return (
    <div ref={hostRef} contentEditable={false} className="my-2.5 w-full">
      <CodeBlock
        size="sm"
        className="rounded-xl border border-border bg-surface text-surface-foreground shadow-none dark:bg-surface"
      >
        <CodeBlockHeader className="h-9 items-center border-b border-border/70 bg-card/55 px-2.5 py-0 pt-0 group-data-[size=sm]/code-block:px-2.5 group-data-[size=sm]/code-block:pt-0">
          <CodeBlockTitle className="flex min-w-0 items-center gap-1.5">
            {editable ? (
              <select
                value={normalizedLang}
                aria-label="Code language"
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="h-6 max-w-36 cursor-pointer rounded-md border border-transparent bg-transparent px-1.5 font-mono text-[11.5px] font-medium text-muted-foreground outline-none transition-colors hover:border-border hover:bg-background hover:text-foreground focus-visible:border-foreground/30 focus-visible:ring-1 focus-visible:ring-foreground/20"
              >
                {!knownLanguage && (
                  <option value={normalizedLang} className="bg-popover text-popover-foreground">
                    {normalizedLang}
                  </option>
                )}
                {CODE_BLOCK_LANGUAGES.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                    className="bg-popover text-popover-foreground"
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            ) : (
              <span className="truncate px-1.5 font-mono text-[11.5px] font-medium text-muted-foreground">
                {CODE_BLOCK_LANGUAGES.find((item) => item.value === normalizedLang)?.label ??
                  normalizedLang}
              </span>
            )}
          </CodeBlockTitle>

          <CodeBlockActions className="opacity-100">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={wrap}
              aria-pressed={showGutter}
              title={
                wrap ? "Line numbers disabled while wrap is on" : "Toggle line numbers"
              }
              onClick={() => setLineNumbers((v) => !v)}
              className={cn(
                "h-6 px-1.5 font-mono text-[11px]",
                showGutter ? "text-foreground" : "text-muted-foreground",
              )}
            >
              #
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={wrap}
              title="Toggle line wrap"
              onClick={() => setWrap((v) => !v)}
              className={cn(
                "h-6 px-1.5 text-[11px]",
                wrap ? "text-foreground" : "text-muted-foreground",
              )}
            >
              Wrap
            </Button>
            <CodeBlockCopyButton value={draft} title="Copy code" className="size-6" />
          </CodeBlockActions>
        </CodeBlockHeader>

        {/* Single unified horizontal scroller keeps line numbers, Shiki tokens, and caret pixel-locked */}
        <div
          className={cn(
            "relative min-w-0 bg-surface",
            wrap ? "overflow-x-hidden" : "overflow-x-auto scrollbar-thin",
          )}
        >
          <div
            className={cn(
              "grid items-stretch py-3 pr-3",
              showGutter ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-[minmax(0,1fr)] pl-3",
              wrap ? "w-full" : "min-w-max",
            )}
          >
            {showGutter && (
              <div
                aria-hidden="true"
                className={cn(
                  "flex flex-col items-end pr-3 pl-2 font-mono text-[13px] leading-[1.625] tabular-nums text-muted-foreground/55 select-none",
                  gutterWidthClass,
                )}
              >
                {rawLines.map((_, idx) => (
                  <span key={idx} className="block h-[1.625em]">
                    {idx + 1}
                  </span>
                ))}
              </div>
            )}

            {/* Shared grid cell: syntax-highlighted layer + transparent-text editing textarea */}
            <div className="relative grid min-w-0">
              <pre
                aria-hidden={editable && !isEmpty}
                dir="ltr"
                className={cn(
                  "col-start-1 row-start-1 bg-transparent text-surface-foreground",
                  editable && "pointer-events-none select-none",
                  textMetricClasses,
                )}
              >
                <code className="block">
                  {isEmpty ? (
                    <span className="block min-h-[1.625em] italic text-muted-foreground/55">
                      Write or paste code…
                    </span>
                  ) : (
                    rawLines.map((plainLine, idx) => {
                      const tokenLine = highlightedLines?.[idx];
                      return (
                        <span key={idx} className="block min-h-[1.625em]">
                          {plainLine.length === 0 ? "\n" : (tokenLine ?? plainLine)}
                        </span>
                      );
                    })
                  )}
                </code>
              </pre>

              {editable && (
                <textarea
                  ref={textareaRef}
                  value={draft}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  aria-label="Code editor"
                  dir="ltr"
                  rows={1}
                  onFocus={() => {
                    focusedRef.current = true;
                  }}
                  onBlur={() => {
                    focusedRef.current = false;
                    flushPendingCommit();
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setDraft(nextVal);
                    scheduleCommit(nextVal, normalizedLang);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      e.currentTarget.blur();
                      return;
                    }
                    if (e.key === "Tab") {
                      e.preventDefault();
                      const el = e.currentTarget;
                      const start = el.selectionStart;
                      const end = el.selectionEnd;
                      if (e.shiftKey) {
                        const lineStart = draft.lastIndexOf("\n", start - 1) + 1;
                        if (draft.startsWith("  ", lineStart)) {
                          const nextVal = `${draft.slice(0, lineStart)}${draft.slice(lineStart + 2)}`;
                          setDraft(nextVal);
                          scheduleCommit(nextVal, normalizedLang);
                          requestAnimationFrame(() => {
                            const nextStart = Math.max(lineStart, start - 2);
                            const nextEnd = Math.max(lineStart, end - 2);
                            el.selectionStart = nextStart;
                            el.selectionEnd = nextEnd;
                          });
                        }
                        return;
                      }
                      const nextVal = `${draft.slice(0, start)}  ${draft.slice(end)}`;
                      setDraft(nextVal);
                      scheduleCommit(nextVal, normalizedLang);
                      requestAnimationFrame(() => {
                        el.selectionStart = start + 2;
                        el.selectionEnd = start + 2;
                      });
                    }
                  }}
                  className={cn(
                    "col-start-1 row-start-1 h-full w-full resize-none overflow-hidden border-0 bg-transparent text-transparent caret-foreground outline-none selection:bg-foreground/18 selection:text-transparent",
                    textMetricClasses,
                  )}
                />
              )}
            </div>
          </div>
        </div>
      </CodeBlock>
    </div>
  );
});
