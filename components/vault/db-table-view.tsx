"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyIcon,
  DeleteDustbin01Icon,
  PinIcon,
  PlusIcon,
} from "@pikaicons/core-free";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnSizingState,
  type RowSelectionState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DbCellValue,
  DbEmptyState,
  DbOptionPill,
  DbPropTypeIcon,
} from "@/components/vault/db-cell-renderer";
import { DbAddPropertyPanel } from "@/components/vault/db-property-editor";
import { DbRowActionsMenu } from "@/components/vault/db-row-peek";
import {
  computeColumnCalc,
  DB_READONLY_PROPS,
  type DbCalcFn,
  type DbExternalDbMap,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropType,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  getAvailableCalcsForProp,
  getVisibleProps,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import {
  applyClipboardTsvToRows,
  buildCellTsvFromRows,
  buildDbGroups,
  buildSubitemSequence,
  buildSubitemTree,
  getGroupPresetForNewRow,
  getGroupValueForDrop,
  type SubitemSequenceItem,
} from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

export interface DbTableViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  searchActive?: boolean;
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  readOnlyMode?: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateRowIcon: (rowId: string, nextIcon: string) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRow: () => void;
  onAddRowWithPreset?: (preset: Record<string, DbPropValue>) => void;
  onDeleteRows: (rowIds: string[]) => void;
  onDuplicateRows?: (rowIds: string[]) => void;
  onReorderRows?: (
    draggedRowId: string,
    targetRowId: string,
    position: "before" | "after" | "into",
    groupPatch?: Record<string, DbPropValue>,
  ) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onMakeTopLevel?: (rowId: string) => void;
  onToggleSubOpen?: (rowId: string) => void;
  onBulkUpdateDoc?: (nextDoc: ModusDatabaseDoc) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onResizeColumn: (propId: string, width: number) => void;
  onUpdateView: (patch: Partial<DbView>) => void;
  onAddProperty: (type: DbPropType, name?: string) => void;
  onInsertPropertyRelative?: (
    anchorPropId: string,
    side: "left" | "right",
    type: DbPropType,
  ) => void;
  onReorderColumnTo?: (propId: string, targetPropId: string) => void;
  onUpdateProperty: (propId: string, patch: Partial<DbProperty>) => void;
  onRenameProperty?: (propId: string, nextName: string) => void;
  onDeleteProperty: (propId: string) => void;
  onEditProperty?: (propId: string) => void;
  onDuplicateProperty?: (propId: string) => void;
  onMoveProperty?: (propId: string, direction: "prev" | "next") => void;
  onManageProperties?: () => void;
  onOpenAddPropertySidebar?: () => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
  onClearFilters?: () => void;
}

const SELECT_COL_ID = "__select__";

