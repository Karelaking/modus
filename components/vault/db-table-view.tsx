"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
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
import { DbCellValue, DbEmptyState, DbPropTypeIcon } from "@/components/vault/db-cell-renderer";
import {
  computeColumnCalc,
  DB_PROP_LABELS,
  DB_READONLY_PROPS,
  type DbCalcFn,
  type DbOptionColor,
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
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

export interface DbTableViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateRowIcon: (rowId: string, nextIcon: string) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRow: () => void;
  onDeleteRows: (rowIds: string[]) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onResizeColumn: (propId: string, width: number) => void;
  onUpdateView: (patch: Partial<DbView>) => void;
  onAddProperty: (type: DbPropType) => void;
  onUpdateProperty: (propId: string, patch: Partial<DbProperty>) => void;
  onDeleteProperty: (propId: string) => void;
  onClearFilters?: () => void;
}

const SELECT_COL_ID = "__select__";

export function DbTableView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onUpdateRowIcon,
  onAddOption,
  onChangeOptionColor,
  onAddRow,
  onDeleteRows,
  onOpenRow,
  onOpenVaultNote,
  onResizeColumn,
  onUpdateView,
  onAddProperty,
  onUpdateProperty,
  onDeleteProperty,
  onClearFilters,
}: DbTableViewProps) {
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [lastSelectedRowId, setLastSelectedRowId] = React.useState<string | null>(null);
  const [fitting, setFitting] = React.useState(false);
  const [propDialog, setPropDialog] = React.useState<
    | { mode: "rename"; prop: DbProperty; value: string }
    | { mode: "formula"; prop: DbProperty; value: string }
    | null
  >(null);
  const propDialogInputId = React.useId();

  const visibleProps = React.useMemo(() => getVisibleProps(doc, view), [doc, view]);

  // Keep TanStack column sizing synchronized with persisted view.widths while allowing fluid live drag
  const persistedSizing = React.useMemo<ColumnSizingState>(() => {
    const sizing: ColumnSizingState = { [SELECT_COL_ID]: 36 };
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
    let left = 36;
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

  const columns = React.useMemo<ColumnDef<DbRow>[]>(() => {
    const selectCol: ColumnDef<DbRow> = {
      id: SELECT_COL_ID,
      size: 36,
      minSize: 36,
      maxSize: 36,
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
              <DropdownMenuItem
                onClick={() => setPropDialog({ mode: "rename", prop, value: prop.name })}
              >
                Rename property
              </DropdownMenuItem>
              {prop.type === "formula" && (
                <DropdownMenuItem
                  onClick={() => setPropDialog({ mode: "formula", prop, value: prop.expr ?? "" })}
                >
                  Edit formula
                </DropdownMenuItem>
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
              {prop.type !== "title" && (
                <>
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
          vaultFiles={vaultFiles}
          onUpdateValue={onUpdateValue}
          onUpdateRowIcon={onUpdateRowIcon}
          onAddOption={onAddOption}
          onChangeOptionColor={onChangeOptionColor}
          onOpenRow={onOpenRow}
          onOpenVaultNote={onOpenVaultNote}
        />
      ),
    }));

    return [selectCol, ...propCols];
  }, [
    doc,
    formulaCache,
    onAddOption,
    onChangeOptionColor,
    onDeleteProperty,
    onOpenRow,
    onOpenVaultNote,
    onUpdateRowIcon,
    onUpdateValue,
    onUpdateView,
    toggleRowSelection,
    vaultFiles,
    view.freezeCol,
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
    state: {
      rowSelection,
      columnSizing,
    },
    onRowSelectionChange: setRowSelection,
    onColumnSizingChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnSizing) : updater;
      setLiveSizing(next);
    },
  });

  const tableRows = table.getRowModel().rows;

  const rowVirtualizer = useVirtualizer({
    count: tableRows.length,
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

  const virtualItems = rowVirtualizer.getVirtualItems();
  const totalHeight = rowVirtualizer.getTotalSize();

  return (
    <div className="flex flex-col gap-2">
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-purple/30 bg-brand-purple-soft px-3 py-1.5 text-xs">
          <span className="font-medium text-foreground">
            {selectedIds.length} {selectedIds.length === 1 ? "row" : "rows"} selected
          </span>
          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={() => setRowSelection({})}
              className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        role="grid"
        aria-label={`${doc.title} table`}
        className={`relative max-h-[calc(100vh-17rem)] w-full overflow-auto rounded-xl border border-border/80 bg-card ${
          fitting ? "modus-db-fitting" : ""
        }`}
      >
        <div className="inline-block min-w-full align-top">
          {/* Header Row (TanStack Table) */}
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

                return (
                  <div
                    key={header.id}
                    data-db-col={header.column.id}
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
                        aria-label={`Resize ${prop.name} column`}
                        title="Drag to resize · Double-click to auto-fit"
                        onPointerDown={(e) => startResize(e, prop, width)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          autoFitColumn(prop);
                        }}
                        className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize border-0 bg-transparent p-0 opacity-0 transition-opacity group-hover/th:opacity-100 hover:bg-brand-purple/60 focus-visible:opacity-100 focus-visible:outline-none"
                      />
                    )}
                  </div>
                );
              })}

              {/* Add Property Column */}
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Add property column"
                  title="Add property"
                  className="flex h-9 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-muted/70 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                >
                  <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {(Object.keys(DB_PROP_LABELS) as DbPropType[])
                    .filter((t) => t !== "title")
                    .map((type) => (
                      <DropdownMenuItem key={type} onClick={() => onAddProperty(type)}>
                        <DbPropTypeIcon type={type} className="size-3.5 text-muted-foreground" />
                        <span>{DB_PROP_LABELS[type]}</span>
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}

          {/* Virtualized Rows (TanStack Virtual) */}
          {tableRows.length === 0 ? (
            <DbEmptyState
              hasActiveFilter={hasActiveFilter}
              itemLabel="row"
              onAddRow={onAddRow}
              onClearFilters={onClearFilters}
            />
          ) : (
            <div style={{ height: `${totalHeight}px`, position: "relative" }}>
              {virtualItems.map((virtualRow) => {
                const row = tableRows[virtualRow.index];
                if (!row) return null;
                const isSelected = row.getIsSelected();
                return (
                  <div
                    key={row.id}
                    data-index={virtualRow.index}
                    ref={rowVirtualizer.measureElement}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className={`group flex border-b border-border/50 transition-colors hover:bg-surface/65 ${
                      isSelected ? "bg-brand-purple-soft/60" : ""
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const isSelect = cell.column.id === SELECT_COL_ID;
                      const prop = (cell.column.columnDef.meta as { prop?: DbProperty } | undefined)
                        ?.prop;
                      const width = cell.column.getSize();
                      const freezeLeft = prop ? frozenOffsets.get(prop.id) : undefined;
                      const isFrozen = isSelect || freezeLeft !== undefined;
                      const isWrapped = prop ? view.wrapCols?.includes(prop.id) : false;

                      return (
                        <div
                          key={cell.id}
                          data-db-col={cell.column.id}
                          style={{
                            width: `${width}px`,
                            minWidth: `${width}px`,
                            ...(isSelect
                              ? { left: 0 }
                              : isFrozen
                                ? { left: `${freezeLeft}px` }
                                : {}),
                          }}
                          className={`flex min-h-9.5 shrink-0 items-center border-r border-border/50 ${
                            isSelect ? "justify-center" : "px-2 py-1"
                          } ${isWrapped ? "whitespace-normal" : "overflow-hidden"} ${
                            isFrozen
                              ? "sticky z-10 bg-card shadow-[2px_0_8px_-2px_oklch(0.15_0.005_280/0.06)] group-hover:bg-surface dark:shadow-[2px_0_10px_-2px_oklch(0_0_0/0.35)]"
                              : ""
                          } ${prop && DB_READONLY_PROPS.has(prop.type) ? "bg-surface/25" : ""}`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Row Trigger */}
          <button
            type="button"
            onClick={onAddRow}
            className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-b border-border/50 px-3 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            <span>New row</span>
          </button>

          {/* Column Calculations Footer */}
          <div className="group/calc sticky bottom-0 z-10 flex bg-surface text-[11px] text-muted-foreground">
            <div className="sticky left-0 z-20 w-9 shrink-0 border-r border-border/50 bg-surface" />
            {visibleProps.map((prop) => {
              const w = columnSizing[prop.id] ?? (prop.type === "title" ? 260 : 165);
              const fn = view.calc?.[prop.id];
              const calcs = getAvailableCalcsForProp(prop);
              const value = fn ? computeColumnCalc(doc, prop, rows, fn, formulaCache) : null;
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
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 transition-opacity hover:bg-muted/70 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        fn
                          ? "opacity-100"
                          : "opacity-0 group-hover/calc:opacity-100 pointer-coarse:opacity-80"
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
                </div>
              );
            })}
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
                  if (trimmed) onUpdateProperty(propDialog.prop.id, { name: trimmed });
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
                    ? "Update the display name for this database column."
                    : 'Reference properties with prop("Name"), arithmetic, or if(...) expressions.'}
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
                    placeholder='prop("Points") * 2'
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
