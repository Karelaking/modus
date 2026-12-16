"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  DeleteDustbin01Icon,
  File02Icon,
  GitBranchIcon,
  PhotoImageIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DbCellValue,
  DbPropTypeIcon,
  getNotionColorVars,
  RowIconPicker,
} from "@/components/vault/db-cell-renderer";
import { DbAddPropertyPanel } from "@/components/vault/db-property-editor";
import {
  type DbExternalDbMap,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  getTemplateRows,
  isRowDone,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import { buildSubitemTree, getRowBlockers, getSubAncestors } from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultEditorSettings, VaultFileRecord } from "@/lib/modus-vault";

const BlockNoteSurface = dynamic(
  () => import("@/components/vault/blocknote-surface").then((mod) => mod.BlockNoteSurface),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2 py-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-surface/70" />
      </div>
    ),
  },
);

const PEEK_WIDTH_STORAGE_KEY = "modus:db-peek-width";

const COVER_PRESETS = [
  { label: "Violet mist", value: "linear-gradient(135deg, #6d5dfc 0%, #c084fc 100%)" },
  { label: "Ocean slate", value: "linear-gradient(135deg, #1d4ed8 0%, #38bdf8 100%)" },
  { label: "Forest moss", value: "linear-gradient(135deg, #15803d 0%, #4ade80 100%)" },
  { label: "Warm amber", value: "linear-gradient(135deg, #d97706 0%, #fbbf24 100%)" },
  { label: "Rose dusk", value: "linear-gradient(135deg, #be185d 0%, #fb7185 100%)" },
  { label: "Monochrome", value: "linear-gradient(135deg, #27272a 0%, #71717a 100%)" },
] as const;

export function DbRowActionsMenu({
  row,
  doc,
  readOnlyMode = false,
  onOpenRow,
  onDuplicateRow,
  onAddSubitem,
  onMakeTopLevel,
  onDeleteRow,
  triggerClassName = "",
}: {
  row: DbRow;
  doc: ModusDatabaseDoc;
  readOnlyMode?: boolean;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onMakeTopLevel?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  triggerClassName?: string;
}) {
  const tree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const hasParent = Boolean(tree?.up.has(row.id));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        onClick={(e) => e.stopPropagation()}
        aria-label={`Row actions for ${row.title || "Untitled"}`}
        className={`inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple ${triggerClassName}`}
      >
        ···
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onOpenRow(row.id)}>Open</DropdownMenuItem>
        {!readOnlyMode && onDuplicateRow && (
          <DropdownMenuItem onClick={() => onDuplicateRow(row.id)}>Duplicate</DropdownMenuItem>
        )}
        {!readOnlyMode && tree && onAddSubitem && (
          <DropdownMenuItem onClick={() => onAddSubitem(row.id)}>Add sub-item</DropdownMenuItem>
        )}
        {!readOnlyMode && hasParent && onMakeTopLevel && (
          <DropdownMenuItem onClick={() => onMakeTopLevel(row.id)}>
            Move to top level
          </DropdownMenuItem>
        )}
        {!readOnlyMode && onDeleteRow && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => onDeleteRow(row.id)}>
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface DbRowPeekProps {
  doc: ModusDatabaseDoc;
  rows: DbRow[];
  activeRowId: string | null;
  openMode?: "side" | "center" | "full";
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  settings: VaultEditorSettings;
  currentFilePath: string;
  readOnlyMode?: boolean;
  onClose: () => void;
  onChangeOpenMode?: (mode: "side" | "center" | "full") => void;
  onSelectRow: (rowId: string) => void;
  onUpdateRowTitle: (rowId: string, nextTitle: string) => void;
  onUpdateRowIcon?: (rowId: string, nextIcon: string) => void;
  onUpdateRowCover?: (rowId: string, cover?: string, coverPos?: number) => void;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateRowBody: (rowId: string, nextBody: string) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onDeleteRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string, title?: string) => void;
  onApplyTemplate?: (rowId: string, templateId: string) => void;
  onSetDefaultTemplate?: (templateId: string | undefined) => void;
  onPromoteToNote: (row: DbRow) => void;
  onOpenVaultNote: (target: string) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
  onAddProperty?: (type: DbPropType, name?: string) => void;
  onEditProperty?: (propId: string) => void;
  onDeleteProperty?: (propId: string) => void;
  onManageProperties?: () => void;
  onOpenAddPropertySidebar?: () => void;
}

