"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { PlusIcon } from "@pikaicons/core-free";

import { DbCellValue, DbOptionPill } from "@/components/vault/db-cell-renderer";
import {
  DB_STATUS_GROUP_LABELS,
  type DbOptionColor,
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
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
}

interface BoardBucket {
  key: string;
  label: string;
  option?: DbSelectOption;
  statusGroup?: DbStatusGroup;
  rows: DbRow[];
  presetValue: string;
}

export function DbBoardView({
  doc,
  view,
  rows,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onAddRowWithPreset,
  onOpenRow,
  onOpenVaultNote,
}: DbBoardViewProps) {
  const [dragRowId, setDragRowId] = React.useState<string | null>(null);
  const [dropBucketKey, setDropBucketKey] = React.useState<string | null>(null);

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

  return (
    <div className="flex w-full gap-3.5 overflow-x-auto pb-3">
      {buckets.map((bucket) => {
        const isOver = dropBucketKey === bucket.key;
        return (
          <section
            key={bucket.key}
            aria-label={bucket.label}
            className={`flex w-72 shrink-0 flex-col gap-2 rounded-xl border p-2.5 transition-colors ${
              isOver
                ? "border-brand-purple/50 bg-brand-purple-soft/50"
                : "border-border/75 bg-surface/55"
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

            {/* Cards Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (dropBucketKey !== bucket.key) setDropBucketKey(bucket.key);
              }}
              onDragLeave={() => {
                if (dropBucketKey === bucket.key) setDropBucketKey(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDropBucketKey(null);
                const rowId = dragRowId || e.dataTransfer.getData("text/plain");
                setDragRowId(null);
                if (!rowId) return;
                onUpdateValue(rowId, groupProp.id, bucket.presetValue);
              }}
              className="flex min-h-8 flex-col gap-2"
            >
              {bucket.rows.map((row) => (
                <div
                  key={row.id}
                  draggable
                  onDragStart={(e) => {
                    setDragRowId(row.id);
                    e.dataTransfer.setData("text/plain", row.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    setDragRowId(null);
                    setDropBucketKey(null);
                  }}
                  className="group rounded-lg border border-border/80 bg-card p-3 shadow-xs transition-[border-color,box-shadow] hover:border-brand-purple/45 hover:shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => onOpenRow(row.id)}
                    className="mb-1.5 block w-full cursor-pointer text-left text-sm font-medium text-foreground group-hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                  >
                    {row.title || <span className="text-muted-foreground">Untitled</span>}
                  </button>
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
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {prop.name}
                            </span>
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
                                onOpenVaultNote={onOpenVaultNote}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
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
      })}
    </div>
  );
}
