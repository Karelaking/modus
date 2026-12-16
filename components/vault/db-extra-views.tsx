"use client";

import * as React from "react";
import { Virtuoso, VirtuosoGrid } from "react-virtuoso";
import { PikaIcon } from "@pikaicons/react";
import { ChevronDownIcon, ChevronRightIcon, File02Icon, PlusIcon } from "@pikaicons/core-free";

import { EventCalendar } from "@/components/calendar/event-calendar";
import { Button } from "@/components/ui/button";
import {
  DbCellValue,
  DbEmptyState,
  DbOptionPill,
  getNotionColorVars,
} from "@/components/vault/db-cell-renderer";
import { DbRowActionsMenu } from "@/components/vault/db-row-peek";
import { isModusAssetUrl } from "@/lib/modus-media";
import {
  addDaysToYmd,
  type DbExternalDbMap,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  effectivePropType,
  formatYmd,
  getFileItems,
  getRowAccentColor,
  getRowPropValue,
  getVisibleProps,
  isRowDone,
  type ModusDatabaseDoc,
  parseDateRangeValue,
} from "@/lib/modus-db";
import {
  buildDbGroups,
  buildSubitemSequence,
  buildSubitemTree,
  getGroupPresetForNewRow,
  getRowBlockers,
  type SubitemSequenceItem,
} from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";
import { resolveVaultAssetUrl, type VaultFileRecord } from "@/lib/modus-vault";

interface SharedExtraViewProps {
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
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor?: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRow: (preset?: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onAddSubitem?: (parentRowId: string) => void;
  onMakeTopLevel?: (rowId: string) => void;
  onToggleSubOpen?: (rowId: string) => void;
  onUpdateView?: (patch: Partial<DbView>) => void;
  onOpenVaultNote: (target: string) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
  onClearFilters?: () => void;
}

function LazyGalleryImage({ src, pos = 50 }: { src: string; pos?: number }) {
  const [asyncResolved, setAsyncResolved] = React.useState<{ key: string; url: string } | null>(
    null,
  );
  const needsAsync = isModusAssetUrl(src);

  React.useEffect(() => {
    if (!needsAsync) return;
    let cancelled = false;
    void resolveVaultAssetUrl(src).then((url) => {
      if (!cancelled) setAsyncResolved({ key: src, url });
    });
    return () => {
      cancelled = true;
    };
  }, [needsAsync, src]);

  const resolved = !needsAsync ? src : asyncResolved?.key === src ? asyncResolved.url : "";

  if (!resolved) {
    return <div className="h-full w-full animate-pulse bg-surface" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      style={{ objectPosition: `center ${pos}%` }}
      className="h-full w-full object-cover"
    />
  );
}

function extractFirstImageFromMarkdown(md: string): string | null {
  const m = md.match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  return m?.[1] ?? null;
}

function stripMarkdownPreview(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/[#>*`_[\]]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function DbListView({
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
  onAddOption,
  onChangeOptionColor,
  onAddRow,
  onOpenRow,
  onDuplicateRow,
  onDeleteRow,
  onAddSubitem,
  onMakeTopLevel,
  onToggleSubOpen,
  onUpdateView,
  onOpenVaultNote,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onClearFilters,
}: SharedExtraViewProps) {
  const visibleProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );
  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const groupProp = React.useMemo(
    () => (view.group ? (doc.props.find((p) => p.id === view.group) ?? null) : null),
    [doc.props, view.group],
  );
  const groups = React.useMemo(() => {
    if (!groupProp) return [];
    const cfg = view.groupCfg ?? (view.groupByStatusGroup ? { by: "group" as const } : {});
    return buildDbGroups(doc, groupProp, cfg, rows, { formulaCache, externalDbs });
  }, [doc, externalDbs, formulaCache, groupProp, rows, view.groupByStatusGroup, view.groupCfg]);

  const seq = React.useMemo(() => {
    if (groupProp) return [];
    return buildSubitemSequence(doc, view, rows, {
      allowGhostParents: true,
      includeAddRow: !readOnlyMode && Boolean(onAddSubitem),
      searchActive,
    });
  }, [doc, groupProp, onAddSubitem, readOnlyMode, rows, searchActive, view]);

  const toggleGroupFold = (groupKey: string) => {
    if (!onUpdateView) return;
    const cur = new Set(view.groupCfg?.collapsed ?? []);
    if (cur.has(groupKey)) cur.delete(groupKey);
    else cur.add(groupKey);
    onUpdateView({ groupCfg: { ...view.groupCfg, collapsed: Array.from(cur) } });
  };

