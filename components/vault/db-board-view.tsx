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
import { PlusIcon, ThreeDotsMenuVerticalIcon } from "@pikaicons/core-free";

import {
  DbCellValue,
  DbEmptyState,
  DbOptionPill,
  getNotionColorVars,
} from "@/components/vault/db-cell-renderer";
import {
  DB_STATUS_GROUP_LABELS,
  type DbOptionColor,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbStatusGroup,
  type DbView,
  getVisibleProps,
  type ModusDatabaseDoc,
} from "@/lib/modus-db";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

export interface DbBoardViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onClearFilters?: () => void;
}

interface BoardBucket {
  key: string;
  label: string;
  option?: DbSelectOption;
  statusGroup?: DbStatusGroup;
  rows: DbRow[];
  presetValue: string;
}

function BoardCardContent({
  doc,
  row,
  cardProps,
  formulaCache,
  vaultFiles,
  dragHandleProps,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onOpenRow,
  onOpenVaultNote,
}: {
  doc: ModusDatabaseDoc;
  row: DbRow;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
}) {
  return (
    <>
      <div className="mb-1.5 flex items-start justify-between gap-1.5">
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
        {dragHandleProps && (
          <button
            type="button"
            aria-label={`Move ${row.title || "card"}`}
            title="Drag to move column (or press Space then Arrow keys)"
            {...dragHandleProps}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex size-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-80 hover:bg-surface hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple active:cursor-grabbing"
          >
            <PikaIcon icon={ThreeDotsMenuVerticalIcon} className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {cardProps.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {cardProps.map((prop) => {
            const raw = row.props[prop.id];
            if (
              prop.type !== "formula" &&
              prop.type !== "checkbox" &&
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
                    formulaCache={formulaCache}
                    vaultFiles={vaultFiles}
                    onUpdateValue={onUpdateValue}
                    onAddOption={onAddOption}
                    onChangeOptionColor={onChangeOptionColor}
                    onOpenVaultNote={onOpenVaultNote}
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
  doc: ModusDatabaseDoc;
  row: DbRow;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: props.row.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.35 : 1,
      }}
      onPointerDown={
        listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined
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

function DroppableBoardColumn({
  bucket,
  groupProp,
  doc,
  cardProps,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRowWithPreset,
  onOpenRow,
  onOpenVaultNote,
}: {
  bucket: BoardBucket;
  groupProp: DbProperty;
  doc: ModusDatabaseDoc;
  cardProps: DbProperty[];
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: bucket.key });
  const colColor =
    bucket.option?.color ??
    (bucket.statusGroup === "done" ? "green" : bucket.statusGroup === "doing" ? "blue" : "default");
  const colVars = getNotionColorVars(colColor);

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
      className={`flex w-72 shrink-0 flex-col gap-2 rounded-xl border p-2.5 transition-colors ${
        isOver ? "border-brand-purple/50 bg-brand-purple-soft/50" : "border-border/75"
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 px-1 py-0.5">
        <div className="flex min-w-0 items-center gap-2">
          {bucket.option ? (
            <DbOptionPill option={bucket.option} isStatus={groupProp.type === "status"} />
          ) : (
            <span className="text-xs font-semibold text-foreground">{bucket.label}</span>
          )}
          <span className="tabular-nums text-[11px] font-medium text-muted-foreground">
            {bucket.rows.length}
          </span>
        </div>
        <button
          type="button"
          aria-label={`Add item to ${bucket.label}`}
          onClick={() => onAddRowWithPreset({ [groupProp.id]: bucket.presetValue })}
          className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-brand-purple"
        >
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Cards List */}
      <div className="flex min-h-8 flex-col gap-2">
        {bucket.rows.map((row) => (
          <DraggableBoardCard
            key={row.id}
            doc={doc}
            row={row}
            cardProps={cardProps}
            formulaCache={formulaCache}
            vaultFiles={vaultFiles}
            onUpdateValue={onUpdateValue}
            onAddOption={onAddOption}
            onChangeOptionColor={onChangeOptionColor}
            onOpenRow={onOpenRow}
            onOpenVaultNote={onOpenVaultNote}
          />
        ))}
      </div>

      {/* Footer Add Card (Auto-fills column status/select + active filters) */}
      <button
        type="button"
        onClick={() => onAddRowWithPreset({ [groupProp.id]: bucket.presetValue })}
        className="mt-0.5 flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-card hover:text-brand-purple"
      >
        <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
        <span>New</span>
      </button>
    </section>
  );
}

export function DbBoardView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRowWithPreset,
  onOpenRow,
  onOpenVaultNote,
  onClearFilters,
}: DbBoardViewProps) {
  const [activeDragId, setActiveDragId] = React.useState<string | null>(null);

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

  const cardProps = React.useMemo(
    () =>
      getVisibleProps(doc, view).filter(
        (p) => p.type !== "title" && (p.id !== groupProp?.id || view.groupByStatusGroup),
      ),
    [doc, groupProp?.id, view],
  );

  const buckets = React.useMemo((): BoardBucket[] => {
    if (!groupProp) return [];
    const options = groupProp.options ?? [];

    if (groupProp.type === "status" && view.groupByStatusGroup) {
      const groups: DbStatusGroup[] = ["todo", "doing", "done"];
      return groups.map((grp) => {
        const matchingIds = new Set(options.filter((o) => o.group === grp).map((o) => o.id));
        const firstOptId = options.find((o) => o.group === grp)?.id ?? "";
        return {
          key: `g:${grp}`,
          label: DB_STATUS_GROUP_LABELS[grp],
          statusGroup: grp,
          presetValue: firstOptId,
          rows: rows.filter((r) => {
            const val = r.props[groupProp.id];
            if (typeof val !== "string" || !val) return grp === "todo";
            return matchingIds.has(val);
          }),
        };
      });
    }

    const optIds = new Set(options.map((o) => o.id));
    const unassigned = rows.filter((r) => {
      const val = r.props[groupProp.id];
      return typeof val !== "string" || !optIds.has(val);
    });

    const result: BoardBucket[] = [];
    if (unassigned.length > 0 || options.length === 0) {
      result.push({
        key: "__none__",
        label: "No status",
        presetValue: "",
        rows: unassigned,
      });
    }
    for (const opt of options) {
      result.push({
        key: opt.id,
        label: opt.name,
        option: opt,
        presetValue: opt.id,
        rows: rows.filter((r) => r.props[groupProp.id] === opt.id),
      });
    }
    return result;
  }, [groupProp, rows, view.groupByStatusGroup]);

  if (!groupProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Status</strong> or <strong>Select</strong> property to use Board view.
      </div>
    );
  }

  const activeDragRow = activeDragId ? (rows.find((r) => r.id === activeDragId) ?? null) : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const overId = event.over?.id ? String(event.over.id) : null;
    if (!overId) return;
    const rowId = String(event.active.id);
    // Find bucket matching overId directly, or bucket containing a card whose id matches overId
    const targetBucket =
      buckets.find((b) => b.key === overId) ??
      buckets.find((b) => b.rows.some((r) => r.id === overId));
    if (!targetBucket) return;
    onUpdateValue(rowId, groupProp.id, targetBucket.presetValue);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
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
      <div className="flex w-full gap-3.5 overflow-x-auto pb-3">
        {buckets.map((bucket) => (
          <DroppableBoardColumn
            key={bucket.key}
            bucket={bucket}
            groupProp={groupProp}
            doc={doc}
            cardProps={cardProps}
            formulaCache={formulaCache}
            vaultFiles={vaultFiles}
            onUpdateValue={onUpdateValue}
            onAddOption={onAddOption}
            onChangeOptionColor={onChangeOptionColor}
            onAddRowWithPreset={onAddRowWithPreset}
            onOpenRow={onOpenRow}
            onOpenVaultNote={onOpenVaultNote}
          />
        ))}
      </div>

      <DragOverlay>
        {activeDragRow ? (
          <div className="w-72 rotate-1 rounded-lg border border-brand-purple/50 bg-card p-3 shadow-lg">
            <BoardCardContent
              doc={doc}
              row={activeDragRow}
              cardProps={cardProps}
              formulaCache={formulaCache}
              vaultFiles={vaultFiles}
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