export function DbRowPeek({
  doc,
  rows,
  activeRowId,
  openMode = "side",
  formulaCache,
  externalDbs,
  vaultFiles,
  settings,
  currentFilePath,
  readOnlyMode = false,
  onClose,
  onChangeOpenMode,
  onSelectRow,
  onUpdateRowTitle,
  onUpdateRowIcon,
  onUpdateRowCover,
  onUpdateValue,
  onUpdateRowBody,
  onAddOption,
  onChangeOptionColor,
  onDeleteRow,
  onDuplicateRow,
  onAddSubitem,
  onApplyTemplate,
  onSetDefaultTemplate,
  onPromoteToNote,
  onOpenVaultNote,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onAddProperty,
  onEditProperty,
  onDeleteProperty,
  onManageProperties,
  onOpenAddPropertySidebar,
}: DbRowPeekProps) {
  const rowIndex = activeRowId ? rows.findIndex((r) => r.id === activeRowId) : -1;
  const row = rowIndex >= 0 ? rows[rowIndex] : (doc.rows.find((r) => r.id === activeRowId) ?? null);

  const [revision, setRevision] = React.useState(0);
  const [addPropOpen, setAddPropOpen] = React.useState(false);
  const [coverUrlDraft, setCoverUrlDraft] = React.useState("");
  const [newSubTitle, setNewSubTitle] = React.useState("");
  const [showSubInput, setShowSubInput] = React.useState(false);
  const [sideWidth, setSideWidth] = React.useState<number>(() => {
    if (typeof window === "undefined") return 672;
    const saved = Number(window.localStorage.getItem(PEEK_WIDTH_STORAGE_KEY));
    return Number.isFinite(saved) && saved >= 420 && saved <= 1200 ? saved : 672;
  });
  const prevRowIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (row && prevRowIdRef.current !== row.id) {
      prevRowIdRef.current = row.id;
      setRevision((n) => n + 1);
      setShowSubInput(false);
      setNewSubTitle("");
    }
  }, [row]);

  // Ctrl/Cmd + Shift + J/K or Alt + ArrowDown/ArrowUp row navigation while peek is open
  React.useEffect(() => {
    if (!row) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const nextTrig =
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "j") ||
        (e.altKey && e.key === "ArrowDown");
      const prevTrig =
        ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "k") ||
        (e.altKey && e.key === "ArrowUp");
      if (nextTrig && rowIndex >= 0 && rowIndex < rows.length - 1) {
        e.preventDefault();
        onSelectRow(rows[rowIndex + 1].id);
      } else if (prevTrig && rowIndex > 0) {
        e.preventDefault();
        onSelectRow(rows[rowIndex - 1].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSelectRow, row, rowIndex, rows]);

  const startResizeSide = (e: React.PointerEvent) => {
    if (openMode !== "side") return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = sideWidth;
    let latestW = startW;
    const move = (ev: PointerEvent) => {
      latestW = Math.max(420, Math.min(window.innerWidth - 64, startW + (startX - ev.clientX)));
      setSideWidth(latestW);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try {
        window.localStorage.setItem(PEEK_WIDTH_STORAGE_KEY, String(Math.round(latestW)));
      } catch {
        // Ignore storage error
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };

  const nonTitleProps = React.useMemo(
    () => doc.props.filter((p) => p.type !== "title"),
    [doc.props],
  );
  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const templates = React.useMemo(() => getTemplateRows(doc), [doc]);
  const doneProp = React.useMemo(
    () =>
      doc.props.find((p) => p.type === "status") ?? doc.props.find((p) => p.type === "checkbox"),
    [doc.props],
  );

  const ancestors = React.useMemo(() => {
    if (!row || !subTree) return [];
    const byId = new Map(doc.rows.map((r) => [r.id, r]));
    return getSubAncestors(subTree, row.id)
      .reverse()
      .map((id) => byId.get(id))
      .filter((r): r is DbRow => Boolean(r));
  }, [doc.rows, row, subTree]);

  const childrenRows = React.useMemo(() => {
    if (!row || !subTree) return [];
    return subTree.kids.get(row.id) ?? [];
  }, [row, subTree]);

  const blockers = React.useMemo(() => (row ? getRowBlockers(doc, row) : []), [doc, row]);

  if (!row) return null;

  const isGradientCover = Boolean(row.cover && row.cover.startsWith("linear-gradient"));
  const modeCycle: Array<"side" | "center" | "full"> = ["side", "center", "full"];
  const nextOpenMode = modeCycle[(modeCycle.indexOf(openMode) + 1) % modeCycle.length];

  const innerContent = (
    <>
      {/* Top Peek Navigation Bar */}
      <div className="flex flex-row items-center justify-between gap-2 border-b border-border/80 px-4 py-2.5">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={rowIndex <= 0}
            title="Previous row (Cmd/Ctrl+Shift+K)"
            aria-label="Previous row"
            onClick={() => {
              if (rowIndex > 0) onSelectRow(rows[rowIndex - 1].id);
            }}
          >
            <PikaIcon icon={ArrowUpIcon} className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={rowIndex < 0 || rowIndex >= rows.length - 1}
            title="Next row (Cmd/Ctrl+Shift+J)"
            aria-label="Next row"
            onClick={() => {
              if (rowIndex >= 0 && rowIndex < rows.length - 1) {
                onSelectRow(rows[rowIndex + 1].id);
              }
            }}
          >
            <PikaIcon icon={ArrowDownIcon} className="size-3.5" aria-hidden="true" />
          </Button>
          {rowIndex >= 0 && (
            <span className="ml-1 shrink-0 whitespace-nowrap tabular-nums text-[11px] text-muted-foreground">
              {rowIndex + 1} / {rows.length}
            </span>
          )}
          {onChangeOpenMode && (
            <button
              type="button"
              onClick={() => onChangeOpenMode(nextOpenMode)}
              title="Switch peek layout"
              className="ml-2 shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-border/70 bg-surface/60 px-2 py-0.5 text-[10px] font-medium capitalize text-muted-foreground hover:text-foreground"
            >
              {openMode} peek
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pr-11">
          {!readOnlyMode && onDuplicateRow && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Duplicate row"
              title="Duplicate row"
              onClick={() => onDuplicateRow(row.id)}
              className="text-muted-foreground hover:text-foreground"
            >
              <PikaIcon icon={CopyIcon} className="size-3.5" aria-hidden="true" />
            </Button>
          )}
          {!row.isTemplate &&
            (row.linkedNotePath ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenVaultNote(row.linkedNotePath!)}
                className="h-7 gap-1.5 text-xs"
              >
                <PikaIcon
                  icon={File02Icon}
                  className="size-3.5 text-brand-purple"
                  aria-hidden="true"
                />
                <span>Open .md Note</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPromoteToNote(row)}
                className="h-7 gap-1.5 text-xs"
              >
                <PikaIcon
                  icon={File02Icon}
                  className="size-3.5 text-brand-purple"
                  aria-hidden="true"
                />
                <span>Save as .md Note</span>
              </Button>
            ))}
          {!readOnlyMode && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Delete row"
              title="Delete row"
              onClick={() => {
                onDeleteRow(row.id);
                onClose();
              }}
              className="text-muted-foreground hover:text-destructive"
            >
              <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        {/* Optional Row Cover Banner */}
        {row.cover && (
          <div className="group/cover relative h-32 w-full overflow-hidden border-b border-border/60">
            {isGradientCover ? (
              <div className="h-full w-full" style={{ background: row.cover }} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={row.cover}
                alt=""
                style={{ objectPosition: `center ${row.coverPos ?? 50}%` }}
                className="h-full w-full object-cover"
              />
            )}
            {!readOnlyMode && onUpdateRowCover && (
              <div className="absolute right-3 bottom-2 flex items-center gap-1.5 rounded-lg border border-border/80 bg-card/90 px-2 py-1 opacity-0 shadow-xs backdrop-blur-sm transition-opacity group-hover/cover:opacity-100">
                {!isGradientCover && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={row.coverPos ?? 50}
                    aria-label="Cover vertical position"
                    onChange={(e) => onUpdateRowCover(row.id, row.cover, Number(e.target.value))}
                    className="w-20 accent-brand-purple"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onUpdateRowCover(row.id, undefined, undefined)}
                  className="cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-destructive"
                >
                  Remove cover
                </button>
              </div>
            )}
          </div>
        )}

        <div className="px-4 py-5 sm:px-6 sm:py-6">
          {/* Template Banner */}
          {row.isTemplate && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-purple/35 bg-brand-purple-soft/50 px-3 py-2 text-xs">
              <span className="text-foreground">
                Template for <strong>{doc.title}</strong>. New rows created with it start with these
                properties and body.
              </span>
              {onSetDefaultTemplate && (
                <Button
                  type="button"
                  size="sm"
                  variant={doc.defaultTemplateId === row.id ? "default" : "outline"}
                  onClick={() =>
                    onSetDefaultTemplate(doc.defaultTemplateId === row.id ? undefined : row.id)
                  }
                  className="h-7 text-[11px]"
                >
                  {doc.defaultTemplateId === row.id ? "Default template ✓" : "Set as default"}
                </Button>
              )}
            </div>
          )}

          {/* Header quick bar: Cover + Templates */}
          {!readOnlyMode &&
            (onUpdateRowCover || (!row.isTemplate && templates.length > 0 && onApplyTemplate)) && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {onUpdateRowCover && (
                  <Popover>
                    <PopoverTrigger className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-surface hover:text-foreground">
                      <PikaIcon icon={PhotoImageIcon} className="size-3" aria-hidden="true" />
                      <span>{row.cover ? "Change cover" : "Add cover"}</span>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 space-y-2.5 p-2.5">
                      <div className="grid grid-cols-3 gap-1.5">
                        {COVER_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            aria-label={`Set cover to ${preset.label}`}
                            title={preset.label}
                            onClick={() => onUpdateRowCover(row.id, preset.value, 50)}
                            style={{ background: preset.value }}
                            className="h-9 cursor-pointer rounded-md border border-border/50 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-brand-purple"
                          />
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const clean = coverUrlDraft.trim();
                          if (!clean) return;
                          onUpdateRowCover(row.id, clean, 50);
                          setCoverUrlDraft("");
                        }}
                        className="flex items-center gap-1"
                      >
                        <Input
                          value={coverUrlDraft}
                          onChange={(e) => setCoverUrlDraft(e.target.value)}
                          placeholder="Paste image URL…"
                          className="h-7 flex-1 text-xs"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                        >
                          Set
                        </Button>
                      </form>
                    </PopoverContent>
                  </Popover>
                )}

                {!row.isTemplate && templates.length > 0 && onApplyTemplate && (
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-surface hover:text-foreground">
                      <span>Apply template</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      {templates.map((tpl) => (
                        <DropdownMenuItem
                          key={tpl.id}
                          onClick={() => onApplyTemplate(row.id, tpl.id)}
                        >
                          <span className="mr-1.5">{tpl.icon || "📄"}</span>
                          <span className="truncate">{tpl.title || "Untitled template"}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )}

          <div className="mb-5 flex items-center gap-2.5">
            {onUpdateRowIcon && !readOnlyMode ? (
              <RowIconPicker
                icon={row.icon}
                size="lg"
                onSelect={(em) => onUpdateRowIcon(row.id, em)}
              />
            ) : (
              row.icon && <span className="text-2xl">{row.icon}</span>
            )}
            <Input
              value={row.title}
              readOnly={readOnlyMode}
              onChange={(e) => onUpdateRowTitle(row.id, e.target.value)}
              placeholder="Untitled"
              aria-label="Row title"
              className="h-auto flex-1 border-0 bg-transparent px-0 font-heading text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
            />
          </div>

          {/* Sub-items & Dependencies Hierarchy Panel */}
          {!row.isTemplate &&
            (ancestors.length > 0 ||
              childrenRows.length > 0 ||
              blockers.length > 0 ||
              (subTree && !readOnlyMode)) && (
              <div className="mb-4 space-y-2 rounded-xl border border-border/75 bg-surface/35 px-3.5 py-2.5 text-xs">
                {ancestors.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Parent path:
                    </span>
                    {ancestors.map((anc, i) => (
                      <React.Fragment key={anc.id}>
                        {i > 0 && <span className="text-muted-foreground">›</span>}
                        <button
                          type="button"
                          onClick={() => onSelectRow(anc.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-card px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs hover:text-brand-purple"
                        >
                          <span>{anc.icon || "📄"}</span>
                          <span>{anc.title || "Untitled"}</span>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {blockers.length > 0 && (
                  <div
                    style={{
                      backgroundColor: getNotionColorVars("red").bg,
                      color: getNotionColorVars("red").fg,
                    }}
                    className="flex flex-wrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-semibold">Blocked by unfinished items:</span>
                    {blockers.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onSelectRow(b.id)}
                        className="cursor-pointer rounded bg-background/70 px-1.5 py-0.5 font-medium hover:underline"
                      >
                        {b.title || "Untitled"}
                      </button>
                    ))}
                  </div>
                )}

                {subTree && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                        <PikaIcon icon={GitBranchIcon} className="size-3" aria-hidden="true" />
                        <span>
                          Sub-items{" "}
                          {childrenRows.length > 0 &&
                            doneProp &&
                            `(${childrenRows.filter((k) => isRowDone(doc, k, doneProp)).length}/${childrenRows.length} done)`}
                        </span>
                      </span>
                      {!readOnlyMode && onAddSubitem && (
                        <button
                          type="button"
                          onClick={() => setShowSubInput((v) => !v)}
                          className="cursor-pointer text-[11px] font-medium text-brand-purple hover:underline"
                        >
                          + Add sub-item
                        </button>
                      )}
                    </div>
                    {childrenRows.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {childrenRows.map((child) => {
                          const done = doneProp ? isRowDone(doc, child, doneProp) : false;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => onSelectRow(child.id)}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-card px-2 py-0.5 text-[11px] hover:border-brand-purple/40 ${
                                done ? "text-muted-foreground line-through" : "text-foreground"
                              }`}
                            >
                              <span>{child.icon || "📄"}</span>
                              <span>{child.title || "Untitled"}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {showSubInput && onAddSubitem && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onAddSubitem(row.id, newSubTitle.trim() || "New sub-item");
                          setNewSubTitle("");
                          setShowSubInput(false);
                        }}
                        className="flex items-center gap-1.5 pt-1"
                      >
                        <Input
                          autoFocus
                          value={newSubTitle}
                          onChange={(e) => setNewSubTitle(e.target.value)}
                          placeholder="Sub-item title…"
                          className="h-7 flex-1 bg-card text-xs"
                        />
                        <Button type="submit" size="sm" className="h-7 text-xs">
                          Add
                        </Button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* Property Table */}
          <div className="mb-6 divide-y divide-border/50 rounded-xl border border-border/75 bg-surface/40">
            {nonTitleProps.map((prop) => (
              <div
                key={prop.id}
                className="grid grid-cols-[minmax(6.5rem,8rem)_1fr] items-center gap-3 px-3.5 py-2 sm:grid-cols-[9.5rem_1fr]"
              >
                {onEditProperty || onDeleteProperty ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger className="-mx-1.5 flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple">
                      <DbPropTypeIcon type={prop.type} className="size-3.5 shrink-0 opacity-80" />
                      <span className="truncate font-medium">{prop.name}</span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      {onEditProperty && (
                        <DropdownMenuItem onClick={() => onEditProperty(prop.id)}>
                          Edit property
                        </DropdownMenuItem>
                      )}
                      {onManageProperties && (
                        <DropdownMenuItem onClick={onManageProperties}>
                          Manage all properties
                        </DropdownMenuItem>
                      )}
                      {onDeleteProperty && !readOnlyMode && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => onDeleteProperty(prop.id)}
                          >
                            Delete property
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <DbPropTypeIcon type={prop.type} className="size-3.5 shrink-0 opacity-80" />
                    <span className="truncate font-medium">{prop.name}</span>
                  </div>
                )}
                <div className="min-w-0">
                  <DbCellValue
                    doc={doc}
                    row={row}
                    prop={prop}
                    formulaCache={formulaCache}
                    externalDbs={externalDbs}
                    vaultFiles={vaultFiles}
                    readOnlyMode={readOnlyMode}
                    onUpdateValue={onUpdateValue}
                    onAddOption={onAddOption}
                    onChangeOptionColor={onChangeOptionColor}
                    onOpenRow={onSelectRow}
                    onOpenVaultNote={onOpenVaultNote}
                    onExecuteButton={onExecuteButton}
                    onUpdatePeople={onUpdatePeople}
                    onCreateLinkedRow={onCreateLinkedRow}
                  />
                </div>
              </div>
            ))}

            {!readOnlyMode && (onOpenAddPropertySidebar || onAddProperty || onManageProperties) && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-1.5">
                {onOpenAddPropertySidebar ? (
                  <button
                    type="button"
                    onClick={onOpenAddPropertySidebar}
                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                    <span>Add property</span>
                  </button>
                ) : onAddProperty ? (
                  <Popover open={addPropOpen} onOpenChange={setAddPropOpen}>
                    <PopoverTrigger className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple">
                      <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                      <span>Add property</span>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64 space-y-2.5 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground">Add property</span>
                        {onManageProperties && (
                          <button
                            type="button"
                            onClick={() => {
                              setAddPropOpen(false);
                              onManageProperties();
                            }}
                            className="cursor-pointer text-[11px] font-medium text-brand-purple hover:underline"
                          >
                            Manage all
                          </button>
                        )}
                      </div>
                      <DbAddPropertyPanel
                        compact
                        onSelectType={(type, name) => {
                          onAddProperty(type, name);
                          setAddPropOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                ) : null}
                {onManageProperties && (
                  <button
                    type="button"
                    onClick={onManageProperties}
                    className="cursor-pointer rounded px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    Customize properties
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-border/60 pt-4">
            <BlockNoteSurface
              key={row.id}
              markdownBody={row.body}
              externalRevision={revision}
              fontStyle={settings.fontStyle}
              fontSize={settings.fontSize}
              vaultFiles={vaultFiles}
              currentFilePath={currentFilePath}
              onChangeBody={(nextBody) => onUpdateRowBody(row.id, nextBody)}
            />
          </div>
        </div>
      </div>
    </>
  );

  if (openMode === "center") {
    return (
      <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="flex h-[min(48rem,calc(100dvh-3rem))] w-[min(92vw,48rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{row.title || "Untitled Row"}</DialogTitle>
          </DialogHeader>
          {innerContent}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        style={
          openMode === "side"
            ? { maxWidth: `${sideWidth}px`, width: "100%" }
            : { maxWidth: "100vw", width: "100vw" }
        }
        className="flex flex-col gap-0 overflow-hidden p-0"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{row.title || "Untitled Row"}</SheetTitle>
        </SheetHeader>
        {openMode === "side" && (
          <div
            onPointerDown={startResizeSide}
            title="Drag to resize peek width"
            className="absolute inset-y-0 left-0 z-20 hidden w-1.5 cursor-col-resize bg-transparent transition-colors hover:bg-brand-purple/40 sm:block"
          />
        )}
        {innerContent}
      </SheetContent>
    </Sheet>
  );
}