  const renderListRow = (row: DbRow, item?: SubitemSequenceItem) => {
    const depth = item?.depth ?? 0;
    const blockers = getRowBlockers(doc, row);
    return (
      <div
        key={row.id}
        style={depth > 0 ? { paddingLeft: `${14 + depth * 18}px` } : undefined}
        className={`group flex flex-wrap items-center justify-between gap-3 border-b border-border/50 px-3.5 py-2.5 transition-colors last:border-b-0 hover:bg-surface/65 ${
          item?.ghost ? "opacity-60" : ""
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {subTree &&
            !groupProp &&
            item &&
            (item.kidsCount > 0 || (onToggleSubOpen && !readOnlyMode && !item.ghost)) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSubOpen?.(row.id);
                }}
                aria-label={item.open ? "Collapse sub-items" : "Expand sub-items"}
                className={`inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple ${
                  item.kidsCount === 0
                    ? "opacity-0 group-hover:opacity-70 group-focus-within:opacity-70"
                    : ""
                }`}
              >
                <PikaIcon
                  icon={item.open ? ChevronDownIcon : ChevronRightIcon}
                  className="size-3"
                  aria-hidden="true"
                />
              </button>
            )}
          <button
            type="button"
            onClick={() => onOpenRow(row.id)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 truncate rounded text-left text-sm font-medium text-foreground hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            {row.icon && <span className="shrink-0 text-sm">{row.icon}</span>}
            <span className="truncate">
              {row.title || <span className="text-muted-foreground">Untitled</span>}
            </span>
          </button>
          {blockers.length > 0 && (
            <span
              style={{
                backgroundColor: getNotionColorVars("red").bg,
                color: getNotionColorVars("red").fg,
              }}
              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
            >
              Blocked
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {visibleProps.map((prop) => {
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
              <div key={prop.id} className="max-w-44">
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
            );
          })}
          <div className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
            <DbRowActionsMenu
              row={row}
              doc={doc}
              readOnlyMode={readOnlyMode}
              onOpenRow={onOpenRow}
              onDuplicateRow={onDuplicateRow}
              onAddSubitem={onAddSubitem}
              onMakeTopLevel={onMakeTopLevel}
              onDeleteRow={onDeleteRow}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-card/85">
      {rows.length === 0 ? (
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="row"
          onAddRow={readOnlyMode ? undefined : () => onAddRow()}
          onClearFilters={onClearFilters}
        />
      ) : groupProp ? (
        <div className="divide-y divide-border/70">
          {groups.map((g) => {
            const folded = (view.groupCfg?.collapsed ?? []).includes(g.key);
            return (
              <div key={g.key || "__empty__"}>
                <div className="flex items-center justify-between gap-2 bg-surface/55 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleGroupFold(g.key)}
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
                      <span className="font-semibold text-foreground">{g.label}</span>
                    )}
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {g.rows.length}
                    </span>
                  </div>
                  {!readOnlyMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onAddRow(getGroupPresetForNewRow(doc, view, g.key, undefined, externalDbs))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-surface hover:text-brand-purple"
                    >
                      <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                      <span>New</span>
                    </button>
                  )}
                </div>
                {!folded && <div>{g.rows.map((r) => renderListRow(r))}</div>}
              </div>
            );
          })}
        </div>
      ) : subTree && view.subMode !== "flat" && view.subMode !== "parents" ? (
        <div>
          {seq.map((item) =>
            item.type === "add" && item.parentId && onAddSubitem ? (
              <button
                key={`add-sub-${item.parentId}`}
                type="button"
                onClick={() => onAddSubitem(item.parentId!)}
                style={{ paddingLeft: `${14 + item.depth * 18}px` }}
                className="flex h-8 w-full cursor-pointer items-center gap-1.5 border-b border-border/50 text-left text-[11px] font-medium text-muted-foreground hover:bg-surface/65 hover:text-brand-purple"
              >
                <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                <span>New sub-item</span>
              </button>
            ) : item.row ? (
              renderListRow(item.row, item)
            ) : null,
          )}
        </div>
      ) : rows.length > 40 ? (
        <Virtuoso
          data={rows}
          computeItemKey={(_, row) => row.id}
          style={{ height: Math.min(rows.length * 52, 560) }}
          itemContent={(_, row) => renderListRow(row)}
        />
      ) : (
        <div>{rows.map((r) => renderListRow(r))}</div>
      )}

      {rows.length > 0 && !readOnlyMode && (
        <button
          type="button"
          onClick={() => onAddRow()}
          className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-t border-border/50 px-3.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
          <span>New row</span>
        </button>
      )}
    </div>
  );
}

export function DbGalleryView({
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
  onAddRow,
  onOpenRow,
  onDuplicateRow,
  onDeleteRow,
  onAddSubitem,
  onMakeTopLevel,
  onUpdateView,
  onOpenVaultNote,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onClearFilters,
}: SharedExtraViewProps) {
  const visibleProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );
  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const doneProp = React.useMemo(
    () =>
      doc.props.find((p) => p.type === "status") ?? doc.props.find((p) => p.type === "checkbox"),
    [doc.props],
  );
  const groupProp = React.useMemo(
    () => (view.group ? (doc.props.find((p) => p.id === view.group) ?? null) : null),
    [doc.props, view.group],
  );
  const groups = React.useMemo(() => {
    if (!groupProp) return [];
    const cfg = view.groupCfg ?? (view.groupByStatusGroup ? { by: "group" as const } : {});
    return buildDbGroups(doc, groupProp, cfg, rows, { formulaCache, externalDbs });
  }, [doc, externalDbs, formulaCache, groupProp, rows, view.groupByStatusGroup, view.groupCfg]);

  const gridColsClass =
    view.cardSize === "small"
      ? "grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
      : view.cardSize === "large"
        ? "grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]"
        : "grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]";

  const coverSourceProp = React.useMemo(() => {
    if (!view.coverProp || view.coverProp === "none" || view.coverProp === "body") return null;
    return doc.props.find((p) => p.id === view.coverProp && p.type === "files") ?? null;
  }, [doc.props, view.coverProp]);

  const renderGalleryCard = (row: DbRow) => {
    const showCover = view.coverProp !== "none";
    const fileCoverImg = coverSourceProp
      ? (getFileItems(row.props[coverSourceProp.id]).find(
          (f) =>
            /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)(?:[?#].*)?$/i.test(f.src) ||
            /^image\//i.test(f.type ?? "") ||
            /^data:image\//i.test(f.src),
        )?.src ?? null)
      : null;
    const isGradientCover = Boolean(row.cover && row.cover.startsWith("linear-gradient"));
    const imgSrc = showCover
      ? (fileCoverImg ??
        (!isGradientCover ? row.cover : null) ??
        extractFirstImageFromMarkdown(row.body))
      : null;
    const excerpt = stripMarkdownPreview(row.body);
    const accent = getRowAccentColor(doc, row);
    const vars = getNotionColorVars(accent);
    const kids = subTree?.kids.get(row.id) ?? [];
    const doneCount = doneProp ? kids.filter((k) => isRowDone(doc, k, doneProp)).length : 0;

    return (
      <article
        key={row.id}
        className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs transition-[border-color,box-shadow] hover:border-brand-purple/45 hover:shadow-sm"
      >
        {showCover && (
          <button
            type="button"
            onClick={() => onOpenRow(row.id)}
            aria-label={`Open ${row.title || "Untitled"}`}
            style={
              imgSrc
                ? undefined
                : {
                    background: isGradientCover
                      ? row.cover
                      : `linear-gradient(135deg, ${vars.bg} 0%, var(--surface) 100%)`,
                  }
            }
            className="h-32 w-full cursor-pointer overflow-hidden border-b border-border/60 bg-surface/65 text-left focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            {imgSrc ? (
              <LazyGalleryImage src={imgSrc} pos={row.coverPos ?? 50} />
            ) : (
              <div className="flex h-full flex-col justify-between p-3">
                {row.icon ? (
                  <span className="text-lg leading-none">{row.icon}</span>
                ) : (
                  <PikaIcon
                    icon={File02Icon}
                    className="size-4 text-foreground/65"
                    aria-hidden="true"
                  />
                )}
                <p className="line-clamp-3 text-xs leading-relaxed text-foreground/75">
                  {excerpt || "No notes yet."}
                </p>
              </div>
            )}
          </button>
        )}

        <div className="flex flex-1 flex-col gap-2 p-3">
          <div className="flex items-start justify-between gap-1">
            <button
              type="button"
              onClick={() => onOpenRow(row.id)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 truncate rounded text-left text-sm font-medium text-foreground group-hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              {row.icon && <span className="shrink-0 text-sm">{row.icon}</span>}
              <span className="truncate">
                {row.title || <span className="text-muted-foreground">Untitled</span>}
              </span>
            </button>
            <div className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100">
              <DbRowActionsMenu
                row={row}
                doc={doc}
                readOnlyMode={readOnlyMode}
                onOpenRow={onOpenRow}
                onDuplicateRow={onDuplicateRow}
                onAddSubitem={onAddSubitem}
                onMakeTopLevel={onMakeTopLevel}
                onDeleteRow={onDeleteRow}
              />
            </div>
          </div>

          {kids.length > 0 && (
            <div className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
              <span>↳ {doneProp ? `${doneCount}/${kids.length}` : kids.length}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {visibleProps.map((prop) => {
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
                <DbCellValue
                  key={prop.id}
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
              );
            })}
          </div>
        </div>
      </article>
    );
  };

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 bg-surface/35">
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="card"
          onAddRow={readOnlyMode ? undefined : () => onAddRow()}
          onClearFilters={onClearFilters}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {groupProp ? (
        <div className="space-y-4">
          {groups.map((g) => {
            const folded = (view.groupCfg?.collapsed ?? []).includes(g.key);
            return (
              <div key={g.key || "__empty__"} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!onUpdateView) return;
                        const cur = new Set(view.groupCfg?.collapsed ?? []);
                        if (cur.has(g.key)) cur.delete(g.key);
                        else cur.add(g.key);
                        onUpdateView({
                          groupCfg: { ...view.groupCfg, collapsed: Array.from(cur) },
                        });
                      }}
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
                      <span className="font-semibold text-foreground">{g.label}</span>
                    )}
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {g.rows.length}
                    </span>
                  </div>
                  {!readOnlyMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onAddRow(getGroupPresetForNewRow(doc, view, g.key, undefined, externalDbs))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-surface hover:text-brand-purple"
                    >
                      <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                      <span>New</span>
                    </button>
                  )}
                </div>
                {!folded && (
                  <div className={`grid gap-3.5 ${gridColsClass}`}>
                    {g.rows.map(renderGalleryCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : rows.length > 24 ? (
        <VirtuosoGrid
          data={rows}
          computeItemKey={(_, row) => row.id}
          style={{ height: "min(68vh, 660px)" }}
          listClassName={`grid gap-3.5 pr-1 ${gridColsClass}`}
          itemClassName="min-w-0"
          itemContent={(_, row) => renderGalleryCard(row)}
        />
      ) : (
        <div className={`grid gap-3.5 ${gridColsClass}`}>{rows.map(renderGalleryCard)}</div>
      )}

      {!readOnlyMode && (
        <button
          type="button"
          onClick={() => onAddRow()}
          className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-surface/35 text-xs font-medium text-muted-foreground transition-colors hover:border-brand-purple/50 hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
          <span>New card</span>
        </button>
      )}
    </div>
  );
}

export function DbCalendarView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  externalDbs,
  readOnlyMode = false,
  onUpdateValue,
  onAddRow,
  onOpenRow,
  onUpdateView,
  onClearFilters,
}: SharedExtraViewProps) {
  const [showUndated, setShowUndated] = React.useState(false);

  const dateProps = React.useMemo(
    () =>
      doc.props.filter(
        (p) =>
          effectivePropType(doc, p, formulaCache, externalDbs) === "date" ||
          p.type === "created_time" ||
          p.type === "last_edited_time",
      ),
    [doc, externalDbs, formulaCache],
  );

  const dateProp = React.useMemo(() => {
    const candidate = view.dateProp ? dateProps.find((p) => p.id === view.dateProp) : undefined;
    return candidate ?? dateProps[0] ?? null;
  }, [dateProps, view.dateProp]);

  const isEditableDate = Boolean(dateProp && dateProp.type === "date" && !readOnlyMode);
  const [todayYmd] = React.useState(() => formatYmd(new Date()));

  const { events: calendarEvents, undatedRows } = React.useMemo(() => {
    if (!dateProp) return { events: [], undatedRows: [] as DbRow[] };
    const undated: DbRow[] = [];
    const events = rows.flatMap((row) => {
      const val = getRowPropValue(doc, row, dateProp, formulaCache, undefined, externalDbs);
      const range = parseDateRangeValue(val);
      if (!range) {
        undated.push(row);
        return [];
      }
      const hasTime = range.start.length > 10 || (range.end && range.end.length > 10);
      const start = range.start;
      const endIncl = range.end || range.start;
      const accent = getRowAccentColor(doc, row);
      const vars = getNotionColorVars(accent);
      const isDefault = accent === "default";
      const pillBg = isDefault ? "var(--brand-purple-soft)" : vars.bg;
      const pillFg = isDefault ? "var(--brand-purple)" : vars.fg;
      const pillBorder = `color-mix(in oklab, ${pillFg} 28%, transparent)`;
      return [
        {
          id: row.id,
          title: row.icon ? `${row.icon} ${row.title || "Untitled"}` : row.title || "Untitled",
          start: hasTime ? `${start}:00` : start.slice(0, 10),
          end: hasTime ? `${endIncl}:00` : addDaysToYmd(endIncl.slice(0, 10), 1),
          allDay: !hasTime,
          color: pillBg,
          backgroundColor: pillBg,
          borderColor: pillBorder,
          textColor: pillFg,
        },
      ];
    });
    return { events, undatedRows: undated };
  }, [dateProp, doc, externalDbs, formulaCache, rows]);

  if (!dateProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Date</strong> property (or timestamp/date formula) to display items on the
        Calendar.
      </div>
    );
  }

  const commitEventDateRange = (
    eventId: string,
    startStr: string,
    endStr?: string,
    allDay = true,
  ) => {
    if (!isEditableDate) return;
    if (!allDay && startStr.includes("T")) {
      const start = startStr.slice(0, 16);
      const end = endStr && endStr.includes("T") ? endStr.slice(0, 16) : "";
      onUpdateValue(eventId, dateProp.id, end && end > start ? `${start}/${end}` : start);
      return;
    }
    const start = startStr.slice(0, 10);
    const endExcl = endStr ? endStr.slice(0, 10) : "";
    const endIncl = endExcl && endExcl > start ? addDaysToYmd(endExcl, -1) : "";
    onUpdateValue(
      eventId,
      dateProp.id,
      endIncl && endIncl !== start ? `${start}/${endIncl}` : start,
    );
  };

  return (
    <div className="flex flex-col gap-2.5">
      {rows.length === 0 && hasActiveFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-surface/60 px-3 py-2 text-xs text-muted-foreground">
          <span>No calendar items match the active search or filters.</span>
          {onClearFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearFilters}
              className="h-7 text-xs"
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
      <EventCalendar
        availableViews={
          view.calMode === "week"
            ? ["timeGridWeek", "dayGridMonth", "timeGridDay", "listWeek", "multiMonthYear"]
            : undefined
        }
        events={calendarEvents}
        eventColor="var(--brand-purple-soft)"
        eventContrastColor="var(--brand-purple)"
        editable={isEditableDate}
        selectable={!readOnlyMode}
        dayMaxEvents={4}
        height="auto"
        nowIndicator
        addButton={
          readOnlyMode
            ? undefined
            : {
                isPrimary: true,
                text: "New",
                hint: "Add calendar item",
                click: () => onAddRow(isEditableDate ? { [dateProp.id]: todayYmd } : undefined),
              }
        }
        dateClick={(info) => {
          if (readOnlyMode) return;
          onAddRow(isEditableDate ? { [dateProp.id]: info.dateStr.slice(0, 10) } : undefined);
        }}
        eventClick={(info) => {
          onOpenRow(info.event.id);
        }}
        eventDrop={(info) => {
          commitEventDateRange(
            info.event.id,
            info.event.startStr,
            info.event.endStr,
            info.event.allDay,
          );
        }}
        eventResize={(info) => {
          commitEventDateRange(
            info.event.id,
            info.event.startStr,
            info.event.endStr,
            info.event.allDay,
          );
        }}
      />

      {dateProps.length > 1 && onUpdateView && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>Calendar field:</span>
          {dateProps.map((dp) => (
            <button
              key={dp.id}
              type="button"
              onClick={() => onUpdateView({ dateProp: dp.id })}
              className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                dp.id === dateProp.id
                  ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple"
                  : "border-border/70 bg-card hover:text-foreground"
              }`}
            >
              {dp.name}
            </button>
          ))}
        </div>
      )}

      {undatedRows.length > 0 && (
        <div className="rounded-xl border border-border/75 bg-surface/40 px-3 py-2 text-xs">
          <button
            type="button"
            onClick={() => setShowUndated((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-left font-medium text-muted-foreground hover:text-foreground"
          >
            <span>No date ({undatedRows.length})</span>
            <PikaIcon
              icon={showUndated ? ChevronDownIcon : ChevronRightIcon}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
          {showUndated && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {undatedRows.map((r) => (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card px-2 py-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onOpenRow(r.id)}
                    className="inline-flex cursor-pointer items-center gap-1 text-foreground hover:text-brand-purple"
                  >
                    {r.icon && <span>{r.icon}</span>}
                    <span>{r.title || "Untitled"}</span>
                  </button>
                  {isEditableDate && (
                    <button
                      type="button"
                      title={`Schedule ${r.title || "item"} for today`}
                      onClick={() => onUpdateValue(r.id, dateProp.id, todayYmd)}
                      className="ml-1 cursor-pointer rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-brand-purple hover:bg-brand-purple-soft"
                    >
                      + Today
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
