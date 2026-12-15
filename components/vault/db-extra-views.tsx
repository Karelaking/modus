"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@pikaicons/core-free";

import { DbCellValue } from "@/components/vault/db-cell-renderer";
import { isModusAssetUrl } from "@/lib/modus-media";
import {
  addDaysToYmd,
  type DbOptionColor,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbView,
  formatYmd,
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
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onAddRow: (preset?: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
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
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onAddRow,
  onOpenRow,
  onOpenVaultNote,
}: SharedExtraViewProps) {
  const visibleProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-card/70">
      {rows.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-muted-foreground">No rows yet.</div>
      ) : (
        <ul className="divide-y divide-border/50">
          {rows.map((row) => (
            <li
              key={row.id}
              className="modus-db-row flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-surface/65"
            >
              <button
                type="button"
                onClick={() => onOpenRow(row.id)}
                className="min-w-0 flex-1 cursor-pointer truncate text-left text-sm font-medium text-foreground hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                {row.title || <span className="text-muted-foreground">Untitled</span>}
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
                        onOpenVaultNote={onOpenVaultNote}
                      />
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => onAddRow()}
        className="flex h-9 w-full cursor-pointer items-center gap-1.5 border-t border-border/50 px-3.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface/75 hover:text-brand-purple"
      >
        <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
        <span>New row</span>
      </button>
    </div>
  );
}

export function DbGalleryView({
  doc,
  view,
  rows,
  formulaCache,
  vaultFiles,
  onUpdateValue,
  onAddOption,
  onAddRow,
  onOpenRow,
  onOpenVaultNote,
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

  return (
    <div className={`grid gap-3.5 ${gridColsClass}`}>
      {rows.map((row) => {
        const imgSrc = extractFirstImageFromMarkdown(row.body);
        const excerpt = stripMarkdownPreview(row.body);
        return (
          <article
            key={row.id}
            className="group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs transition-[border-color,box-shadow] hover:border-brand-purple/45 hover:shadow-sm"
          >
            <button
              type="button"
              onClick={() => onOpenRow(row.id)}
              aria-label={`Open ${row.title || "Untitled"}`}
              className="h-32 w-full cursor-pointer overflow-hidden border-b border-border/60 bg-surface/65 text-left focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              {imgSrc ? (
                <LazyGalleryImage src={imgSrc} />
              ) : (
                <div className="line-clamp-4 p-3 text-xs leading-relaxed text-muted-foreground">
                  {excerpt || "No notes yet."}
                </div>
              )}
            </button>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <button
                type="button"
                onClick={() => onOpenRow(row.id)}
                className="cursor-pointer truncate text-left text-sm font-medium text-foreground group-hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
              >
                {row.title || <span className="text-muted-foreground">Untitled</span>}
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
                      onOpenVaultNote={onOpenVaultNote}
                    />
                  );
                })}
              </div>
            </div>
          </article>
        );
      })}

      <button
        type="button"
        onClick={() => onAddRow()}
        className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-surface/35 text-xs font-medium text-muted-foreground transition-colors hover:border-brand-purple/50 hover:bg-surface/75 hover:text-brand-purple"
      >
        <PikaIcon icon={PlusIcon} className="size-4" aria-hidden="true" />
        <span>New card</span>
      </button>
    </div>
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function DbCalendarView({ doc, view, rows, onAddRow, onOpenRow }: SharedExtraViewProps) {
  const dateProp = React.useMemo(
    () =>
      doc.props.find((p) => p.id === view.dateProp && p.type === "date") ??
      doc.props.find((p) => p.type === "date") ??
      null,
    [doc.props, view.dateProp],
  );

  // Ephemeral month cursor (never dirties the `.db.md` file)
  const [monthCursor, setMonthCursor] = React.useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [todayYmd] = React.useState(() => formatYmd(new Date()));

  const rowsByDay = React.useMemo(() => {
    const map = new Map<string, DbRow[]>();
    if (!dateProp) return map;
    for (const row of rows) {
      const range = parseDateRangeValue(row.props[dateProp.id]);
      if (!range) continue;
      const start = range.start.slice(0, 10);
      const end = (range.end || range.start).slice(0, 10);
      let cur = start;
      for (let guard = 0; cur <= end && guard < 180; guard++) {
        const list = map.get(cur) ?? [];
        list.push(row);
        map.set(cur, list);
        cur = addDaysToYmd(cur, 1);
      }
    }
    return map;
  }, [dateProp, rows]);

  if (!dateProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Date</strong> property to display items on the Calendar.
      </div>
    );
  }

  const firstOfMonth = new Date(monthCursor.year, monthCursor.month, 1);
  const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
  const startOffset = firstOfMonth.getDay();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const monthLabel = firstOfMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(monthCursor.year, monthCursor.month + delta, 1);
    setMonthCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{monthLabel}</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card hover:bg-surface"
          >
            <PikaIcon icon={ChevronLeftIcon} className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-surface"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card hover:bg-surface"
          >
            <PikaIcon icon={ChevronRightIcon} className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border/80 bg-card/70">
        <div className="grid grid-cols-7 border-b border-border/70 bg-surface/70">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-1.5 text-center text-[11px] font-medium text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-border/50">
          {Array.from({ length: totalCells }, (_, idx) => {
            const cellDate = new Date(monthCursor.year, monthCursor.month, 1 - startOffset + idx);
            const ymd = formatYmd(cellDate);
            const inMonth = cellDate.getMonth() === monthCursor.month;
            const isToday = ymd === todayYmd;
            const dayRows = rowsByDay.get(ymd) ?? [];

            return (
              <div
                key={ymd}
                className={`group/day flex min-h-24 flex-col gap-1 p-1.5 ${
                  inMonth ? "bg-card/60" : "bg-surface/35 text-muted-foreground/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex size-5 items-center justify-center rounded-full text-[11px] font-medium tabular-nums ${
                      isToday
                        ? "bg-brand-purple text-brand-purple-foreground"
                        : inMonth
                          ? "text-foreground"
                          : "text-muted-foreground/60"
                    }`}
                  >
                    {cellDate.getDate()}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add item on ${ymd}`}
                    onClick={() => onAddRow({ [dateProp.id]: ymd })}
                    className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity group-hover/day:opacity-100 hover:bg-surface hover:text-brand-purple focus-visible:opacity-100"
                  >
                    <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  {dayRows.map((row) => (
                    <button
                      key={`${ymd}:${row.id}`}
                      type="button"
                      onClick={() => onOpenRow(row.id)}
                      className="w-full cursor-pointer truncate rounded border border-border/70 bg-surface/85 px-1.5 py-0.5 text-left text-[11px] font-medium text-foreground hover:border-brand-purple/50 hover:text-brand-purple"
                    >
                      {row.title || "Untitled"}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
