"use client";

import * as React from "react";
import { Virtuoso, VirtuosoGrid } from "react-virtuoso";
import { PikaIcon } from "@pikaicons/react";
import { File02Icon, PlusIcon } from "@pikaicons/core-free";

import { EventCalendar } from "@/components/calendar/event-calendar";
import { Button } from "@/components/ui/button";
import { DbCellValue, DbEmptyState, getNotionColorVars } from "@/components/vault/db-cell-renderer";
import { isModusAssetUrl } from "@/lib/modus-media";
import {
  addDaysToYmd,
  type DbOptionColor,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  formatYmd,
  getRowAccentColor,
  getVisibleProps,
  type ModusDatabaseDoc,
  parseDateRangeValue,
} from "@/lib/modus-db";
import type { FxValue } from "@/lib/modus-db-formula";
import { resolveVaultAssetUrl, type VaultFileRecord } from "@/lib/modus-vault";

interface SharedExtraViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor?: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRow: (preset?: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onClearFilters?: () => void;
}

function LazyGalleryImage({ src }: { src: string }) {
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
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRow,
  onOpenRow,
  onOpenVaultNote,
  onClearFilters,
}: SharedExtraViewProps) {
  const visibleProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );

  const renderListRow = (row: DbRow) => (
    <div
      key={row.id}
      className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 px-3.5 py-2.5 transition-colors last:border-b-0 hover:bg-surface/65"
    >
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
      <div className="flex flex-wrap items-center gap-2">
        {visibleProps.map((prop) => {
          const raw = row.props[prop.id];
          if (
            prop.type !== "formula" &&
            prop.type !== "checkbox" &&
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
                formulaCache={formulaCache}
                vaultFiles={vaultFiles}
                onUpdateValue={onUpdateValue}
                onAddOption={onAddOption}
                onChangeOptionColor={onChangeOptionColor}
                onOpenVaultNote={onOpenVaultNote}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-card/85">
      {rows.length === 0 ? (
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="row"
          onAddRow={() => onAddRow()}
          onClearFilters={onClearFilters}
        />
      ) : (
        <>
          {rows.length > 40 ? (
            <Virtuoso
              data={rows}
              computeItemKey={(_, row) => row.id}
              style={{ height: Math.min(rows.length * 52, 560) }}
              itemContent={(_, row) => renderListRow(row)}
            />
          ) : (
            <div>{rows.map(renderListRow)}</div>
          )}
          <button
            type="button"
            onClick={() => onAddRow()}
            className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-t border-border/50 px-3.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
            <span>New row</span>
          </button>
        </>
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
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onChangeOptionColor,
  onAddRow,
  onOpenRow,
  onOpenVaultNote,
  onClearFilters,
}: SharedExtraViewProps) {
  const visibleProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );

  const gridColsClass =
    view.cardSize === "small"
      ? "grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
      : view.cardSize === "large"
        ? "grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]"
        : "grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]";

  const renderGalleryCard = (row: DbRow) => {
    const imgSrc = extractFirstImageFromMarkdown(row.body);
    const excerpt = stripMarkdownPreview(row.body);
    const accent = getRowAccentColor(doc, row);
    const vars = getNotionColorVars(accent);
    return (
      <article
        key={row.id}
        className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs transition-[border-color,box-shadow] hover:border-brand-purple/45 hover:shadow-sm"
      >
        <button
          type="button"
          onClick={() => onOpenRow(row.id)}
          aria-label={`Open ${row.title || "Untitled"}`}
          style={
            imgSrc
              ? undefined
              : {
                  background: `linear-gradient(135deg, ${vars.bg} 0%, var(--surface) 100%)`,
                }
          }
          className="h-32 w-full cursor-pointer overflow-hidden border-b border-border/60 bg-surface/65 text-left focus-visible:outline-2 focus-visible:outline-brand-purple"
        >
          {imgSrc ? (
            <LazyGalleryImage src={imgSrc} />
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
        <div className="flex flex-1 flex-col gap-2 p-3">
          <button
            type="button"
            onClick={() => onOpenRow(row.id)}
            className="flex cursor-pointer items-center gap-1.5 truncate rounded text-left text-sm font-medium text-foreground group-hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            {row.icon && <span className="shrink-0 text-sm">{row.icon}</span>}
            <span className="truncate">
              {row.title || <span className="text-muted-foreground">Untitled</span>}
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleProps.slice(0, 4).map((prop) => {
              const raw = row.props[prop.id];
              if (
                prop.type !== "formula" &&
                prop.type !== "checkbox" &&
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
                  formulaCache={formulaCache}
                  vaultFiles={vaultFiles}
                  onUpdateValue={onUpdateValue}
                  onAddOption={onAddOption}
                  onChangeOptionColor={onChangeOptionColor}
                  onOpenVaultNote={onOpenVaultNote}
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
          onAddRow={() => onAddRow()}
          onClearFilters={onClearFilters}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.length > 24 ? (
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

      <button
        type="button"
        onClick={() => onAddRow()}
        className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-surface/35 text-xs font-medium text-muted-foreground transition-colors hover:border-brand-purple/50 hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
      >
        <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
        <span>New card</span>
      </button>
    </div>
  );
}

export function DbCalendarView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  onUpdateValue,
  onAddRow,
  onOpenRow,
  onClearFilters,
}: SharedExtraViewProps) {
  const dateProp = React.useMemo(
    () =>
      doc.props.find((p) => p.id === view.dateProp && p.type === "date") ??
      doc.props.find((p) => p.type === "date") ??
      null,
    [doc.props, view.dateProp],
  );

  const [todayYmd] = React.useState(() => formatYmd(new Date()));

  const calendarEvents = React.useMemo(() => {
    if (!dateProp) return [];
    return rows.flatMap((row) => {
      const range = parseDateRangeValue(row.props[dateProp.id]);
      if (!range) return [];
      const start = range.start.slice(0, 10);
      const endIncl = (range.end || range.start).slice(0, 10);
      const accent = getRowAccentColor(doc, row);
      const vars = getNotionColorVars(accent);
      return [
        {
          id: row.id,
          title: row.icon ? `${row.icon} ${row.title || "Untitled"}` : row.title || "Untitled",
          start,
          end: addDaysToYmd(endIncl, 1),
          allDay: true,
          backgroundColor: vars.bg,
          borderColor: vars.fg,
          textColor: vars.fg,
        },
      ];
    });
  }, [dateProp, doc, rows]);

  if (!dateProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Date</strong> property to display items on the Calendar.
      </div>
    );
  }

  const commitEventDateRange = (eventId: string, startStr: string, endStr?: string) => {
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
        events={calendarEvents}
        editable
        selectable
        dayMaxEvents={4}
        height="auto"
        nowIndicator
        addButton={{
          isPrimary: true,
          text: "New",
          hint: "Add calendar item",
          click: () => onAddRow({ [dateProp.id]: todayYmd }),
        }}
        dateClick={(info) => {
          onAddRow({ [dateProp.id]: info.dateStr.slice(0, 10) });
        }}
        eventClick={(info) => {
          onOpenRow(info.event.id);
        }}
        eventDrop={(info) => {
          commitEventDateRange(info.event.id, info.event.startStr, info.event.endStr);
        }}
        eventResize={(info) => {
          commitEventDateRange(info.event.id, info.event.startStr, info.event.endStr);
        }}
      />
    </div>
  );
}
