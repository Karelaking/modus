"use client";

import * as React from "react";
import { Virtuoso } from "react-virtuoso";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { PikaIcon } from "@pikaicons/react";
import { CheckTickCircleIcon, PlusIcon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DbCellValue, DbEmptyState, getNotionColorVars } from "@/components/vault/db-cell-renderer";
import {
  addDaysToYmd,
  type DbChartConfig,
  type DbOptionColor,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbTimelineConfig,
  type DbView,
  formatYmd,
  getPropDisplayText,
  getPropOption,
  getRowAccentColor,
  getRowPropValue,
  getVisibleProps,
  isOptionProp,
  type ModusDatabaseDoc,
  parseDateRangeValue,
} from "@/lib/modus-db";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

const TL_UNITS: Record<
  DbTimelineConfig["unit"],
  { label: string; pxPerDay: number; padDays: number }
> = {
  day: { label: "Day", pxPerDay: 38, padDays: 14 },
  week: { label: "Week", pxPerDay: 22, padDays: 28 },
  month: { label: "Month", pxPerDay: 9, padDays: 60 },
  quarter: { label: "Quarter", pxPerDay: 4, padDays: 120 },
  year: { label: "Year", pxPerDay: 1.8, padDays: 240 },
};

function parseYmdDayIndex(ymd: string): number {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return Math.round(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
}

function dayIndexToYmd(idx: number): string {
  const d = new Date(idx * 86400000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export interface DbTimelineViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateView: (patch: Partial<DbView>) => void;
  onAddRowWithPreset: (preset: Record<string, DbPropValue>) => void;
  onOpenRow: (rowId: string) => void;
  onClearFilters?: () => void;
}

export function DbTimelineView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  onUpdateValue,
  onUpdateView,
  onAddRowWithPreset,
  onOpenRow,
  onClearFilters,
}: DbTimelineViewProps) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [todayYmd] = React.useState(() => formatYmd(new Date()));
  const [dragPreview, setDragPreview] = React.useState<{
    rowId: string;
    startIdx: number;
    endIdx: number;
  } | null>(null);

  const tlCfg: DbTimelineConfig = view.timeline ?? { unit: "month", showTable: true };
  const unitSpec = TL_UNITS[tlCfg.unit] ?? TL_UNITS.month;
  const dateProp =
    doc.props.find((p) => p.id === view.dateProp && p.type === "date") ??
    doc.props.find((p) => p.type === "date") ??
    null;

  const todayIdx = React.useMemo(() => parseYmdDayIndex(todayYmd), [todayYmd]);

  const { rangeStart, totalDays } = React.useMemo(() => {
    let minIdx = todayIdx - unitSpec.padDays;
    let maxIdx = todayIdx + unitSpec.padDays;
    if (dateProp) {
      for (const r of rows) {
        const range = parseDateRangeValue(r.props[dateProp.id]);
        if (!range) continue;
        const s = parseYmdDayIndex(range.start);
        const e = parseYmdDayIndex(range.end || range.start);
        if (s - 10 < minIdx) minIdx = s - 10;
        if (e + 14 > maxIdx) maxIdx = e + 14;
      }
    }
    return { rangeStart: minIdx, totalDays: Math.max(30, maxIdx - minIdx + 1) };
  }, [dateProp, rows, todayIdx, unitSpec.padDays]);

  const trackWidth = Math.round(totalDays * unitSpec.pxPerDay);
  const sideWidth = tlCfg.showTable !== false ? 210 : 0;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const todayOffset = (todayIdx - rangeStart) * unitSpec.pxPerDay;
    el.scrollLeft = Math.max(0, todayOffset - el.clientWidth / 3);
  }, [rangeStart, todayIdx, unitSpec.pxPerDay]);

  if (!dateProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Date</strong> property to display items on the Timeline.
      </div>
    );
  }

  const ticks = Array.from({ length: totalDays }, (_, i) => {
    const idx = rangeStart + i;
    const d = new Date(idx * 86400000);
    const dayOfMonth = d.getUTCDate();
    const isMonthStart = dayOfMonth === 1;
    const isQuarterStart = isMonthStart && d.getUTCMonth() % 3 === 0;
    const showLabel =
      tlCfg.unit === "day" ||
      (tlCfg.unit === "week" && (dayOfMonth === 1 || d.getUTCDay() === 1)) ||
      (tlCfg.unit === "month" && isMonthStart) ||
      (tlCfg.unit === "quarter" && isMonthStart) ||
      (tlCfg.unit === "year" && isQuarterStart);
    return {
      idx,
      left: i * unitSpec.pxPerDay,
      isWeekend: d.getUTCDay() === 0 || d.getUTCDay() === 6,
      isMonthStart,
      label: showLabel
        ? isMonthStart
          ? d.toLocaleDateString(
              undefined,
              tlCfg.unit === "year" || tlCfg.unit === "quarter"
                ? { month: "short", year: "2-digit", timeZone: "UTC" }
                : { month: "short", day: "numeric", timeZone: "UTC" },
            )
          : String(dayOfMonth)
        : "",
    };
  });

  const startBarDrag = (
    e: React.PointerEvent,
    row: DbRow,
    mode: "move" | "left" | "right",
    origStart: number,
    origEnd: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    let curStart = origStart;
    let curEnd = origEnd;

    const onMove = (ev: PointerEvent) => {
      const deltaDays = Math.round((ev.clientX - x0) / unitSpec.pxPerDay);
      if (mode === "move") {
        curStart = origStart + deltaDays;
        curEnd = origEnd + deltaDays;
      } else if (mode === "left") {
        curStart = Math.min(origEnd, origStart + deltaDays);
      } else {
        curEnd = Math.max(origStart, origEnd + deltaDays);
      }
      setDragPreview({ rowId: row.id, startIdx: curStart, endIdx: curEnd });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setDragPreview(null);
      if (curStart !== origStart || curEnd !== origEnd) {
        const sStr = dayIndexToYmd(curStart);
        const eStr = dayIndexToYmd(curEnd);
        onUpdateValue(row.id, dateProp.id, curEnd > curStart ? `${sStr}/${eStr}` : sStr);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Timeline Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-xs">
          <legend className="sr-only">Timeline scale</legend>
          {(Object.keys(TL_UNITS) as Array<DbTimelineConfig["unit"]>).map((u) => {
            const active = tlCfg.unit === u;
            return (
              <button
                key={u}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateView({ timeline: { ...tlCfg, unit: u } })}
                className={`inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {TL_UNITS[u].label}
              </button>
            );
          })}
        </fieldset>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const el = scrollRef.current;
              if (!el) return;
              el.scrollTo({
                left: Math.max(0, (todayIdx - rangeStart) * unitSpec.pxPerDay - el.clientWidth / 3),
                behavior: "smooth",
              });
            }}
            className="h-8 text-xs"
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={tlCfg.showTable !== false}
            onClick={() =>
              onUpdateView({ timeline: { ...tlCfg, showTable: tlCfg.showTable === false } })
            }
            className="h-8 text-xs text-muted-foreground hover:text-foreground"
          >
            {tlCfg.showTable !== false ? "Hide sidebar" : "Show sidebar"}
          </Button>
        </div>
      </div>

      {/* Gantt Grid */}
      <div
        ref={scrollRef}
        className="relative w-full overflow-x-auto rounded-xl border border-border/80 bg-card"
      >
        <div style={{ width: `${sideWidth + trackWidth}px` }} className="relative min-w-full">
          {/* Scale Header */}
          <div className="sticky top-0 z-20 flex h-10 border-b border-border/80 bg-surface">
            {sideWidth > 0 && (
              <div
                style={{ width: `${sideWidth}px` }}
                className="sticky left-0 z-30 flex shrink-0 items-center border-r border-border/80 bg-surface px-3 text-xs font-medium text-muted-foreground"
              >
                {doc.props[0]?.name ?? "Item"}
              </div>
            )}
            <div style={{ width: `${trackWidth}px` }} className="relative shrink-0">
              {ticks.map((t) => (
                <div
                  key={t.idx}
                  style={{ left: `${t.left}px` }}
                  className={`absolute top-0 h-full border-l pl-1 text-[11px] leading-10 whitespace-nowrap ${
                    t.idx === todayIdx
                      ? "border-destructive font-semibold text-destructive"
                      : t.isMonthStart
                        ? "border-border font-medium text-foreground"
                        : "border-border/40 text-muted-foreground"
                  }`}
                >
                  {t.label}
                </div>
              ))}
            </div>
          </div>

          {/* Background Grid & Today Line */}
          <div
            style={{ left: `${sideWidth}px`, width: `${trackWidth}px` }}
            className="pointer-events-none absolute top-10 bottom-0 z-0"
          >
            {ticks.map(
              (t) =>
                (t.isWeekend || t.isMonthStart) && (
                  <div
                    key={`bg-${t.idx}`}
                    style={{ left: `${t.left}px`, width: `${unitSpec.pxPerDay}px` }}
                    className={`absolute top-0 bottom-0 ${
                      t.isWeekend ? "bg-surface/40" : ""
                    } ${t.isMonthStart ? "border-l border-border/70" : ""}`}
                  />
                ),
            )}
            <div
              style={{ left: `${(todayIdx - rangeStart) * unitSpec.pxPerDay}px` }}
              className="absolute top-0 bottom-0 z-10 w-0.5 bg-destructive/80"
            />
          </div>

          {/* Rows */}
          {rows.length === 0 ? (
            <div className="relative z-10 bg-card/90">
              <DbEmptyState
                hasActiveFilter={hasActiveFilter}
                itemLabel="timeline item"
                onAddRow={() =>
                  onAddRowWithPreset({ [dateProp.id]: `${todayYmd}/${addDaysToYmd(todayYmd, 2)}` })
                }
                onClearFilters={onClearFilters}
              />
            </div>
          ) : (
            rows.map((row) => {
              const parsed = parseDateRangeValue(row.props[dateProp.id]);
              const preview = dragPreview?.rowId === row.id ? dragPreview : null;
              const sIdx = preview
                ? preview.startIdx
                : parsed
                  ? parseYmdDayIndex(parsed.start)
                  : null;
              const eIdx = preview
                ? preview.endIdx
                : parsed
                  ? parseYmdDayIndex(parsed.end || parsed.start)
                  : null;
              const accent = getRowAccentColor(doc, row);
              const vars = getNotionColorVars(accent);

              return (
                <div
                  key={row.id}
                  className="group relative z-10 flex h-9.5 items-center border-b border-border/50 hover:bg-surface/45"
                >
                  {sideWidth > 0 && (
                    <div
                      style={{ width: `${sideWidth}px` }}
                      className="sticky left-0 z-20 flex h-full shrink-0 items-center justify-between gap-2 border-r border-border/70 bg-card px-3 group-hover:bg-surface"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenRow(row.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded text-left text-xs font-medium text-foreground hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
                      >
                        {row.icon && <span className="shrink-0">{row.icon}</span>}
                        <span className="truncate">{row.title || "Untitled"}</span>
                      </button>
                    </div>
                  )}

                  <div style={{ width: `${trackWidth}px` }} className="relative h-full shrink-0">
                    {sIdx !== null && eIdx !== null ? (
                      <div
                        style={{
                          left: `${(sIdx - rangeStart) * unitSpec.pxPerDay}px`,
                          width: `${Math.max(24, (eIdx - sIdx + 1) * unitSpec.pxPerDay)}px`,
                          backgroundColor: vars.bg,
                          color: vars.fg,
                          borderColor: `color-mix(in oklab, ${vars.fg} 32%, transparent)`,
                        }}
                        className="group/bar absolute top-1.5 flex h-6 items-center rounded-md border text-[11px] font-medium shadow-2xs select-none"
                      >
                        <button
                          type="button"
                          aria-label={`Adjust start date for ${row.title || "Untitled"}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startBarDrag(e, row, "left", sIdx, eIdx);
                          }}
                          className="absolute top-0 bottom-0 left-0 z-10 w-1.5 cursor-ew-resize rounded-l-md border-0 bg-transparent p-0 hover:bg-current/30"
                        />
                        <button
                          type="button"
                          onPointerDown={(e) => startBarDrag(e, row, "move", sIdx, eIdx)}
                          onDoubleClick={() => onOpenRow(row.id)}
                          title="Drag bar to reschedule · Drag edges to resize · Double-click to open"
                          className="flex h-full w-full cursor-grab items-center truncate bg-transparent px-2 text-left text-inherit focus-visible:outline-2 focus-visible:outline-brand-purple active:cursor-grabbing"
                        >
                          <span className="truncate">
                            {row.icon ? `${row.icon} ` : ""}
                            {row.title || "Untitled"}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Adjust end date for ${row.title || "Untitled"}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startBarDrag(e, row, "right", sIdx, eIdx);
                          }}
                          className="absolute top-0 right-0 bottom-0 z-10 w-1.5 cursor-ew-resize rounded-r-md border-0 bg-transparent p-0 hover:bg-current/30"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateValue(
                            row.id,
                            dateProp.id,
                            `${todayYmd}/${addDaysToYmd(todayYmd, 2)}`,
                          )
                        }
                        className="h-full w-full cursor-pointer text-left text-[11px] text-muted-foreground/0 transition-colors hover:bg-surface/40 hover:px-3 hover:text-muted-foreground focus-visible:bg-surface/40 focus-visible:px-3 focus-visible:text-muted-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
                      >
                        + Schedule today
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {rows.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onAddRowWithPreset({ [dateProp.id]: `${todayYmd}/${addDaysToYmd(todayYmd, 2)}` })
              }
              className="flex h-9 w-full cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-muted-foreground hover:bg-surface/75 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
              <span>New timeline item</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const CHART_PALETTE = [
  "var(--notion-t-purple)",
  "var(--notion-t-blue)",
  "var(--notion-t-green)",
  "var(--notion-t-orange)",
  "var(--notion-t-pink)",
  "var(--notion-t-red)",
  "var(--notion-t-yellow)",
  "var(--notion-t-gray)",
] as const;

export function DbChartView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  onUpdateView,
  onClearFilters,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  onUpdateView: (patch: Partial<DbView>) => void;
  onClearFilters?: () => void;
}) {
  const cfg: DbChartConfig = React.useMemo(
    () => ({
      kind: view.chart?.kind ?? "bar",
      xProp:
        view.chart?.xProp ??
        doc.props.find((p) => p.type === "status" || p.type === "select")?.id ??
        doc.props[0]?.id,
      yProp: view.chart?.yProp ?? "count",
      agg: view.chart?.agg ?? "count",
    }),
    [doc.props, view.chart],
  );

  const xProp = doc.props.find((p) => p.id === cfg.xProp) ?? doc.props[0];
  const numericProps = React.useMemo(
    () => doc.props.filter((p) => p.type === "number" || p.type === "formula"),
    [doc.props],
  );
  const yProp = numericProps.find((p) => p.id === cfg.yProp) ?? null;

  const data = React.useMemo(() => {
    if (!xProp) return [];
    const groups = new Map<
      string,
      { label: string; color: string; nums: number[]; count: number }
    >();

    const ensureBucket = (key: string, label: string, color: string) => {
      let b = groups.get(key);
      if (!b) {
        b = { label, color, nums: [], count: 0 };
        groups.set(key, b);
      }
      return b;
    };

    if (isOptionProp(xProp.type)) {
      for (const opt of xProp.options ?? []) {
        ensureBucket(opt.id, opt.name, getNotionColorVars(opt.color).fg);
      }
    }

    for (const row of rows) {
      const rawVal = getRowPropValue(doc, row, xProp, formulaCache);
      const keys =
        xProp.type === "multi_select" && Array.isArray(rawVal)
          ? rawVal.length > 0
            ? rawVal
            : ["__empty__"]
          : [rawVal == null || rawVal === "" ? "__empty__" : String(rawVal)];

      const numVal =
        yProp && cfg.agg !== "count"
          ? Number(getRowPropValue(doc, row, yProp, formulaCache))
          : null;

      for (const key of keys) {
        let label = "Empty";
        let color: string = CHART_PALETTE[groups.size % CHART_PALETTE.length];
        if (key !== "__empty__") {
          if (isOptionProp(xProp.type)) {
            const opt = getPropOption(xProp, key);
            label = opt?.name ?? key;
            color = opt ? getNotionColorVars(opt.color).fg : color;
          } else {
            label = getPropDisplayText(doc, row, xProp, formulaCache) || key;
          }
        }
        const bucket = ensureBucket(key, label, color);
        bucket.count += 1;
        if (numVal !== null && Number.isFinite(numVal)) {
          bucket.nums.push(numVal);
        }
      }
    }

    return Array.from(groups.values())
      .filter((b) => b.count > 0)
      .map((b) => {
        let value = b.count;
        if (cfg.agg !== "count" && b.nums.length > 0) {
          if (cfg.agg === "sum") value = b.nums.reduce((a, c) => a + c, 0);
          else if (cfg.agg === "avg")
            value = Math.round((b.nums.reduce((a, c) => a + c, 0) / b.nums.length) * 100) / 100;
          else if (cfg.agg === "min") value = Math.min(...b.nums);
          else if (cfg.agg === "max") value = Math.max(...b.nums);
        }
        return { name: b.label, value, fill: b.color };
      });
  }, [cfg.agg, doc, formulaCache, rows, xProp, yProp]);

  const chartConfig = React.useMemo(
    () => ({
      value: {
        label: cfg.agg === "count" ? "Count" : `${cfg.agg.toUpperCase()} (${yProp?.name ?? ""})`,
        color: "var(--brand-purple)",
      },
    }),
    [cfg.agg, yProp?.name],
  );

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border/80 bg-card/85 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/60 pb-3">
        <fieldset className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-xs">
          <legend className="sr-only">Chart type</legend>
          {(
            [
              { id: "bar", label: "Bar" },
              { id: "hbar", label: "Horizontal" },
              { id: "line", label: "Line" },
              { id: "donut", label: "Donut" },
            ] as const
          ).map((k) => {
            const active = cfg.kind === k.id;
            return (
              <button
                key={k.id}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateView({ chart: { ...cfg, kind: k.id } })}
                className={`inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {k.label}
              </button>
            );
          })}
        </fieldset>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="flex items-center gap-1.5 text-muted-foreground">
            <span>Group</span>
            <NativeSelect
              size="sm"
              aria-label="Chart group by property"
              value={xProp?.id ?? ""}
              onChange={(e) => onUpdateView({ chart: { ...cfg, xProp: e.target.value } })}
              className="text-xs text-foreground"
            >
              {doc.props.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>

          <label className="flex items-center gap-1.5 text-muted-foreground">
            <span>Metric</span>
            <NativeSelect
              size="sm"
              aria-label="Chart metric"
              value={cfg.agg === "count" ? "count" : `${cfg.agg}:${cfg.yProp ?? ""}`}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "count") {
                  onUpdateView({ chart: { ...cfg, agg: "count", yProp: "count" } });
                } else {
                  const [agg, yId] = val.split(":");
                  onUpdateView({
                    chart: { ...cfg, agg: agg as DbChartConfig["agg"], yProp: yId },
                  });
                }
              }}
              className="text-xs text-foreground"
            >
              <NativeSelectOption value="count">Row count</NativeSelectOption>
              {numericProps.map((np) => (
                <React.Fragment key={np.id}>
                  <NativeSelectOption value={`sum:${np.id}`}>Sum of {np.name}</NativeSelectOption>
                  <NativeSelectOption value={`avg:${np.id}`}>
                    Average of {np.name}
                  </NativeSelectOption>
                  <NativeSelectOption value={`max:${np.id}`}>Max of {np.name}</NativeSelectOption>
                </React.Fragment>
              ))}
            </NativeSelect>
          </label>
        </div>
      </div>

      {data.length === 0 ? (
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="data point"
          onClearFilters={onClearFilters}
        />
      ) : (
        <ChartContainer config={chartConfig} className="h-72 w-full">
          {cfg.kind === "donut" ? (
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent />} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={56}
                outerRadius={96}
                paddingAngle={3}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          ) : cfg.kind === "line" ? (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis fontSize={11} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--brand-purple)"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "var(--brand-purple)" }}
              />
            </LineChart>
          ) : cfg.kind === "hbar" ? (
            <BarChart data={data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" fontSize={11} allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={110} fontSize={11} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis fontSize={11} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ChartContainer>
      )}
    </div>
  );
}

export function DbFormView({
  doc,
  view,
  onSubmitNewRow,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  onSubmitNewRow: (title: string, preset: Record<string, DbPropValue>) => void;
}) {
  const editableProps = React.useMemo(
    () =>
      doc.props.filter(
        (p) =>
          p.type !== "created_time" &&
          p.type !== "last_edited_time" &&
          p.type !== "formula" &&
          p.type !== "unique_id" &&
          p.type !== "relation",
      ),
    [doc.props],
  );

  const [titleVal, setTitleVal] = React.useState("");
  const [values, setValues] = React.useState<Record<string, DbPropValue>>({});
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleVal.trim()) return;
    onSubmitNewRow(titleVal.trim(), values);
    setTitleVal("");
    setValues({});
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <span className="flex size-11 items-center justify-center rounded-full bg-success/12 text-success">
          <PikaIcon icon={CheckTickCircleIcon} className="size-6" aria-hidden="true" />
        </span>
        <h3 className="font-heading text-lg font-semibold text-foreground">Response recorded</h3>
        <p className="text-xs text-muted-foreground">
          Your entry has been saved directly into <strong>{doc.title}</strong>.
        </p>
        <Button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-1 rounded-lg bg-brand-purple text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
        >
          Submit another response
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex max-w-xl flex-col gap-4 rounded-2xl border border-border/80 bg-card p-6 shadow-xs"
    >
      <div className="space-y-1 border-b border-border/60 pb-3">
        <h3 className="font-heading text-lg font-semibold text-foreground">
          {view.form?.title || `${doc.title} Form`}
        </h3>
        <p className="text-xs text-muted-foreground">
          {view.form?.description ||
            "Fill out the fields below to add a new row with active defaults & automations."}
        </p>
      </div>

      {editableProps.map((prop) => {
        if (prop.type === "title") {
          const inputId = `db-form-${prop.id}`;
          return (
            <div key={prop.id} className="space-y-1.5">
              <label htmlFor={inputId} className="text-xs font-medium text-foreground">
                {prop.name} <span className="text-destructive">*</span>
              </label>
              <Input
                id={inputId}
                required
                value={titleVal}
                onChange={(e) => setTitleVal(e.target.value)}
                placeholder="Enter title…"
                className="text-sm"
              />
            </div>
          );
        }

        const cur = values[prop.id];
        const fieldId = `db-form-${prop.id}`;
        return (
          <div key={prop.id} className="space-y-1.5">
            {isOptionProp(prop.type) ? (
              <span className="block text-xs font-medium text-foreground">{prop.name}</span>
            ) : (
              <label htmlFor={fieldId} className="text-xs font-medium text-foreground">
                {prop.name}
              </label>
            )}
            {prop.type === "checkbox" ? (
              <label
                htmlFor={fieldId}
                className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
              >
                <Checkbox
                  id={fieldId}
                  checked={Boolean(cur)}
                  onCheckedChange={(checked) =>
                    setValues((p) => ({ ...p, [prop.id]: Boolean(checked) }))
                  }
                  className="data-checked:border-brand-purple data-checked:bg-brand-purple data-checked:text-brand-purple-foreground"
                />
                <span>Yes</span>
              </label>
            ) : isOptionProp(prop.type) ? (
              <div className="flex flex-wrap gap-1.5">
                {(prop.options ?? []).map((opt) => {
                  const selected =
                    prop.type === "multi_select"
                      ? Array.isArray(cur) && cur.includes(opt.id)
                      : cur === opt.id;
                  const vars = getNotionColorVars(opt.color);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        if (prop.type === "multi_select") {
                          const list = Array.isArray(cur) ? cur : [];
                          setValues((p) => ({
                            ...p,
                            [prop.id]: selected
                              ? list.filter((x) => x !== opt.id)
                              : [...list, opt.id],
                          }));
                        } else {
                          setValues((p) => ({ ...p, [prop.id]: selected ? "" : opt.id }));
                        }
                      }}
                      style={{
                        backgroundColor: vars.bg,
                        color: vars.fg,
                      }}
                      className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-shadow focus-visible:outline-2 focus-visible:outline-brand-purple ${
                        selected
                          ? "border-brand-purple ring-2 ring-brand-purple/30"
                          : "border-transparent hover:border-border"
                      }`}
                    >
                      {opt.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <Input
                id={fieldId}
                type={
                  prop.type === "date"
                    ? "date"
                    : prop.type === "number"
                      ? "number"
                      : prop.type === "email"
                        ? "email"
                        : prop.type === "url"
                          ? "url"
                          : "text"
                }
                value={cur == null ? "" : String(cur)}
                onChange={(e) =>
                  setValues((p) => ({
                    ...p,
                    [prop.id]:
                      prop.type === "number"
                        ? e.target.value === ""
                          ? null
                          : Number(e.target.value)
                        : e.target.value,
                  }))
                }
                className="text-xs"
              />
            )}
          </div>
        );
      })}

      <Button
        type="submit"
        className="mt-2 w-full rounded-lg bg-brand-purple text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
      >
        Submit entry
      </Button>
    </form>
  );
}