export function DbTableView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  searchActive = false,
  formulaCache,
  externalDbs,
  vaultFiles,
  readOnlyMode = false,
  onUpdateValue,
  onUpdateRowIcon,
  onAddOption,
  onChangeOptionColor,
  onAddRow,
  onAddRowWithPreset,
  onDeleteRows,
  onDuplicateRows,
  onReorderRows,
  onAddSubitem,
  onMakeTopLevel,
  onToggleSubOpen,
  onBulkUpdateDoc,
  onOpenRow,
  onOpenVaultNote,
  onResizeColumn,
  onUpdateView,
  onAddProperty,
  onInsertPropertyRelative,
  onReorderColumnTo,
  onUpdateProperty,
  onRenameProperty,
  onDeleteProperty,
  onEditProperty,
  onDuplicateProperty,
  onMoveProperty,
  onManageProperties,
  onOpenAddPropertySidebar,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onClearFilters,
}: DbTableViewProps) {
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [tableNotice, setTableNotice] = React.useState("");
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [lastSelectedRowId, setLastSelectedRowId] = React.useState<string | null>(null);
  const [fitting, setFitting] = React.useState(false);
  const [addPropOpen, setAddPropOpen] = React.useState(false);
  const [dragColId, setDragColId] = React.useState<string | null>(null);
  const [dragRowId, setDragRowId] = React.useState<string | null>(null);
  const [cellRange, setCellRange] = React.useState<{
    aRow: number;
    aCol: number;
    bRow: number;
    bCol: number;
  } | null>(null);
  const [propDialog, setPropDialog] = React.useState<
    | { mode: "rename"; prop: DbProperty; value: string }
    | { mode: "formula"; prop: DbProperty; value: string }
    | null
  >(null);
  const propDialogInputId = React.useId();

  const visibleProps = React.useMemo(() => getVisibleProps(doc, view), [doc, view]);
  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const isGrouped = Boolean(view.group && doc.props.some((p) => p.id === view.group));
  const useTreeFlatMode =
    !isGrouped && Boolean(subTree) && view.subMode !== "flat" && view.subMode !== "parents";

  const persistedSizing = React.useMemo<ColumnSizingState>(() => {
    const sizing: ColumnSizingState = { [SELECT_COL_ID]: 42 };
    for (const prop of visibleProps) {
      sizing[prop.id] = view.widths[prop.id] ?? (prop.type === "title" ? 260 : 165);
    }
    return sizing;
  }, [view.widths, visibleProps]);

  const [liveSizing, setLiveSizing] = React.useState<ColumnSizingState | null>(null);
  const columnSizing = liveSizing ?? persistedSizing;

  const frozenOffsets = React.useMemo(() => {
    const map = new Map<string, number>();
    if (!view.freezeCol) return map;
    const freezeIdx = visibleProps.findIndex((p) => p.id === view.freezeCol);
    if (freezeIdx < 0) return map;
    let left = 42;
    for (let i = 0; i <= freezeIdx; i++) {
      const p = visibleProps[i];
      map.set(p.id, left);
      left += columnSizing[p.id] ?? (p.type === "title" ? 260 : 165);
    }
    return map;
  }, [columnSizing, view.freezeCol, visibleProps]);

  const toggleRowSelection = React.useCallback(
    (rowId: string, shiftKey: boolean) => {
      setRowSelection((prev) => {
        const next: RowSelectionState = { ...prev };
        if (shiftKey && lastSelectedRowId) {
          const idxA = rows.findIndex((r) => r.id === lastSelectedRowId);
          const idxB = rows.findIndex((r) => r.id === rowId);
          if (idxA >= 0 && idxB >= 0) {
            const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
            for (let i = start; i <= end; i++) {
              next[rows[i].id] = true;
            }
            return next;
          }
        }
        if (next[rowId]) delete next[rowId];
        else next[rowId] = true;
        return next;
      });
      setLastSelectedRowId(rowId);
    },
    [lastSelectedRowId, rows],
  );

  // Ordered sequence for grouped or sub-item views
  const groupProp = React.useMemo(
    () => (view.group ? (doc.props.find((p) => p.id === view.group) ?? null) : null),
    [doc.props, view.group],
  );
  const subGroupProp = React.useMemo(
    () => (view.subGroup ? (doc.props.find((p) => p.id === view.subGroup) ?? null) : null),
    [doc.props, view.subGroup],
  );

  const groupedBuckets = React.useMemo(() => {
    if (!groupProp) return [];
    const cfg = view.groupCfg ?? (view.groupByStatusGroup ? { by: "group" as const } : {});
    return buildDbGroups(doc, groupProp, cfg, rows, { formulaCache, externalDbs });
  }, [doc, externalDbs, formulaCache, groupProp, rows, view.groupByStatusGroup, view.groupCfg]);

  const flatSequence = React.useMemo<SubitemSequenceItem[]>(() => {
    if (groupProp) return [];
    return buildSubitemSequence(doc, view, rows, {
      allowGhostParents: true,
      includeAddRow: !readOnlyMode && Boolean(onAddSubitem),
      searchActive,
    });
  }, [doc, groupProp, onAddSubitem, readOnlyMode, rows, searchActive, view]);

  // Flat list of rendered rows (for cell range selection / clipboard)
  const displayedRowList = React.useMemo<DbRow[]>(() => {
    if (groupProp) {
      const collapsed = new Set(view.groupCfg?.collapsed ?? []);
      const out: DbRow[] = [];
      for (const g of groupedBuckets) {
        if (collapsed.has(g.key)) continue;
        for (const item of buildSubitemSequence(doc, view, g.rows, {
          allowGhostParents: false,
          includeAddRow: false,
          searchActive,
        })) {
          if (item.row) out.push(item.row);
        }
      }
      return out;
    }
    return flatSequence.map((s) => s.row).filter((r): r is DbRow => Boolean(r));
  }, [doc, flatSequence, groupProp, groupedBuckets, searchActive, view]);

  // Spreadsheet cell range clipboard handlers
  const normalizedCellBounds = React.useMemo(() => {
    if (!cellRange) return null;
    return {
      rMin: Math.min(cellRange.aRow, cellRange.bRow),
      rMax: Math.max(cellRange.aRow, cellRange.bRow),
      cMin: Math.min(cellRange.aCol, cellRange.bCol),
      cMax: Math.max(cellRange.aCol, cellRange.bCol),
    };
  }, [cellRange]);

  React.useEffect(() => {
    if (!normalizedCellBounds) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key === "Escape") {
        setCellRange(null);
        return;
      }
      const targetRows = displayedRowList.slice(
        normalizedCellBounds.rMin,
        normalizedCellBounds.rMax + 1,
      );
      const targetProps = visibleProps.slice(
        normalizedCellBounds.cMin,
        normalizedCellBounds.cMax + 1,
      );
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        const tsv = buildCellTsvFromRows(doc, targetRows, targetProps, externalDbs);
        void navigator.clipboard?.writeText(tsv);
      } else if (!readOnlyMode && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        for (const r of targetRows) {
          for (const p of targetProps) {
            if (!DB_READONLY_PROPS.has(p.type) && p.type !== "title") {
              onUpdateValue(r.id, p.id, "");
            }
          }
        }
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      if (readOnlyMode || !onBulkUpdateDoc) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      const text = e.clipboardData?.getData("text/plain");
      if (!text) return;
      e.preventDefault();
      const targetRows = displayedRowList.slice(
        normalizedCellBounds.rMin,
        normalizedCellBounds.rMax + 1,
      );
      const targetProps = visibleProps.slice(
        normalizedCellBounds.cMin,
        normalizedCellBounds.cMax + 1,
      );
      onBulkUpdateDoc(applyClipboardTsvToRows(doc, targetRows, targetProps, text));
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onPaste);
    };
  }, [
    displayedRowList,
    doc,
    externalDbs,
    normalizedCellBounds,
    onBulkUpdateDoc,
    onUpdateValue,
    readOnlyMode,
    visibleProps,
  ]);

  const columns = React.useMemo<ColumnDef<DbRow>[]>(() => {
    const selectCol: ColumnDef<DbRow> = {
      id: SELECT_COL_ID,
      size: 42,
      minSize: 42,
      maxSize: 42,
      enableResizing: false,
      header: ({ table }) => {
        const allSelected = table.getIsAllRowsSelected();
        const someSelected = table.getIsSomeRowsSelected();
        return (
          <input
            type="checkbox"
            aria-label="Select all rows"
            ref={(el) => {
              if (el) el.indeterminate = someSelected && !allSelected;
            }}
            checked={allSelected}
            onChange={table.getToggleAllRowsSelectedHandler()}
            className="size-3.5 cursor-pointer rounded accent-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          />
        );
      },
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={`Select ${row.original.title || "row"}`}
          checked={row.getIsSelected()}
          onChange={() => toggleRowSelection(row.original.id, false)}
          onClick={(e) => {
            if (e.shiftKey) {
              e.preventDefault();
              toggleRowSelection(row.original.id, true);
            }
          }}
          className="size-3.5 cursor-pointer rounded accent-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
        />
      ),
    };

    const propCols: ColumnDef<DbRow>[] = visibleProps.map((prop) => ({
      id: prop.id,
      size: view.widths[prop.id] ?? (prop.type === "title" ? 260 : 165),
      minSize: 80,
      maxSize: 720,
      enableResizing: true,
      meta: { prop },
      header: () => {
        const isWrapped = view.wrapCols?.includes(prop.id);
        const activeSort = view.sorts.find((s) => s.prop === prop.id);
        const isFrozenCol = view.freezeCol === prop.id;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded py-0.5 text-left hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple">
              <DbPropTypeIcon
                type={prop.type}
                className="size-3.5 shrink-0 text-muted-foreground/80"
              />
              <span className="truncate font-medium">{prop.name}</span>
              {activeSort && (
                <PikaIcon
                  icon={activeSort.desc ? ChevronDownIcon : ChevronUpIcon}
                  className="size-3 shrink-0 text-brand-purple"
                  aria-hidden="true"
                />
              )}
              {isFrozenCol && (
                <PikaIcon
                  icon={PinIcon}
                  className="size-2.5 shrink-0 text-brand-purple/80"
                  aria-hidden="true"
                />
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              {onEditProperty && (
                <DropdownMenuItem onClick={() => onEditProperty(prop.id)}>
                  Edit property
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => {
                  if (onEditProperty) onEditProperty(prop.id);
                  else setPropDialog({ mode: "rename", prop, value: prop.name });
                }}
              >
                Rename property
              </DropdownMenuItem>
              {prop.type === "formula" && (
                <DropdownMenuItem
                  onClick={() => {
                    if (onEditProperty) onEditProperty(prop.id);
                    else setPropDialog({ mode: "formula", prop, value: prop.expr ?? "" });
                  }}
                >
                  Edit formula
                </DropdownMenuItem>
              )}
              {!readOnlyMode && onInsertPropertyRelative && (
                <>
                  {prop.type !== "title" && (
                    <DropdownMenuItem
                      onClick={() => onInsertPropertyRelative(prop.id, "left", "text")}
                    >
                      Insert left
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => onInsertPropertyRelative(prop.id, "right", "text")}
                  >
                    Insert right
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  onUpdateView({
                    sorts: [
                      { prop: prop.id, desc: false },
                      ...view.sorts.filter((s) => s.prop !== prop.id),
                    ],
                  })
                }
              >
                Sort ascending
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  onUpdateView({
                    sorts: [
                      { prop: prop.id, desc: true },
                      ...view.sorts.filter((s) => s.prop !== prop.id),
                    ],
                  })
                }
              >
                Sort descending
              </DropdownMenuItem>
              {activeSort && (
                <DropdownMenuItem
                  onClick={() =>
                    onUpdateView({
                      sorts: view.sorts.filter((s) => s.prop !== prop.id),
                    })
                  }
                >
                  Clear column sort
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() =>
                  onUpdateView({
                    group: view.group === prop.id ? undefined : prop.id,
                  })
                }
              >
                {view.group === prop.id ? "Ungroup rows" : "Group by column"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  onUpdateView({
                    freezeCol: view.freezeCol === prop.id ? undefined : prop.id,
                  })
                }
              >
                {view.freezeCol === prop.id ? "Unfreeze column" : "Freeze up to column"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  const prev = view.wrapCols ?? [];
                  onUpdateView({
                    wrapCols: isWrapped ? prev.filter((id) => id !== prop.id) : [...prev, prop.id],
                  });
                }}
              >
                {isWrapped ? "Unwrap text" : "Wrap text"}
              </DropdownMenuItem>
              {prop.type !== "title" && !readOnlyMode && (
                <>
                  {onMoveProperty && (
                    <>
                      <DropdownMenuItem
                        disabled={visibleProps.findIndex((p) => p.id === prop.id) <= 1}
                        onClick={() => onMoveProperty(prop.id, "prev")}
                      >
                        Move left
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={
                          visibleProps.findIndex((p) => p.id === prop.id) >= visibleProps.length - 1
                        }
                        onClick={() => onMoveProperty(prop.id, "next")}
                      >
                        Move right
                      </DropdownMenuItem>
                    </>
                  )}
                  {onDuplicateProperty && (
                    <DropdownMenuItem onClick={() => onDuplicateProperty(prop.id)}>
                      Duplicate property
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() =>
                      onUpdateView({
                        hidden: Array.from(new Set([...view.hidden, prop.id])),
                      })
                    }
                  >
                    Hide in view
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onDeleteProperty(prop.id)}>
                    Delete property
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
      cell: ({ row }) => (
        <DbCellValue
          doc={doc}
          row={row.original}
          prop={prop}
          formulaCache={formulaCache}
          externalDbs={externalDbs}
          vaultFiles={vaultFiles}
          readOnlyMode={readOnlyMode}
          onUpdateValue={onUpdateValue}
          onUpdateRowIcon={onUpdateRowIcon}
          onAddOption={onAddOption}
          onChangeOptionColor={onChangeOptionColor}
          onOpenRow={onOpenRow}
          onOpenVaultNote={onOpenVaultNote}
          onExecuteButton={onExecuteButton}
          onUpdatePeople={onUpdatePeople}
          onCreateLinkedRow={onCreateLinkedRow}
        />
      ),
    }));

    return [selectCol, ...propCols];
  }, [
    doc,
    externalDbs,
    formulaCache,
    onAddOption,
    onChangeOptionColor,
    onCreateLinkedRow,
    onDeleteProperty,
    onDuplicateProperty,
    onEditProperty,
    onExecuteButton,
    onInsertPropertyRelative,
    onMoveProperty,
    onOpenRow,
    onOpenVaultNote,
    onUpdatePeople,
    onUpdateRowIcon,
    onUpdateValue,
    onUpdateView,
    readOnlyMode,
    toggleRowSelection,
    vaultFiles,
    view.freezeCol,
    view.group,
    view.hidden,
    view.sorts,
    view.widths,
    view.wrapCols,
    visibleProps,
  ]);

  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    enableRowSelection: true,
    columnResizeMode: "onChange",
    state: { rowSelection, columnSizing },
    onRowSelectionChange: setRowSelection,
    onColumnSizingChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnSizing) : updater;
      setLiveSizing(next);
    },
  });

  const tableRows = table.getRowModel().rows;
  const useVirtualizedFlat = !isGrouped && !useTreeFlatMode;

  const rowVirtualizer = useVirtualizer({
    count: useVirtualizedFlat ? tableRows.length : 0,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 38,
    overscan: 10,
  });

  const startResize = (e: React.PointerEvent, prop: DbProperty, headerWidth: number) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    let nextW = headerWidth;

    const onMove = (ev: PointerEvent) => {
      nextW = Math.max(80, Math.min(720, Math.round(headerWidth + ev.clientX - x0)));
      setLiveSizing({ ...columnSizing, [prop.id]: nextW });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setLiveSizing(null);
      if (Math.abs(nextW - headerWidth) >= 2) {
        onResizeColumn(prop.id, nextW);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const autoFitColumn = (prop: DbProperty) => {
    const root = scrollContainerRef.current;
    if (!root) return;
    setFitting(true);
    window.requestAnimationFrame(() => {
      const cells = Array.from(
        root.querySelectorAll<HTMLElement>(`[data-db-col="${CSS.escape(prop.id)}"]`),
      );
      const orig = cells.map((c) => c.style.width);
      for (const c of cells) {
        c.style.width = "max-content";
        c.style.minWidth = "max-content";
      }
      const maxNeed = cells.reduce(
        (acc, c) => Math.max(acc, Math.ceil(c.getBoundingClientRect().width) + 14),
        90,
      );
      cells.forEach((c, idx) => {
        c.style.width = orig[idx];
        c.style.minWidth = orig[idx];
      });
      setFitting(false);
      onResizeColumn(prop.id, Math.max(90, Math.min(640, maxNeed)));
    });
  };

  const selectedIds = React.useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );

  // Table accessibility: Shift+Wheel horizontal scroll + Up/Down row traversal + Escape/Delete/Mod+A
  React.useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey && e.deltaY !== 0 && el.scrollWidth > el.clientWidth) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const inEditable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;
      const inCheckbox = target instanceof HTMLInputElement && target.type === "checkbox";

      if (e.key === "Escape" && (selectedIds.length > 0 || cellRange)) {
        setRowSelection({});
        setCellRange(null);
        setTableNotice("Cleared table selection");
        return;
      }

      if (inEditable && !inCheckbox) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        const all: RowSelectionState = {};
        for (const r of rows) all[r.id] = true;
        setRowSelection(all);
        setTableNotice(`Selected all ${rows.length} rows`);
        return;
      }

      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedIds.length > 0 &&
        !readOnlyMode
      ) {
        e.preventDefault();
        const count = selectedIds.length;
        onDeleteRows(selectedIds);
        setRowSelection({});
        setTableNotice(`Deleted ${count} selected ${count === 1 ? "row" : "rows"}`);
        return;
      }

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const currentRow = target.closest<HTMLElement>("[data-db-row-id]");
        const currentCell = target.closest<HTMLElement>("[data-db-col]");
        if (!currentRow) return;
        const allRows = Array.from(el.querySelectorAll<HTMLElement>("[data-db-row-id]"));
        const idx = allRows.indexOf(currentRow);
        if (idx < 0) return;
        const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
        const nextRow = allRows[nextIdx];
        if (!nextRow) return;
        e.preventDefault();
        const colId = currentCell?.dataset.dbCol;
        const colContainer = colId
          ? nextRow.querySelector<HTMLElement>(`[data-db-col="${CSS.escape(colId)}"]`)
          : null;
        const focusTarget = (colContainer ?? nextRow).querySelector<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), a[href], [tabindex='0']",
        );
        focusTarget?.focus();
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("keydown", onKeyDown);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("keydown", onKeyDown);
    };
  }, [cellRange, onDeleteRows, readOnlyMode, rows, selectedIds]);

  const toggleGroupFold = (groupKey: string) => {
    const cur = new Set(view.groupCfg?.collapsed ?? []);
    if (cur.has(groupKey)) cur.delete(groupKey);
    else cur.add(groupKey);
    onUpdateView({
      groupCfg: {
        ...view.groupCfg,
        collapsed: Array.from(cur),
      },
    });
  };

  const renderStandardRow = (
    rowObj: DbRow,
    seqItem?: SubitemSequenceItem,
    groupDropPatch?: Record<string, DbPropValue>,
    style?: React.CSSProperties,
    refFn?: (el: HTMLDivElement | null) => void,
    dataIndex?: number,
  ) => {
    const isSelected = Boolean(rowSelection[rowObj.id]);
    const rowDisplayIdx = displayedRowList.findIndex((r) => r.id === rowObj.id);
    const depth = seqItem?.depth ?? 0;
    const isGhost = seqItem?.ghost ?? false;

    return (
      <div
        key={rowObj.id}
        ref={refFn}
        data-index={dataIndex}
        data-db-row-id={rowObj.id}
        draggable={!readOnlyMode && Boolean(onReorderRows)}
        onDragStart={(e) => {
          setDragRowId(rowObj.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          if (dragRowId && dragRowId !== rowObj.id) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!dragRowId || dragRowId === rowObj.id || !onReorderRows) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const frac = (e.clientY - rect.top) / rect.height;
          const pos =
            subTree && frac >= 0.28 && frac <= 0.72 ? "into" : frac < 0.5 ? "before" : "after";
          onReorderRows(dragRowId, rowObj.id, pos, groupDropPatch);
          setDragRowId(null);
        }}
        style={style}
        className={`group flex border-b border-border/50 transition-colors hover:bg-surface/65 ${
          isSelected ? "bg-brand-purple-soft/60" : ""
        } ${isGhost ? "opacity-60" : ""}`}
      >
        <div
          style={{ width: "42px", minWidth: "42px", left: 0 }}
          className="sticky z-10 flex min-h-9.5 shrink-0 items-center justify-center border-r border-border/50 bg-card shadow-[2px_0_8px_-2px_oklch(0.15_0.005_280/0.06)] group-hover:bg-surface dark:shadow-[2px_0_10px_-2px_oklch(0_0_0/0.35)]"
        >
          <input
            type="checkbox"
            aria-label={`Select ${rowObj.title || "row"}`}
            checked={isSelected}
            onChange={() => toggleRowSelection(rowObj.id, false)}
            onClick={(e) => {
              if (e.shiftKey) {
                e.preventDefault();
                toggleRowSelection(rowObj.id, true);
              }
            }}
            className="size-3.5 cursor-pointer rounded accent-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          />
        </div>

        {visibleProps.map((prop, colIdx) => {
          const width = columnSizing[prop.id] ?? (prop.type === "title" ? 260 : 165);
          const freezeLeft = frozenOffsets.get(prop.id);
          const isFrozen = freezeLeft !== undefined;
          const isWrapped = view.wrapCols?.includes(prop.id);
          const inCellRange =
            normalizedCellBounds &&
            rowDisplayIdx >= normalizedCellBounds.rMin &&
            rowDisplayIdx <= normalizedCellBounds.rMax &&
            colIdx >= normalizedCellBounds.cMin &&
            colIdx <= normalizedCellBounds.cMax;

          return (
            <div
              key={prop.id}
              data-db-col={prop.id}
              onClick={(e) => {
                if (e.shiftKey && rowDisplayIdx >= 0) {
                  e.stopPropagation();
                  setCellRange((prev) =>
                    prev
                      ? { ...prev, bRow: rowDisplayIdx, bCol: colIdx }
                      : { aRow: rowDisplayIdx, aCol: colIdx, bRow: rowDisplayIdx, bCol: colIdx },
                  );
                } else if (e.altKey && rowDisplayIdx >= 0) {
                  setCellRange({
                    aRow: rowDisplayIdx,
                    aCol: colIdx,
                    bRow: rowDisplayIdx,
                    bCol: colIdx,
                  });
                }
              }}
              style={{
                width: `${width}px`,
                minWidth: `${width}px`,
                ...(isFrozen ? { left: `${freezeLeft}px` } : {}),
              }}
              className={`flex min-h-9.5 shrink-0 items-center border-r border-border/50 px-2 py-1 ${
                isWrapped ? "whitespace-normal" : "overflow-hidden"
              } ${
                isFrozen
                  ? "sticky z-10 bg-card shadow-[2px_0_8px_-2px_oklch(0.15_0.005_280/0.06)] group-hover:bg-surface dark:shadow-[2px_0_10px_-2px_oklch(0_0_0/0.35)]"
                  : ""
              } ${prop && DB_READONLY_PROPS.has(prop.type) ? "bg-surface/25" : ""} ${
                inCellRange ? "ring-1 ring-inset ring-brand-purple bg-brand-purple-soft/35" : ""
              }`}
            >
              {prop.type === "title" && subTree && !isGrouped && (
                <span
                  className="flex shrink-0 items-center"
                  style={{ paddingLeft: `${depth * 16}px` }}
                >
                  {seqItem &&
                  (seqItem.kidsCount > 0 || (onToggleSubOpen && !readOnlyMode && !isGhost)) ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSubOpen?.(rowObj.id);
                      }}
                      aria-label={seqItem.open ? "Collapse sub-items" : "Expand sub-items"}
                      className={`mr-1 inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground ${
                        seqItem.kidsCount === 0 ? "opacity-0 group-hover:opacity-70" : ""
                      }`}
                    >
                      <PikaIcon
                        icon={seqItem.open ? ChevronDownIcon : ChevronRightIcon}
                        className="size-3"
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <span className="mr-1 inline-block size-5 shrink-0" />
                  )}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <DbCellValue
                  doc={doc}
                  row={rowObj}
                  prop={prop}
                  formulaCache={formulaCache}
                  externalDbs={externalDbs}
                  vaultFiles={vaultFiles}
                  readOnlyMode={readOnlyMode}
                  onUpdateValue={onUpdateValue}
                  onUpdateRowIcon={onUpdateRowIcon}
                  onAddOption={onAddOption}
                  onChangeOptionColor={onChangeOptionColor}
                  onOpenRow={onOpenRow}
                  onOpenVaultNote={onOpenVaultNote}
                  onExecuteButton={onExecuteButton}
                  onUpdatePeople={onUpdatePeople}
                  onCreateLinkedRow={onCreateLinkedRow}
                />
              </div>

              {prop.type === "title" && (
                <div className="ml-1 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
                  <DbRowActionsMenu
                    row={rowObj}
                    doc={doc}
                    readOnlyMode={readOnlyMode}
                    onOpenRow={onOpenRow}
                    onDuplicateRow={onDuplicateRows ? (id) => onDuplicateRows([id]) : undefined}
                    onAddSubitem={onAddSubitem}
                    onMakeTopLevel={onMakeTopLevel}
                    onDeleteRow={(id) => onDeleteRows([id])}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderCalcFooterRow = (scopeRows: DbRow[], interactive = true) => (
    <div className="group/calc flex bg-surface text-[11px] text-muted-foreground">
      <div className="sticky left-0 z-20 w-[42px] shrink-0 border-r border-border/50 bg-surface" />
      {visibleProps.map((prop) => {
        const w = columnSizing[prop.id] ?? (prop.type === "title" ? 260 : 165);
        const fn = view.calc?.[prop.id];
        const calcs = getAvailableCalcsForProp(prop, doc, formulaCache, externalDbs);
        const value = fn
          ? computeColumnCalc(doc, prop, scopeRows, fn, formulaCache, externalDbs)
          : null;
        const freezeLeft = frozenOffsets.get(prop.id);
        const isFrozen = freezeLeft !== undefined;
        return (
          <div
            key={prop.id}
            data-db-col={prop.id}
            style={{
              width: `${w}px`,
              minWidth: `${w}px`,
              ...(isFrozen ? { left: `${freezeLeft}px` } : {}),
            }}
            className={`flex h-8 shrink-0 items-center justify-end border-r border-border/50 px-2.5 ${
              isFrozen ? "sticky z-20 bg-surface" : ""
            }`}
          >
            {interactive && calcs.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition-opacity hover:bg-muted/70 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple ${
                    fn
                      ? "opacity-100"
                      : "opacity-0 group-hover/calc:opacity-100 group-focus-within/calc:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-80"
                  }`}
                >
                  {fn ? (
                    <span className="tabular-nums">
                      <span className="text-muted-foreground/80">{fn.replace(/_/g, " ")} </span>
                      <strong className="font-semibold text-foreground">{value}</strong>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-muted-foreground/75">
                      <span>Calculate</span>
                      <PikaIcon icon={ChevronDownIcon} className="size-3" aria-hidden="true" />
                    </span>
                  )}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem
                    onClick={() => {
                      const nextCalc = { ...view.calc };
                      delete nextCalc[prop.id];
                      onUpdateView({ calc: nextCalc });
                    }}
                  >
                    None
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {calcs.map((item) => (
                    <DropdownMenuItem
                      key={item.fn}
                      onClick={() =>
                        onUpdateView({
                          calc: { ...view.calc, [prop.id]: item.fn as DbCalcFn },
                        })
                      }
                    >
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              fn && (
                <span className="tabular-nums">
                  <span className="text-muted-foreground/80">{fn.replace(/_/g, " ")} </span>
                  <strong className="font-semibold text-foreground">{value}</strong>
                </span>
              )
            )}
          </div>
        );
      })}
    </div>
  );

  const virtualItems = rowVirtualizer.getVirtualItems();
  const totalHeight = rowVirtualizer.getTotalSize();

  return (
    <div className="flex flex-col gap-2">
      <div className="sr-only" aria-live="polite">
        {tableNotice}
      </div>
      {(selectedIds.length > 0 || normalizedCellBounds) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-purple/30 bg-brand-purple-soft px-3 py-1.5 text-xs">
          {selectedIds.length > 0 ? (
            <>
              <span className="font-medium text-foreground">
                {selectedIds.length} {selectedIds.length === 1 ? "row" : "rows"} selected
              </span>
              <div className="flex items-center gap-2">
                {!readOnlyMode && onDuplicateRows && (
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicateRows(selectedIds);
                      setRowSelection({});
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-foreground hover:bg-surface"
                  >
                    <PikaIcon icon={CopyIcon} className="size-3.5" aria-hidden="true" />
                    <span>Duplicate</span>
                  </button>
                )}
                {!readOnlyMode && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteRows(selectedIds);
                      setRowSelection({});
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-destructive/30 bg-background px-2 py-1 text-destructive hover:bg-destructive/10"
                  >
                    <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
                    <span>Delete selected</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRowSelection({})}
                  className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            </>
          ) : (
            normalizedCellBounds && (
              <>
                <span className="font-medium text-foreground">
                  {(normalizedCellBounds.rMax - normalizedCellBounds.rMin + 1) *
                    (normalizedCellBounds.cMax - normalizedCellBounds.cMin + 1)}{" "}
                  cells selected (Ctrl+C copy · Ctrl+V paste · Del clear)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const tsv = buildCellTsvFromRows(
                        doc,
                        displayedRowList.slice(
                          normalizedCellBounds.rMin,
                          normalizedCellBounds.rMax + 1,
                        ),
                        visibleProps.slice(
                          normalizedCellBounds.cMin,
                          normalizedCellBounds.cMax + 1,
                        ),
                        externalDbs,
                      );
                      void navigator.clipboard?.writeText(tsv);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-foreground hover:bg-surface"
                  >
                    Copy TSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setCellRange(null)}
                    className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
              </>
            )
          )}
        </div>
      )}

      <div
        ref={scrollContainerRef}
        tabIndex={0}
        role="grid"
        aria-label={`${doc.title} table`}
        className={`relative max-h-[calc(100vh-17rem)] w-full overflow-auto rounded-xl border border-border/80 bg-card focus-visible:outline-2 focus-visible:outline-brand-purple ${
          fitting ? "modus-db-fitting" : ""
        }`}
      >
        <div className="inline-block min-w-full align-top">
          {/* Header Row */}
          {table.getHeaderGroups().map((headerGroup) => (
            <div
              key={headerGroup.id}
              className="sticky top-0 z-20 flex border-b border-border/80 bg-surface text-xs font-medium text-muted-foreground"
            >
              {headerGroup.headers.map((header) => {
                const isSelect = header.column.id === SELECT_COL_ID;
                const prop = (header.column.columnDef.meta as { prop?: DbProperty } | undefined)
                  ?.prop;
                const width = header.getSize();
                const freezeLeft = prop ? frozenOffsets.get(prop.id) : undefined;
                const isFrozen = isSelect || freezeLeft !== undefined;
                const headerSort = prop ? view.sorts.find((s) => s.prop === prop.id) : undefined;

                return (
                  <div
                    key={header.id}
                    role="columnheader"
                    aria-sort={
                      headerSort ? (headerSort.desc ? "descending" : "ascending") : undefined
                    }
                    data-db-col={header.column.id}
                    draggable={
                      !readOnlyMode && Boolean(prop && prop.type !== "title" && onReorderColumnTo)
                    }
                    onDragStart={(e) => {
                      if (!prop || prop.type === "title") return;
                      setDragColId(prop.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(e) => {
                      if (dragColId && prop && prop.id !== dragColId) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!dragColId || !prop || prop.id === dragColId || !onReorderColumnTo)
                        return;
                      e.preventDefault();
                      onReorderColumnTo(dragColId, prop.id);
                      setDragColId(null);
                    }}
                    style={{
                      width: `${width}px`,
                      minWidth: `${width}px`,
                      ...(isSelect ? { left: 0 } : isFrozen ? { left: `${freezeLeft}px` } : {}),
                    }}
                    className={`group/th relative flex h-9 shrink-0 items-center border-r border-border/60 select-none ${
                      isSelect ? "justify-center" : "justify-between px-2.5"
                    } ${
                      isFrozen
                        ? "sticky z-30 bg-surface shadow-[2px_0_8px_-2px_oklch(0.15_0.005_280/0.09)] dark:shadow-[2px_0_10px_-2px_oklch(0_0_0/0.45)]"
                        : ""
                    }`}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {prop && (
                      <button
                        type="button"
                        aria-label={`Resize ${prop.name} column (current ${width}px). Use Arrow Left and Right to resize.`}
                        title="Drag to resize · Double-click to auto-fit · Use ←/→ keys"
                        onPointerDown={(e) => startResize(e, prop, width)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          autoFitColumn(prop);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                            e.preventDefault();
                            e.stopPropagation();
                            const step = (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 48 : 16);
                            const nextW = Math.max(80, Math.min(720, width + step));
                            onResizeColumn(prop.id, nextW);
                            setTableNotice(`Resized ${prop.name} column to ${nextW} pixels`);
                          }
                        }}
                        className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize border-0 bg-transparent p-0 opacity-0 transition-opacity group-hover/th:opacity-100 hover:bg-brand-purple/60 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple"
                      />
                    )}
                  </div>
                );
              })}

              {!readOnlyMode &&
                (onOpenAddPropertySidebar ? (
                  <button
                    type="button"
                    aria-label="Add property column"
                    title="Add property"
                    onClick={onOpenAddPropertySidebar}
                    className="flex h-9 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted/70 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <Popover open={addPropOpen} onOpenChange={setAddPropOpen}>
                    <PopoverTrigger
                      aria-label="Add property column"
                      title="Add property"
                      className="flex h-9 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted/70 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                    >
                      <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-64 space-y-2.5 p-3">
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
                ))}
            </div>
          ))}

          {/* Body */}
          {rows.length === 0 ? (
            <DbEmptyState
              hasActiveFilter={hasActiveFilter}
              itemLabel="row"
              onAddRow={readOnlyMode ? undefined : onAddRow}
              onClearFilters={onClearFilters}
            />
          ) : groupProp ? (
            <div className="divide-y divide-border/70">
              {groupedBuckets.map((g) => {
                const folded = (view.groupCfg?.collapsed ?? []).includes(g.key);
                const dummy: DbRow = {
                  id: "__g__",
                  title: "",
                  props: {},
                  body: "",
                  createdAt: "",
                  updatedAt: "",
                };
                const presetVal = getGroupValueForDrop(
                  doc,
                  dummy,
                  groupProp,
                  view.groupCfg ?? {},
                  g.key,
                  undefined,
                  externalDbs,
                );
                const groupPatch =
                  presetVal !== undefined && groupProp.type !== "title"
                    ? { [groupProp.id]: presetVal }
                    : undefined;

                return (
                  <div key={g.key || "__empty__"} className="bg-card">
                    <div className="sticky left-0 flex items-center justify-between gap-2 border-b border-border/50 bg-surface/55 px-3 py-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleGroupFold(g.key)}
                          aria-expanded={!folded}
                          className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground"
                        >
                          <PikaIcon
                            icon={folded ? ChevronRightIcon : ChevronDownIcon}
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </button>
                        {g.option ? (
                          <DbOptionPill option={g.option} isStatus={groupProp.type === "status"} />
                        ) : (
                          <span
                            className={`font-semibold ${g.empty ? "text-muted-foreground" : "text-foreground"}`}
                          >
                            {g.label}
                          </span>
                        )}
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                          {g.rows.length}
                        </span>
                      </div>
                      {!readOnlyMode && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onAddRowWithPreset) {
                              onAddRowWithPreset(
                                getGroupPresetForNewRow(doc, view, g.key, undefined, externalDbs),
                              );
                            } else {
                              onAddRow();
                            }
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-surface hover:text-brand-purple"
                        >
                          <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                          <span>New</span>
                        </button>
                      )}
                    </div>

                    {!folded && (
                      <>
                        {subGroupProp
                          ? buildDbGroups(doc, subGroupProp, view.subGroupCfg ?? {}, g.rows, {
                              formulaCache,
                              externalDbs,
                            }).map((sg) => (
                              <div key={`${g.key}:${sg.key}`} className="border-t border-border/40">
                                <div className="flex items-center gap-2 bg-surface/30 px-6 py-1 text-[11px] text-muted-foreground">
                                  {sg.option ? (
                                    <DbOptionPill
                                      option={sg.option}
                                      isStatus={subGroupProp.type === "status"}
                                    />
                                  ) : (
                                    <span className="font-medium text-foreground">{sg.label}</span>
                                  )}
                                  <span className="tabular-nums">({sg.rows.length})</span>
                                </div>
                                {sg.rows.map((r) => renderStandardRow(r, undefined, groupPatch))}
                              </div>
                            ))
                          : g.rows.map((r) => renderStandardRow(r, undefined, groupPatch))}
                        {Object.keys(view.calc ?? {}).length > 0 &&
                          renderCalcFooterRow(g.rows, false)}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ) : useTreeFlatMode ? (
            <div>
              {flatSequence.map((item) => {
                if (item.type === "add" && item.parentId && onAddSubitem) {
                  return (
                    <button
                      key={`add-sub-${item.parentId}`}
                      type="button"
                      onClick={() => onAddSubitem(item.parentId!)}
                      style={{ paddingLeft: `${42 + item.depth * 16 + 24}px` }}
                      className="flex h-8 w-full cursor-pointer items-center gap-1.5 border-b border-border/50 text-left text-[11px] font-medium text-muted-foreground hover:bg-surface/65 hover:text-brand-purple"
                    >
                      <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                      <span>New sub-item</span>
                    </button>
                  );
                }
                return item.row ? renderStandardRow(item.row, item) : null;
              })}
            </div>
          ) : (
            <div style={{ height: `${totalHeight}px`, position: "relative" }}>
              {virtualItems.map((virtualRow) => {
                const row = tableRows[virtualRow.index];
                if (!row) return null;
                return renderStandardRow(
                  row.original,
                  undefined,
                  undefined,
                  {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${virtualRow.start}px)`,
                  },
                  rowVirtualizer.measureElement,
                  virtualRow.index,
                );
              })}
            </div>
          )}

          {/* Add Row Trigger */}
          {!readOnlyMode && (
            <button
              type="button"
              onClick={onAddRow}
              className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-b border-border/50 px-3 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              <span>New row</span>
            </button>
          )}

          {/* Global Column Calculations Footer */}
          <div className="sticky bottom-0 z-10 border-t border-border/60">
            {renderCalcFooterRow(rows, !readOnlyMode)}
          </div>
        </div>
      </div>

      {/* Rename Property / Edit Formula Modal */}
      <Dialog
        open={propDialog !== null}
        onOpenChange={(open) => {
          if (!open) setPropDialog(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          {propDialog && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (propDialog.mode === "rename") {
                  const trimmed = propDialog.value.trim();
                  if (trimmed) {
                    if (onRenameProperty) onRenameProperty(propDialog.prop.id, trimmed);
                    else onUpdateProperty(propDialog.prop.id, { name: trimmed });
                  }
                } else {
                  onUpdateProperty(propDialog.prop.id, { expr: propDialog.value });
                }
                setPropDialog(null);
              }}
              className="flex flex-col gap-4"
            >
              <DialogHeader>
                <DialogTitle>
                  {propDialog.mode === "rename"
                    ? "Rename property"
                    : `Edit formula — ${propDialog.prop.name}`}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {propDialog.mode === "rename"
                    ? "Update the display name (automatically updates formulas)."
                    : 'Reference properties with prop("Name"), arithmetic, or ifs(...) expressions.'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <label htmlFor={propDialogInputId} className="text-xs font-medium text-foreground">
                  {propDialog.mode === "rename" ? "Property name" : "Formula expression"}
                </label>
                {propDialog.mode === "formula" ? (
                  <textarea
                    id={propDialogInputId}
                    rows={3}
                    value={propDialog.value}
                    onChange={(e) =>
                      setPropDialog((prev) => (prev ? { ...prev, value: e.target.value } : prev))
                    }
                    placeholder='prop("Estimate") * 2'
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                ) : (
                  <Input
                    id={propDialogInputId}
                    value={propDialog.value}
                    onChange={(e) =>
                      setPropDialog((prev) => (prev ? { ...prev, value: e.target.value } : prev))
                    }
                    placeholder="Property name"
                    className="text-sm"
                  />
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPropDialog(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-brand-purple text-brand-purple-foreground hover:bg-brand-purple/90"
                >
                  Save
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
