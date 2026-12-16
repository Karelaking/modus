"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  PlusIcon,
  ThreeDotsMenuVerticalIcon,
} from "@pikaicons/core-free";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DbCellValue,
  DbEmptyState,
  DbOptionPill,
  getNotionColorVars,
} from "@/components/vault/db-cell-renderer";
import { DbRowActionsMenu } from "@/components/vault/db-row-peek";
import {
  computeColumnCalc,
  type DbExternalDbMap,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  getVisibleProps,
  isRowDone,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import {
  buildDbGroups,
  buildSubitemTree,
  type DbGroupBucket,
  getGroupPresetForNewRow,
  getGroupValueForDrop,
  getRowBlockers,
} from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

export interface DbBoardViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  readOnlyMode?: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onUpdateView?: (patch: Partial<DbView>) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
  onClearFilters?: () => void;
}

function getColumnMetricText(
  doc: ModusDatabaseDoc,
  view: DbView,
  bucketRows: DbRow[],
  formulaCache: Map<string, FxValue>,
  externalDbs?: DbExternalDbMap,
): string {
  if (!view.colCalc) return String(bucketRows.length);
  const prop = doc.props.find((p) => p.id === view.colCalc?.prop);
  if (!prop) return String(bucketRows.length);
  return computeColumnCalc(doc, prop, bucketRows, view.colCalc.fn, formulaCache, externalDbs);
}

