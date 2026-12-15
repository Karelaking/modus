"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { ChevronDownIcon, DeleteDustbin01Icon, PlusIcon } from "@pikaicons/core-free";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DbCellValue } from "@/components/vault/db-cell-renderer";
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
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onAddRow: () => void;
  onDeleteRows: (rowIds: string[]) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onResizeColumn: (propId: string, width: number) => void;
  onUpdateView: (patch: Partial<DbView>) => void;
  onAddProperty: (type: DbPropType) => void;
  onUpdateProperty: (propId: string, patch: Partial<DbProperty>) => void;
  onDeleteProperty: (propId: string) => void;
}

export function DbTableView({
  doc,
  view,
  rows,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onAddRow,
  onDeleteRows,
  onOpenRow,
  onOpenVaultNote,
  onResizeColumn,
  onUpdateView,
  onAddProperty,
  onUpdateProperty,
  onDeleteProperty,
}: DbTableViewProps) {
  const tableRef = React.useRef<HTMLDivElement | null>(null);
  const [selectedRows, setSelectedRows] = React.useState<Set<string>>(() => new Set());
  const [lastSelectedRowId, setLastSelectedRowId] = React.useState<string | null>(null);
  const [fitting, setFitting] = React.useState(false);

  const visibleProps = React.useMemo(() => getVisibleProps(doc, view), [doc, view]);

  const colWidth = React.useCallback(
    (prop: DbProperty) => view.widths[prop.id] ?? (prop.type === "title" ? 260 : 165),
    [view.widths],
  );

  const frozenOffsets = React.useMemo(() => {
    const map = new Map<string, number>();
    if (!view.freezeCol) return map;
    const freezeIdx = visibleProps.findIndex((p) => p.id === view.freezeCol);
    if (freezeIdx < 0) return map;
    let left = 36; // gutter width
    for (let i = 0; i <= freezeIdx; i++) {
      const p = visibleProps[i];
      map.set(p.id, left);
      left += colWidth(p);
    }
    return map;
  }, [colWidth, view.freezeCol, visibleProps]);

  const startResize = (e: React.PointerEvent, prop: DbProperty) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const w0 = colWidth(prop);
    let nextW = w0;

    const onMove = (ev: PointerEvent) => {
      nextW = Math.max(80, Math.min(720, Math.round(w0 + ev.clientX - x0)));
      if (tableRef.current) {
        for (const cell of tableRef.current.querySelectorAll<HTMLElement>(
          `[data-db-col="${CSS.escape(prop.id)}"]`,
        )) {
          cell.style.width = `${nextW}px`;
          cell.style.minWidth = `${nextW}px`;
        }
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (Math.abs(nextW - w0) >= 2) {
        onResizeColumn(prop.id, nextW);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const autoFitColumn = (prop: DbProperty) => {
    const root = tableRef.current;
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
        (acc, c) => Math.max(acc, Math.ceil(c.getBoundingClientRect().width) + 12),
        80,
      );
      cells.forEach((c, idx) => {
        c.style.width = orig[idx];
        c.style.minWidth = orig[idx];
      });
      setFitting(false);
      onResizeColumn(prop.id, Math.max(90, Math.min(640, maxNeed)));
    });
  };

  const toggleRowSelection = (rowId: string, shiftKey: boolean) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastSelectedRowId) {
        const idxA = rows.findIndex((r) => r.id === lastSelectedRowId);
        const idxB = rows.findIndex((r) => r.id === rowId);
        if (idxA >= 0 && idxB >= 0) {
          const [start, end] = idxA < idxB ? [idxA, idxB] : [idxB, idxA];
          for (let i = start; i <= end; i++) next.add(rows[i].id);
          return next;
        }
      }
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
    setLastSelectedRowId(rowId);
  };

  const allSelected = rows.length > 0 && rows.every((r) => selectedRows.has(r.id));

  return (
    <div className="flex flex-col gap-2">
      {selectedRows.size > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-purple/30 bg-brand-purple-soft px-3 py-1.5 text-xs">
          <span className="font-medium text-foreground">
            {selectedRows.size} {selectedRows.size === 1 ? "row" : "rows"} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onDeleteRows(Array.from(selectedRows));
                setSelectedRows(new Set());
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-destructive/30 bg-background px-2 py-1 text-destructive hover:bg-destructive/10"
            >
              <PikaIcon icon={DeleteDustbin01Icon} className="size-3.5" aria-hidden="true" />
              <span>Delete selected</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedRows(new Set())}
              className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div
        ref={tableRef}
        className={`relative w-full overflow-x-auto rounded-xl border border-border/80 bg-card/70 ${
          fitting ? "modus-db-fitting" : ""
        }`}
      >
        <div className="inline-block min-w-full align-top">
          {/* Header Row */}
          <div className="sticky top-0 z-10 flex border-b border-border/80 bg-surface/95 text-xs font-medium text-muted-foreground backdrop-blur-sm">
            <div className="sticky left-0 z-20 flex w-9 shrink-0 items-center justify-center border-r border-border/60 bg-surface/95">
              <input
                type="checkbox"
                aria-label="Select all rows"
                checked={allSelected}
                onChange={(e) => {
                  if (e.target.checked) setSelectedRows(new Set(rows.map((r) => r.id)));
                  else setSelectedRows(new Set());
                }}
                className="size-3.5 cursor-pointer accent-brand-purple"
              />
            </div>

            {visibleProps.map((prop) => {
              const w = colWidth(prop);
              const freezeLeft = frozenOffsets.get(prop.id);
              const isFrozen = freezeLeft !== undefined;
              const isWrapped = view.wrapCols?.includes(prop.id);
              return (
                <div
                  key={prop.id}
                  data-db-col={prop.id}
                  style={{
                    width: `${w}px`,
                    minWidth: `${w}px`,
                    ...(isFrozen ? { left: `${freezeLeft}px` } : {}),
                  }}
                  className={`group/th relative flex h-9 shrink-0 items-center justify-between border-r border-border/60 px-2.5 select-none ${
                    isFrozen
                      ? "sticky z-20 bg-surface/95 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]"
                      : ""
                  }`}
                >
                  <DropdownMenu>
                    <DropdownMenuTrigger className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple">
                      <span className="truncate font-medium">{prop.name}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground/70">
                        {DB_PROP_LABELS[prop.type]}
                      </span>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-52">
                      <DropdownMenuItem
                        onClick={() => {
                          const nextName = window.prompt("Property name", prop.name);
                          if (nextName && nextName.trim()) {
                            onUpdateProperty(prop.id, { name: nextName.trim() });
                          }
                        }}
                      >
                        Rename property
                      </DropdownMenuItem>
                      {prop.type === "formula" && (
                        <DropdownMenuItem
                          onClick={() => {
                            const nextExpr = window.prompt(
                              'Formula (e.g. prop("Estimate") * 2)',
                              prop.expr ?? "",
                            );
                            if (nextExpr !== null) {
                              onUpdateProperty(prop.id, { expr: nextExpr });
                            }
                          }}
                        >
                          Edit formula
                        </DropdownMenuItem>
                      )}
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
                            wrapCols: isWrapped
                              ? prev.filter((id) => id !== prop.id)
                              : [...prev, prop.id],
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

                  {/* Drag Resize + Double-click Auto-Fit Handle */}
                  <button
                    type="button"
                    aria-label={`Resize ${prop.name} column`}
                    title="Drag to resize · Double-click to auto-fit"
                    onPointerDown={(e) => startResize(e, prop)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      autoFitColumn(prop);
                    }}
                    className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize border-0 bg-transparent p-0 opacity-0 transition-opacity group-hover/th:opacity-100 hover:bg-brand-purple/60 focus-visible:opacity-100 focus-visible:outline-none"
                  />
                </div>
              );
            })}

            {/* Add Property Column */}
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Add property column"
                className="flex h-9 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:bg-surface hover:text-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {(Object.keys(DB_PROP_LABELS) as DbPropType[])
                  .filter((t) => t !== "title")
                  .map((type) => (
                    <DropdownMenuItem key={type} onClick={() => onAddProperty(type)}>
                      {DB_PROP_LABELS[type]}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Data Rows (content-visibility optimized for large tables) */}
          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-muted-foreground">
              No matching rows. Click <strong>+ New row</strong> to add one (active filters
              auto-fill!).
            </div>
          ) : (
            rows.map((row) => {
              const isSelected = selectedRows.has(row.id);
              return (
                <div
                  key={row.id}
                  className={`modus-db-row group flex border-b border-border/50 transition-colors hover:bg-surface/60 ${
                    isSelected ? "bg-brand-purple-soft/60" : ""
                  }`}
                >
                  <div className="sticky left-0 z-10 flex w-9 shrink-0 items-center justify-center border-r border-border/50 bg-card/95 group-hover:bg-surface/95">
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.title || "row"}`}
                      checked={isSelected}
                      onChange={() => toggleRowSelection(row.id, false)}
                      onClick={(e) => {
                        if (e.shiftKey) {
                          e.preventDefault();
                          toggleRowSelection(row.id, true);
                        }
                      }}
                      className="size-3.5 cursor-pointer accent-brand-purple"
                    />
                  </div>

                  {visibleProps.map((prop) => {
                    const w = colWidth(prop);
                    const freezeLeft = frozenOffsets.get(prop.id);
                    const isFrozen = freezeLeft !== undefined;
                    const isWrapped = view.wrapCols?.includes(prop.id);

                    return (
                      <div
                        key={prop.id}
                        data-db-col={prop.id}
                        style={{
                          width: `${w}px`,
                          minWidth: `${w}px`,
                          ...(isFrozen ? { left: `${freezeLeft}px` } : {}),
                        }}
                        className={`flex min-h-9 shrink-0 items-center border-r border-border/50 px-2 py-1 ${
                          isWrapped ? "whitespace-normal" : "overflow-hidden"
                        } ${isFrozen ? "sticky z-10 bg-card/95 group-hover:bg-surface/95" : ""} ${
                          DB_READONLY_PROPS.has(prop.type) ? "bg-surface/20" : ""
                        }`}
                      >
                        <DbCellValue
                          doc={doc}
                          row={row}
                          prop={prop}
                          formulaCache={formulaCache}
                          vaultFiles={vaultFiles}
                          onUpdateValue={onUpdateValue}
                          onAddOption={onAddOption}
                          onOpenRow={onOpenRow}
                          onOpenVaultNote={onOpenVaultNote}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}

          {/* Add Row Trigger */}
          <button
            type="button"
            onClick={onAddRow}
            className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-b border-border/50 px-3 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple"
          >
            <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            <span>New row</span>
          </button>

          {/* Column Calculations Footer */}
          <div className="flex bg-surface/55 text-[11px] text-muted-foreground">
            <div className="sticky left-0 z-10 w-9 shrink-0 border-r border-border/50 bg-surface/80" />
            {visibleProps.map((prop) => {
              const w = colWidth(prop);
              const fn = view.calc?.[prop.id];
              const calcs = getAvailableCalcsForProp(prop);
              const value = fn ? computeColumnCalc(doc, prop, rows, fn, formulaCache) : null;
              return (
                <div
                  key={prop.id}
                  data-db-col={prop.id}
                  style={{ width: `${w}px`, minWidth: `${w}px` }}
                  className="flex h-8 shrink-0 items-center justify-end border-r border-border/50 px-2.5"
                >
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:bg-surface hover:text-foreground">
                      {fn ? (
                        <span className="tabular-nums">
                          <span className="text-muted-foreground/75">{fn.replace("_", " ")} </span>
                          <strong className="font-semibold text-foreground">{value}</strong>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-muted-foreground/60">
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
    </div>
  );
}