export function DbFeedView({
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
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  vaultFiles: VaultFileRecord[];
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onAddOption: (propId: string, name: string, color?: DbOptionColor) => DbSelectOption | null;
  onChangeOptionColor: (propId: string, optionId: string, color: DbOptionColor) => void;
  onAddRow: () => void;
  onOpenRow: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onClearFilters?: () => void;
}) {
  const shownProps = React.useMemo(
    () => getVisibleProps(doc, view).filter((p) => p.type !== "title"),
    [doc, view],
  );

  const renderFeedCard = (row: DbRow) => {
    const accent = getRowAccentColor(doc, row);
    const vars = getNotionColorVars(accent);
    return (
      <article
        key={row.id}
        className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-brand-purple/40"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpenRow(row.id)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded text-left font-heading text-base font-semibold text-foreground hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-brand-purple"
          >
            {accent !== "default" && (
              <span
                aria-hidden="true"
                style={{ backgroundColor: vars.fg }}
                className="size-2 shrink-0 rounded-full"
              />
            )}
            {row.icon && <span className="shrink-0">{row.icon}</span>}
            <span className="truncate">{row.title || "Untitled"}</span>
          </button>
          <time
            dateTime={row.updatedAt}
            className="shrink-0 text-[11px] tabular-nums text-muted-foreground"
          >
            {new Date(row.updatedAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </time>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shownProps.map((prop) => {
            const raw = row.props[prop.id];
            if (
              prop.type !== "formula" &&
              prop.type !== "checkbox" &&
              (raw == null || raw === "" || (Array.isArray(raw) && raw.length === 0))
            ) {
              return null;
            }
            return (
              <div key={prop.id} className="inline-flex items-center gap-1 text-xs">
                <span className="text-[11px] text-muted-foreground">{prop.name}:</span>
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

        {view.feed?.showBody !== false && row.body.trim() && (
          <p className="line-clamp-4 whitespace-pre-line rounded-lg bg-surface/65 p-3 text-xs leading-relaxed text-muted-foreground">
            {row.body.trim()}
          </p>
        )}
      </article>
    );
  };

  if (rows.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-xl border border-dashed border-border/80 bg-surface/35">
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="update"
          onAddRow={onAddRow}
          onClearFilters={onClearFilters}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3.5">
      {rows.length > 25 ? (
        <Virtuoso
          data={rows}
          computeItemKey={(_, row) => row.id}
          style={{ height: "min(68vh, 660px)" }}
          itemContent={(_, row) => <div className="pb-3.5 pr-1">{renderFeedCard(row)}</div>}
        />
      ) : (
        rows.map(renderFeedCard)
      )}

      <Button
        type="button"
        variant="outline"
        onClick={onAddRow}
        className="h-9 gap-1.5 border-dashed text-xs text-muted-foreground hover:text-brand-purple"
      >
        <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
        <span>Add update</span>
      </Button>
    </div>
  );
}