function BoardCardContent({
  doc,
  row,
  cardProps,
  formulaCache,
  externalDbs,
  vaultFiles,
  readOnlyMode = false,
  dragHandleProps,
  subKidsCount,
  subDoneCount,
  blockedCount,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onOpenRow,
  onDuplicateRow,
  onDeleteRow,
  onAddSubitem,
  onOpenVaultNote,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
}: {
  doc: ModusDatabaseDoc;
  row: DbRow;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  readOnlyMode?: boolean;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  subKidsCount: number;
  subDoneCount: number;
  blockedCount: number;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
}) {
  return (
    <>
      <div className="mb-1.5 flex items-start justify-between gap-1">
        <button
          type="button"
          onClick={() => onOpenRow(row.id)}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-1.5 rounded text-left text-sm font-medium text-foreground group-hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {row.icon && <span className="mt-0.5 shrink-0 text-sm leading-none">{row.icon}</span>}
          <span className="line-clamp-2 leading-snug">
            {row.title || <span className="text-muted-foreground">Untitled</span>}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          <div className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
            <DbRowActionsMenu
              row={row}
              doc={doc}
              readOnlyMode={readOnlyMode}
              onOpenRow={onOpenRow}
              onDuplicateRow={onDuplicateRow}
              onAddSubitem={onAddSubitem}
              onDeleteRow={onDeleteRow}
            />
          </div>
          {dragHandleProps && !readOnlyMode && (
            <button
              type="button"
              aria-label={`Move ${row.title || "card"}`}
              title="Drag to move"
              {...dragHandleProps}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex size-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-80 hover:bg-surface hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple active:cursor-grabbing"
            >
              <PikaIcon icon={ThreeDotsMenuVerticalIcon} className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {(subKidsCount > 0 || blockedCount > 0) && (
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
          {subKidsCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-surface px-1.5 py-0.5 font-medium text-muted-foreground">
              <span>
                ↳ {subDoneCount}/{subKidsCount}
              </span>
              <span className="inline-block h-1 w-8 overflow-hidden rounded-full bg-border">
                <span
                  className="block h-full bg-brand-purple"
                  style={{ width: `${Math.round((subDoneCount / subKidsCount) * 100)}%` }}
                />
              </span>
            </span>
          )}
          {blockedCount > 0 && (
            <span
              style={{
                backgroundColor: getNotionColorVars("red").bg,
                color: getNotionColorVars("red").fg,
              }}
              className="rounded px-1.5 py-0.5 font-medium"
            >
              Blocked ({blockedCount})
            </span>
          )}
        </div>
      )}

      {cardProps.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {cardProps.map((prop) => {
            const raw = row.props[prop.id];
            if (
              prop.type !== "formula" &&
              prop.type !== "rollup" &&
              prop.type !== "checkbox" &&
              prop.type !== "button" &&
              (raw == null || raw === "" || (Array.isArray(raw) && raw.length === 0))
            ) {
              return null;
            }
            return (
              <div key={prop.id} className="flex items-center justify-between gap-2">
                <span className="shrink-0 text-[11px] text-muted-foreground">{prop.name}</span>
                <div className="min-w-0">
                  <DbCellValue
                    doc={doc}
                    row={row}
                    prop={prop}
                    compact
                    readOnlyMode={readOnlyMode}
                    formulaCache={formulaCache}
                    externalDbs={externalDbs}
                    vaultFiles={vaultFiles}
                    onUpdateValue={onUpdateValue}
                    onAddOption={onAddOption}
                    onChangeOptionColor={onChangeOptionColor}
                    onOpenRow={onOpenRow}
                    onOpenVaultNote={onOpenVaultNote}
                    onExecuteButton={onExecuteButton}
                    onUpdatePeople={onUpdatePeople}
                    onCreateLinkedRow={onCreateLinkedRow}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function DraggableBoardCard(props: {
  dragId: string;
  doc: ModusDatabaseDoc;
  row: DbRow;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  readOnlyMode?: boolean;
  subKidsCount: number;
  subDoneCount: number;
  blockedCount: number;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: props.dragId,
    disabled: props.readOnlyMode,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.35 : 1,
      }}
      onPointerDown={
        !props.readOnlyMode
          ? (listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined)
          : undefined
      }
      className="group cursor-grab rounded-lg border border-border/80 bg-card p-3 shadow-xs transition-[border-color,box-shadow] hover:border-brand-purple/45 hover:shadow-sm active:cursor-grabbing"
    >
      <BoardCardContent
        {...props}
        dragHandleProps={{
          ...attributes,
          onKeyDown: listeners?.onKeyDown as
            | React.KeyboardEventHandler<HTMLButtonElement>
            | undefined,
        }}
      />
    </div>
  );
}

function DroppableBoardCell({
  dropId,
  bucket,
  swimKey,
  groupProp,
  doc,
  view,
  cardProps,
  formulaCache,
  externalDbs,
  vaultFiles,
  readOnlyMode = false,
  subTree,
  doneProp,
  showHeader,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRowWithPreset,
  onOpenRow,
  onDuplicateRow,
  onDeleteRow,
  onAddSubitem,
  onOpenVaultNote,
  onUpdateView,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
}: {
  dropId: string;
  bucket: DbGroupBucket;
  swimKey?: string;
  groupProp: DbProperty;
  doc: ModusDatabaseDoc;
  view: DbView;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles: VaultFileRecord[];
  readOnlyMode?: boolean;
  subTree: ReturnType<typeof buildSubitemTree>;
  doneProp: DbProperty | undefined;
  showHeader: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onUpdateView?: (patch: Partial<DbView>) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId });
  const colColor: DbOptionColor =
    bucket.option?.color ??
    (bucket.key === "g:done" ? "green" : bucket.key === "g:doing" ? "blue" : "default");
  const colVars = getNotionColorVars(colColor);
  const metricText = getColumnMetricText(doc, view, bucket.rows, formulaCache, externalDbs);
  const preset = getGroupPresetForNewRow(doc, view, bucket.key, swimKey, externalDbs);

  return (
    <section
      ref={setNodeRef}
      aria-label={bucket.label}
      style={
        isOver
          ? undefined
          : {
              backgroundColor: `color-mix(in oklab, ${colVars.bg} 42%, var(--surface))`,
            }
      }
      className={`flex w-[16.5rem] sm:w-[17rem] shrink-0 flex-col gap-2 rounded-xl border p-2.5 transition-colors ${
        isOver ? "border-brand-purple/50 bg-brand-purple-soft/50" : "border-border/75"
      }`}
    >
      {showHeader && (
        <div className="flex items-center justify-between gap-2 px-1 py-0.5">
          <div className="flex min-w-0 items-center gap-2">
            {bucket.option ? (
              <DbOptionPill option={bucket.option} isStatus={groupProp.type === "status"} />
            ) : (
              <span className="truncate text-xs font-semibold text-foreground">{bucket.label}</span>
            )}
            <span className="tabular-nums text-[11px] font-medium text-muted-foreground">
              {metricText}
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            {onUpdateView && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Column options for ${bucket.label}`}
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-xs text-muted-foreground hover:bg-card hover:text-foreground"
                >
                  ···
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() =>
                      onUpdateView({
                        groupCfg: {
                          ...view.groupCfg,
                          hideEmpty: !view.groupCfg?.hideEmpty,
                        },
                      })
                    }
                  >
                    {view.groupCfg?.hideEmpty ? "Show empty columns" : "Hide empty columns"}
                  </DropdownMenuItem>
                  {bucket.key && (
                    <DropdownMenuItem
                      onClick={() =>
                        onUpdateView({
                          groupCfg: {
                            ...view.groupCfg,
                            hidden: Array.from(
                              new Set([...(view.groupCfg?.hidden ?? []), bucket.key]),
                            ),
                          },
                        })
                      }
                    >
                      Hide group
                    </DropdownMenuItem>
                  )}
                  {(view.groupCfg?.hidden?.length ?? 0) > 0 && (
                    <DropdownMenuItem
                      onClick={() =>
                        onUpdateView({
                          groupCfg: { ...view.groupCfg, hidden: undefined },
                        })
                      }
                    >
                      Show all hidden groups
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onUpdateView({ colCalc: undefined })}>
                    Metric: Row count
                  </DropdownMenuItem>
                  {doc.props
                    .filter((p) => p.type === "number")
                    .map((np) => (
                      <DropdownMenuItem
                        key={np.id}
                        onClick={() => onUpdateView({ colCalc: { prop: np.id, fn: "sum" } })}
                      >
                        Metric: Sum of {np.name}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {!readOnlyMode && (
              <button
                type="button"
                aria-label={`Add item to ${bucket.label}`}
                onClick={() => onAddRowWithPreset(preset)}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Cards */}
      <div className="flex min-h-8 flex-col gap-2">
        {bucket.rows.map((row) => {
          const kids = subTree?.kids.get(row.id) ?? [];
          const doneCount = doneProp ? kids.filter((k) => isRowDone(doc, k, doneProp)).length : 0;
          const blockedCount = getRowBlockers(doc, row).length;
          return (
            <DraggableBoardCard
              key={`${dropId}:${row.id}`}
              dragId={`${dropId}::${row.id}`}
              doc={doc}
              row={row}
              cardProps={cardProps}
              formulaCache={formulaCache}
              externalDbs={externalDbs}
              vaultFiles={vaultFiles}
              readOnlyMode={readOnlyMode}
              subKidsCount={kids.length}
              subDoneCount={doneCount}
              blockedCount={blockedCount}
              onUpdateValue={onUpdateValue}
              onAddOption={onAddOption}
              onChangeOptionColor={onChangeOptionColor}
              onOpenRow={onOpenRow}
              onDuplicateRow={onDuplicateRow}
              onDeleteRow={onDeleteRow}
              onAddSubitem={onAddSubitem}
              onOpenVaultNote={onOpenVaultNote}
              onExecuteButton={onExecuteButton}
              onUpdatePeople={onUpdatePeople}
              onCreateLinkedRow={onCreateLinkedRow}
            />
          );
        })}
      </div>

      {!readOnlyMode && (
        <button
          type="button"
          onClick={() => onAddRowWithPreset(preset)}
          className="mt-0.5 flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-card hover:text-brand-purple"
        >
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
          <span>New</span>
        </button>
      )}
    </section>
  );
}

export function DbBoardView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  externalDbs,
  vaultFiles,
  readOnlyMode = false,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRowWithPreset,
  onOpenRow,
  onDuplicateRow,
  onDeleteRow,
  onAddSubitem,
  onOpenVaultNote,
  onUpdateView,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onClearFilters,
}: DbBoardViewProps) {
  const [activeDrag, setActiveDrag] = React.useState<{
    rowId: string;
    gKey: string;
    sKey?: string;
  } | null>(null);
  const [boardNotice, setBoardNotice] = React.useState("");
  const boardScrollRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = boardScrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey && e.deltaY !== 0 && el.scrollWidth > el.clientWidth) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const groupProp = React.useMemo(
    () =>
      doc.props.find((p) => p.id === view.group) ??
      doc.props.find((p) => p.type === "status" || p.type === "select") ??
      null,
    [doc.props, view.group],
  );
  const subGroupProp = React.useMemo(
    () =>
      view.subGroup && view.subGroup !== groupProp?.id
        ? (doc.props.find((p) => p.id === view.subGroup) ?? null)
        : null,
    [doc.props, groupProp?.id, view.subGroup],
  );

  const groupCfg = view.groupCfg ?? (view.groupByStatusGroup ? { by: "group" as const } : {});

  const cardProps = React.useMemo(
    () =>
      getVisibleProps(doc, view).filter(
        (p) =>
          p.type !== "title" &&
          (p.id !== groupProp?.id || groupCfg.by === "group") &&
          p.id !== subGroupProp?.id,
      ),
    [doc, groupCfg.by, groupProp?.id, subGroupProp?.id, view],
  );

  const buckets = React.useMemo(() => {
    if (!groupProp) return [];
    return buildDbGroups(doc, groupProp, groupCfg, rows, {
      includeEmptyBucket: true,
      emptyFirst: true,
      formulaCache,
      externalDbs,
    });
  }, [doc, externalDbs, formulaCache, groupCfg, groupProp, rows]);

  const swimlanes = React.useMemo(() => {
    if (!subGroupProp) return [];
    return buildDbGroups(doc, subGroupProp, view.subGroupCfg ?? {}, rows, {
      includeEmptyBucket: true,
      emptyFirst: false,
      formulaCache,
      externalDbs,
    });
  }, [doc, externalDbs, formulaCache, rows, subGroupProp, view.subGroupCfg]);

  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const doneProp = React.useMemo(
    () =>
      doc.props.find((p) => p.type === "status") ?? doc.props.find((p) => p.type === "checkbox"),
    [doc.props],
  );

  if (!groupProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Select a property to group by in View Settings or add a Status / Select field.
      </div>
    );
  }

  const activeDragRow = activeDrag ? (rows.find((r) => r.id === activeDrag.rowId) ?? null) : null;

  const parseDropKey = (id: string): { gKey: string; sKey?: string } => {
    const clean = id.includes("::") ? id.split("::")[0] : id;
    const sep = clean.indexOf("@@");
    if (sep >= 0) return { gKey: clean.slice(0, sep), sKey: clean.slice(sep + 2) };
    return { gKey: clean };
  };

  const handleDragStart = (event: DragStartEvent) => {
    const raw = String(event.active.id);
    const [dropPart, rowId] = raw.split("::");
    const parsed = parseDropKey(dropPart);
    setActiveDrag({ rowId, gKey: parsed.gKey, sKey: parsed.sKey });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const prevDrag = activeDrag;
    setActiveDrag(null);
    const overId = event.over?.id ? String(event.over.id) : null;
    if (!overId || !prevDrag) return;
    const row = rows.find((r) => r.id === prevDrag.rowId);
    if (!row) return;
    const target = parseDropKey(overId);
    const nextGroupVal = getGroupValueForDrop(
      doc,
      row,
      groupProp,
      groupCfg,
      target.gKey,
      prevDrag.gKey,
      externalDbs,
    );
    if (nextGroupVal !== undefined) {
      onUpdateValue(row.id, groupProp.id, nextGroupVal);
      const destBucket = buckets.find((b) => b.key === target.gKey);
      setBoardNotice(`Moved ${row.title || "Untitled"} to ${destBucket?.label || "column"}`);
    }
    if (subGroupProp && target.sKey !== undefined) {
      const nextSubVal = getGroupValueForDrop(
        doc,
        row,
        subGroupProp,
        view.subGroupCfg ?? {},
        target.sKey,
        prevDrag.sKey,
        externalDbs,
      );
      if (nextSubVal !== undefined) {
        onUpdateValue(row.id, subGroupProp.id, nextSubVal);
      }
    }
  };

  const toggleSwimFold = (swimKey: string) => {
    if (!onUpdateView) return;
    const cur = new Set(view.subGroupCfg?.collapsed ?? []);
    if (cur.has(swimKey)) cur.delete(swimKey);
    else cur.add(swimKey);
    onUpdateView({
      subGroupCfg: { ...view.subGroupCfg, collapsed: Array.from(cur) },
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "To pick up a card, press Space or Enter. Use Arrow keys to move between columns, then press Space or Enter to drop, or Escape to cancel.",
        },
        announcements: {
          onDragStart({ active }) {
            const [, rowId] = String(active.id).split("::");
            const r = rows.find((x) => x.id === rowId);
            return `Picked up card ${r?.title || "Untitled"}.`;
          },
          onDragOver({ active, over }) {
            if (!over) return;
            const [, rowId] = String(active.id).split("::");
            const r = rows.find((x) => x.id === rowId);
            const target = parseDropKey(String(over.id));
            const bucket = buckets.find((b) => b.key === target.gKey);
            return `Card ${r?.title || "Untitled"} is over ${bucket?.label || "column"}.`;
          },
          onDragEnd({ active, over }) {
            const [, rowId] = String(active.id).split("::");
            const r = rows.find((x) => x.id === rowId);
            if (!over) return `Canceled moving card ${r?.title || "Untitled"}.`;
            const target = parseDropKey(String(over.id));
            const bucket = buckets.find((b) => b.key === target.gKey);
            return `Moved card ${r?.title || "Untitled"} to ${bucket?.label || "column"}.`;
          },
          onDragCancel({ active }) {
            const [, rowId] = String(active.id).split("::");
            const r = rows.find((x) => x.id === rowId);
            return `Stopped dragging card ${r?.title || "Untitled"}.`;
          },
        },
      }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="sr-only" aria-live="polite">
        {boardNotice}
      </div>
      {rows.length === 0 && hasActiveFilter && (
        <div className="mb-3 rounded-xl border border-dashed border-border/80 bg-surface/35">
          <DbEmptyState
            hasActiveFilter
            itemLabel="card"
            onClearFilters={onClearFilters}
            className="py-6"
          />
        </div>
      )}

      {subGroupProp ? (
        <div className="space-y-4 overflow-x-auto pb-3">
          {/* Shared column headers across swimlanes */}
          <div className="flex gap-3.5 px-1">
            {buckets.map((bucket) => (
              <div
                key={bucket.key || "__empty__"}
                className="flex w-72 shrink-0 items-center justify-between px-2"
              >
                <div className="flex items-center gap-2">
                  {bucket.option ? (
                    <DbOptionPill option={bucket.option} isStatus={groupProp.type === "status"} />
                  ) : (
                    <span className="text-xs font-semibold text-foreground">{bucket.label}</span>
                  )}
                  <span className="tabular-nums text-[11px] text-muted-foreground">
                    {bucket.rows.length}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {swimlanes.map((lane) => {
            const laneFolded = (view.subGroupCfg?.collapsed ?? []).includes(lane.key);
            const laneSet = new Set(lane.rows.map((r) => r.id));
            return (
              <div
                key={lane.key || "__empty_swim__"}
                className="space-y-2 rounded-xl border border-border/70 bg-surface/20 p-2.5"
              >
                <div className="flex items-center gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => toggleSwimFold(lane.key)}
                    className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground"
                  >
                    <PikaIcon
                      icon={laneFolded ? ChevronRightIcon : ChevronDownIcon}
                      className="size-3.5"
                      aria-hidden="true"
                    />
                  </button>
                  {lane.option ? (
                    <DbOptionPill option={lane.option} isStatus={subGroupProp.type === "status"} />
                  ) : (
                    <span className="text-xs font-semibold text-foreground">{lane.label}</span>
                  )}
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    ({lane.rows.length})
                  </span>
                </div>
                {!laneFolded && (
                  <div className="flex gap-3.5">
                    {buckets.map((bucket) => {
                      const cellBucket: DbGroupBucket = {
                        ...bucket,
                        rows: bucket.rows.filter((r) => laneSet.has(r.id)),
                      };
                      const dropId = `${bucket.key}@@${lane.key}`;
                      return (
                        <DroppableBoardCell
                          key={dropId}
                          dropId={dropId}
                          bucket={cellBucket}
                          swimKey={lane.key}
                          groupProp={groupProp}
                          doc={doc}
                          view={view}
                          cardProps={cardProps}
                          formulaCache={formulaCache}
                          externalDbs={externalDbs}
                          vaultFiles={vaultFiles}
                          readOnlyMode={readOnlyMode}
                          subTree={subTree}
                          doneProp={doneProp}
                          showHeader={false}
                          onUpdateValue={onUpdateValue}
                          onAddOption={onAddOption}
                          onChangeOptionColor={onChangeOptionColor}
                          onAddRowWithPreset={onAddRowWithPreset}
                          onOpenRow={onOpenRow}
                          onDuplicateRow={onDuplicateRow}
                          onDeleteRow={onDeleteRow}
                          onAddSubitem={onAddSubitem}
                          onOpenVaultNote={onOpenVaultNote}
                          onUpdateView={onUpdateView}
                          onExecuteButton={onExecuteButton}
                          onUpdatePeople={onUpdatePeople}
                          onCreateLinkedRow={onCreateLinkedRow}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div ref={boardScrollRef} className="flex w-full gap-3.5 overflow-x-auto pb-3">
          {buckets.map((bucket) => (
            <DroppableBoardCell
              key={bucket.key || "__empty__"}
              dropId={bucket.key}
              bucket={bucket}
              groupProp={groupProp}
              doc={doc}
              view={view}
              cardProps={cardProps}
              formulaCache={formulaCache}
              externalDbs={externalDbs}
              vaultFiles={vaultFiles}
              readOnlyMode={readOnlyMode}
              subTree={subTree}
              doneProp={doneProp}
              showHeader
              onUpdateValue={onUpdateValue}
              onAddOption={onAddOption}
              onChangeOptionColor={onChangeOptionColor}
              onAddRowWithPreset={onAddRowWithPreset}
              onOpenRow={onOpenRow}
              onDuplicateRow={onDuplicateRow}
              onDeleteRow={onDeleteRow}
              onAddSubitem={onAddSubitem}
              onOpenVaultNote={onOpenVaultNote}
              onUpdateView={onUpdateView}
              onExecuteButton={onExecuteButton}
              onUpdatePeople={onUpdatePeople}
              onCreateLinkedRow={onCreateLinkedRow}
            />
          ))}
        </div>
      )}

      <DragOverlay>
        {activeDragRow ? (
          <div className="w-72 rotate-1 rounded-lg border border-brand-purple/50 bg-card p-3 shadow-lg">
            <BoardCardContent
              doc={doc}
              row={activeDragRow}
              cardProps={cardProps}
              formulaCache={formulaCache}
              externalDbs={externalDbs}
              vaultFiles={vaultFiles}
              readOnlyMode={readOnlyMode}
              subKidsCount={0}
              subDoneCount={0}
              blockedCount={0}
              onUpdateValue={onUpdateValue}
              onAddOption={onAddOption}
              onChangeOptionColor={onChangeOptionColor}
              onOpenRow={onOpenRow}
              onOpenVaultNote={onOpenVaultNote}
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
