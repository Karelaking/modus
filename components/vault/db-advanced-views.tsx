"use client";

import * as React from "react";
import { Virtuoso } from "react-virtuoso";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckTickCircleIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MultipleCrossCancelIcon,
  PlusIcon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DbCellValue, DbEmptyState, getNotionColorVars } from "@/components/vault/db-cell-renderer";
import { DbRowActionsMenu } from "@/components/vault/db-row-peek";
import {
  DB_PROP_LABELS,
  DB_READONLY_PROPS,
  DB_STATUS_GROUP_LABELS,
  type DbChartConfig,
  type DbExternalDbMap,
  type DbFormField,
  type DbOptionColor,
  type DbPerson,
  type DbProperty,
  type DbPropValue,
  type DbRow,
  type DbSelectOption,
  type DbStatusGroup,
  type DbTimelineConfig,
  type DbView,
  effectivePropType,
  formatYmd,
  getFileItems,
  getPersonName,
  getPropDisplayText,
  getPropOption,
  getRelationRows,
  getRowAccentColor,
  getRowPropValue,
  getVisibleProps,
  isOptionProp,
  type ModusDatabaseDoc,
  parseDateRangeValue,
} from "@/lib/modus-db";
import {
  buildDbGroups,
  buildSubitemSequence,
  buildSubitemTree,
  getRowBlockers,
  type SubitemSequenceItem,
} from "@/lib/modus-db-features";
import type { FxValue } from "@/lib/modus-db-formula";
import type { VaultFileRecord } from "@/lib/modus-vault";

const TL_UNITS: Record<
  DbTimelineConfig["unit"],
  { label: string; pxPerDay: number; padDays: number; stepDays: number }
> = {
  day: { label: "Day", pxPerDay: 38, padDays: 14, stepDays: 14 },
  week: { label: "Week", pxPerDay: 22, padDays: 28, stepDays: 28 },
  month: { label: "Month", pxPerDay: 9, padDays: 60, stepDays: 60 },
  quarter: { label: "Quarter", pxPerDay: 4, padDays: 120, stepDays: 90 },
  year: { label: "Year", pxPerDay: 1.8, padDays: 240, stepDays: 180 },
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

function getBarSpanForRow(
  row: DbRow,
  startPropId: string,
  endPropId?: string,
): { startIdx: number; endIdx: number } | null {
  const sRange = parseDateRangeValue(row.props[startPropId]);
  if (!sRange) return null;
  const sIdx = parseYmdDayIndex(sRange.start);
  if (endPropId && endPropId !== startPropId) {
    const eRange = parseDateRangeValue(row.props[endPropId]);
    if (eRange) {
      const eIdx = parseYmdDayIndex(eRange.end || eRange.start);
      return eIdx < sIdx ? { startIdx: eIdx, endIdx: sIdx } : { startIdx: sIdx, endIdx: eIdx };
    }
  }
  const eIdx = parseYmdDayIndex(sRange.end || sRange.start);
  return eIdx < sIdx ? { startIdx: eIdx, endIdx: sIdx } : { startIdx: sIdx, endIdx: eIdx };
}

function buildDependencyPath(x1: number, y1: number, x2: number, y2: number, rowH: number): string {
  const k = 10;
  const r = (n: number) => Math.round(n * 10) / 10;
  if (x2 - k >= x1 + k) {
    return `M${r(x1)},${r(y1)}H${r(x1 + k)}V${r(y2)}H${r(x2)}`;
  }
  const midY = y1 + (y2 >= y1 ? 1 : -1) * (rowH / 2);
  return `M${r(x1)},${r(y1)}H${r(x1 + k)}V${r(midY)}H${r(x2 - k)}V${r(y2)}H${r(x2)}`;
}

export interface DbTimelineViewProps {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  searchActive?: boolean;
  formulaCache?: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  vaultFiles?: VaultFileRecord[];
  readOnlyMode?: boolean;
  onUpdateValue: (rowId: string, propId: string, nextVal: DbPropValue) => void;
  onUpdateTimelineSpan?: (rowId: string, startYmd: string, endYmd: string) => void;
  onLinkDependency?: (predId: string, succId: string) => void;
  onUnlinkDependency?: (predId: string, succId: string) => void;
  onToggleSubOpen?: (rowId: string) => void;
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
  searchActive = false,
  formulaCache,
  externalDbs,
  vaultFiles = [],
  readOnlyMode = false,
  onUpdateValue,
  onUpdateTimelineSpan,
  onLinkDependency,
  onUnlinkDependency,
  onToggleSubOpen,
  onUpdateView,
  onAddRowWithPreset,
  onOpenRow,
  onClearFilters,
}: DbTimelineViewProps) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const barMovedRef = React.useRef(false);
  const wheelPanCooldownRef = React.useRef(0);
  const [todayYmd] = React.useState(() => formatYmd(new Date()));
  const [panDays, setPanDays] = React.useState(0);
  const [timelineNotice, setTimelineNotice] = React.useState("");
  const [dragPreview, setDragPreview] = React.useState<{
    rowId: string;
    startIdx: number;
    endIdx: number;
  } | null>(null);
  const [depLinkDrag, setDepLinkDrag] = React.useState<{
    fromRowId: string;
    fromX: number;
    fromY: number;
    curX: number;
    curY: number;
    hoverRowId: string | null;
  } | null>(null);

  const tlCfg: DbTimelineConfig = view.timeline ?? { unit: "month", showTable: true };
  const unitSpec = TL_UNITS[tlCfg.unit] ?? TL_UNITS.month;
  const dateProps = React.useMemo(() => doc.props.filter((p) => p.type === "date"), [doc.props]);
  const dateProp = dateProps.find((p) => p.id === view.dateProp) ?? dateProps[0] ?? null;
  const endProp =
    tlCfg.endProp && tlCfg.endProp !== dateProp?.id
      ? (dateProps.find((p) => p.id === tlCfg.endProp) ?? null)
      : null;

  const extraSideCols = React.useMemo(
    () =>
      (tlCfg.cols ?? [])
        .map((id) => doc.props.find((p) => p.id === id))
        .filter((p): p is DbProperty => Boolean(p && p.id !== "title")),
    [doc.props, tlCfg.cols],
  );

  const todayIdx = React.useMemo(() => parseYmdDayIndex(todayYmd), [todayYmd]);

  const { rangeStart, totalDays } = React.useMemo(() => {
    let minIdx = todayIdx - unitSpec.padDays + panDays;
    let maxIdx = todayIdx + unitSpec.padDays + panDays;
    if (dateProp) {
      for (const r of rows) {
        const span = getBarSpanForRow(r, dateProp.id, endProp?.id);
        if (!span) continue;
        if (span.startIdx - 10 < minIdx) minIdx = span.startIdx - 10;
        if (span.endIdx + 14 > maxIdx) maxIdx = span.endIdx + 14;
      }
    }
    return { rangeStart: minIdx, totalDays: Math.max(30, maxIdx - minIdx + 1) };
  }, [dateProp, endProp?.id, panDays, rows, todayIdx, unitSpec.padDays]);

  const sideColsW = extraSideCols.length * 105;
  const sideWidth = tlCfg.showTable !== false ? 210 + sideColsW : 0;
  const trackWidth = Math.round(totalDays * unitSpec.pxPerDay);
  const ROW_H = 40;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el || panDays !== 0) return;
    const todayOffset = (todayIdx - rangeStart) * unitSpec.pxPerDay;
    el.scrollLeft = Math.max(0, todayOffset - el.clientWidth / 3);
  }, [panDays, rangeStart, todayIdx, unitSpec.pxPerDay]);

  // Swap vertical mouse-wheel scrolling to horizontal left-right panning over the Timeline grid
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      const inSidebar = Boolean(targetEl?.closest("[data-tl-sidebar='true']"));
      const hasVerticalOverflow = el.scrollHeight > el.clientHeight + 2;

      // Keep vertical scroll inside the frozen Task column when tall; Shift+Wheel always pans horizontally
      if (
        inSidebar &&
        hasVerticalOverflow &&
        !e.shiftKey &&
        Math.abs(e.deltaY) >= Math.abs(e.deltaX)
      ) {
        return;
      }

      const scale = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? el.clientWidth * 0.85 : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;
      const deltaPx = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (deltaPx === 0) return;

      e.preventDefault();
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const nextScroll = el.scrollLeft + deltaPx;
      const now = Date.now();
      const step = Math.max(7, Math.round(unitSpec.stepDays / 2));

      if (nextScroll < -2 && now - wheelPanCooldownRef.current > 140) {
        wheelPanCooldownRef.current = now;
        setPanDays((d) => d - step);
        window.requestAnimationFrame(() => {
          el.scrollLeft = Math.max(0, step * unitSpec.pxPerDay + deltaPx);
        });
        return;
      }

      if (nextScroll > maxScroll + 2 && now - wheelPanCooldownRef.current > 140) {
        wheelPanCooldownRef.current = now;
        setPanDays((d) => d + step);
        return;
      }

      el.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [unitSpec.pxPerDay, unitSpec.stepDays]);

  const subTree = React.useMemo(() => buildSubitemTree(doc), [doc]);
  const groupProp = React.useMemo(
    () => (view.group ? (doc.props.find((p) => p.id === view.group) ?? null) : null),
    [doc.props, view.group],
  );

  const timelineItems = React.useMemo(() => {
    if (groupProp) {
      const buckets = buildDbGroups(doc, groupProp, view.groupCfg ?? {}, rows, {
        formulaCache,
        externalDbs,
      });
      const out: Array<
        { kind: "group"; label: string; key: string } | { kind: "row"; seq: SubitemSequenceItem }
      > = [];
      for (const g of buckets) {
        out.push({ kind: "group", label: g.label, key: g.key });
        for (const r of g.rows) {
          out.push({
            kind: "row",
            seq: { type: "row", row: r, depth: 0, kidsCount: 0, open: false, ghost: false },
          });
        }
      }
      return out;
    }
    if (tlCfg.showTable === false) {
      return rows.map((r) => ({
        kind: "row" as const,
        seq: { type: "row" as const, row: r, depth: 0, kidsCount: 0, open: false, ghost: false },
      }));
    }
    return buildSubitemSequence(doc, view, rows, {
      allowGhostParents: true,
      includeAddRow: false,
      searchActive,
    })
      .filter((s) => s.type === "row" && Boolean(s.row))
      .map((seq) => ({ kind: "row" as const, seq }));
  }, [doc, externalDbs, formulaCache, groupProp, rows, searchActive, tlCfg.showTable, view]);

  // Row index map for orthogonal dependency SVG arrows
  const rowIndexMap = React.useMemo(() => {
    const map = new Map<string, number>();
    timelineItems.forEach((item, idx) => {
      if (item.kind === "row" && item.seq.row) map.set(item.seq.row.id, idx);
    });
    return map;
  }, [timelineItems]);

  if (!dateProp) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Add a <strong>Date</strong> property to display items on the Timeline.
      </div>
    );
  }

  const commitSpan = (rowId: string, startIdx: number, endIdx: number) => {
    const startYmd = dayIndexToYmd(startIdx);
    const endYmd = dayIndexToYmd(endIdx);
    if (onUpdateTimelineSpan) {
      onUpdateTimelineSpan(rowId, startYmd, endYmd);
      return;
    }
    if (endProp) {
      onUpdateValue(rowId, dateProp.id, startYmd);
      onUpdateValue(rowId, endProp.id, endYmd);
    } else {
      onUpdateValue(rowId, dateProp.id, endYmd !== startYmd ? `${startYmd}/${endYmd}` : startYmd);
    }
  };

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
    if (readOnlyMode) return;
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    let curStart = origStart;
    let curEnd = origEnd;
    let canceled = false;
    barMovedRef.current = false;
    setDragPreview({ rowId: row.id, startIdx: origStart, endIdx: origEnd });

    const onMove = (ev: PointerEvent) => {
      if (canceled) return;
      if (Math.abs(ev.clientX - x0) > 4) barMovedRef.current = true;
      const deltaDays = Math.round((ev.clientX - x0) / unitSpec.pxPerDay);
      if (mode === "move") {
        curStart = origStart + deltaDays;
        curEnd = origEnd + deltaDays;
      } else if (mode === "left") {
        curStart = Math.min(origEnd, origStart + deltaDays);
        curEnd = origEnd;
      } else {
        curStart = origStart;
        curEnd = Math.max(origStart, origEnd + deltaDays);
      }
      setDragPreview({ rowId: row.id, startIdx: curStart, endIdx: curEnd });
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey, true);
      setDragPreview(null);
      window.requestAnimationFrame(() => {
        barMovedRef.current = false;
      });
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        canceled = true;
        cleanup();
      }
    };

    const onUp = () => {
      cleanup();
      if (!canceled && (curStart !== origStart || curEnd !== origEnd)) {
        commitSpan(row.id, curStart, curEnd);
        setTimelineNotice(
          `Updated ${row.title || "Untitled"} to ${dayIndexToYmd(curStart)} through ${dayIndexToYmd(curEnd)}`,
        );
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey, true);
  };

  const startDepDotDrag = (e: React.PointerEvent, fromRowId: string, xPx: number, yPx: number) => {
    if (readOnlyMode || !onLinkDependency) return;
    e.preventDefault();
    e.stopPropagation();
    let latestTarget: string | null = null;
    setDepLinkDrag({ fromRowId, fromX: xPx, fromY: yPx, curX: xPx, curY: yPx, hoverRowId: null });

    const onMove = (ev: PointerEvent) => {
      const container = scrollRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const curX = ev.clientX - rect.left + container.scrollLeft - sideWidth;
      const curY = ev.clientY - rect.top + container.scrollTop - 36;
      const el = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest<HTMLElement>("[data-tl-row]");
      const targetId = el?.dataset.tlRow ?? null;
      latestTarget = targetId && targetId !== fromRowId ? targetId : null;
      setDepLinkDrag({
        fromRowId,
        fromX: xPx,
        fromY: yPx,
        curX,
        curY,
        hoverRowId: latestTarget,
      });
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey, true);
      setDepLinkDrag(null);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        latestTarget = null;
        cleanup();
      }
    };

    const onUp = () => {
      const target = latestTarget;
      cleanup();
      if (target) onLinkDependency(fromRowId, target);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey, true);
  };

  const todayLeftPx = (todayIdx - rangeStart) * unitSpec.pxPerDay;
  const showDeps = Boolean(doc.deps && tlCfg.showDeps !== false);
  const unitOrder: DbTimelineConfig["unit"][] = ["year", "quarter", "month", "week", "day"];

  const jumpToToday = () => {
    setPanDays(0);
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({
        left: Math.max(0, todayLeftPx - el.clientWidth / 3),
        behavior: "smooth",
      });
    }
    setTimelineNotice("Centered timeline on Today");
  };

  const handleViewportKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }

    const el = scrollRef.current;
    if (!el) return;

    // Only capture ArrowLeft/ArrowRight on viewport itself (bars & handles handle their own arrows)
    if (e.target === el && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const pxStep = e.shiftKey ? 280 : 110;
      const dir = e.key === "ArrowLeft" ? -1 : 1;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (dir < 0 && el.scrollLeft <= 2) {
        setPanDays((d) => d - unitSpec.stepDays);
      } else if (dir > 0 && el.scrollLeft >= maxScroll - 2) {
        setPanDays((d) => d + unitSpec.stepDays);
      } else {
        el.scrollBy({ left: dir * pxStep, behavior: "smooth" });
      }
      return;
    }

    if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      const step = e.key === "[" ? -unitSpec.stepDays : unitSpec.stepDays;
      setPanDays((d) => d + step);
      setTimelineNotice(step < 0 ? "Panned timeline backward" : "Panned timeline forward");
    } else if (e.key === "t" || e.key === "T" || (e.target === el && e.key === "Home")) {
      e.preventDefault();
      jumpToToday();
    } else if (e.key === "+" || e.key === "=") {
      const idx = unitOrder.indexOf(tlCfg.unit);
      if (idx < unitOrder.length - 1) {
        e.preventDefault();
        const nextUnit = unitOrder[idx + 1];
        onUpdateView({ timeline: { ...tlCfg, unit: nextUnit } });
        setTimelineNotice(`Zoomed timeline to ${TL_UNITS[nextUnit].label}`);
      }
    } else if (e.key === "-" || e.key === "_") {
      const idx = unitOrder.indexOf(tlCfg.unit);
      if (idx > 0) {
        e.preventDefault();
        const nextUnit = unitOrder[idx - 1];
        onUpdateView({ timeline: { ...tlCfg, unit: nextUnit } });
        setTimelineNotice(`Zoomed timeline to ${TL_UNITS[nextUnit].label}`);
      }
    } else if (!readOnlyMode && e.target === el && (e.key === "n" || e.key === "N")) {
      e.preventDefault();
      onAddRowWithPreset({ [dateProp.id]: todayYmd });
    }
  };

  return (
    <section aria-label="Timeline database view" className="flex flex-col gap-2">
      <div className="sr-only" aria-live="polite">
        {timelineNotice}
      </div>

      {/* Timeline Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(TL_UNITS) as DbTimelineConfig["unit"][]).map((unit) => (
            <button
              key={unit}
              type="button"
              aria-pressed={tlCfg.unit === unit}
              onClick={() => {
                onUpdateView({ timeline: { ...tlCfg, unit } });
                setTimelineNotice(`Switched timeline scale to ${TL_UNITS[unit].label}`);
              }}
              className={`cursor-pointer rounded-md border px-2 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                tlCfg.unit === unit
                  ? "border-brand-purple/50 bg-brand-purple-soft text-brand-purple"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {TL_UNITS[unit].label}
            </button>
          ))}
          <div className="ml-1 flex items-center gap-0.5">
            <button
              type="button"
              title="Pan backward ([)"
              aria-label="Pan backward"
              onClick={() => {
                setPanDays((d) => d - unitSpec.stepDays);
                setTimelineNotice("Panned timeline backward");
              }}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={ChevronLeftIcon} className="size-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Center on Today (T)"
              onClick={jumpToToday}
              className="cursor-pointer rounded-md border border-border bg-card px-2 py-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              Today
            </button>
            <button
              type="button"
              title="Pan forward (])"
              aria-label="Pan forward"
              onClick={() => {
                setPanDays((d) => d + unitSpec.stepDays);
                setTimelineNotice("Panned timeline forward");
              }}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-purple"
            >
              <PikaIcon icon={ChevronRightIcon} className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <span className="hidden text-[11px] text-muted-foreground/80 lg:inline">
            Scroll wheel pans left/right · ←/→ pan · +/− zoom · T today
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dateProps.length > 1 && (
            <NativeSelect
              size="sm"
              aria-label="End date property"
              value={tlCfg.endProp ?? ""}
              onChange={(e) =>
                onUpdateView({
                  timeline: { ...tlCfg, endProp: e.target.value || undefined },
                })
              }
              className="h-7 text-xs"
            >
              <NativeSelectOption value="">Single range ({dateProp.name})</NativeSelectOption>
              {dateProps
                .filter((p) => p.id !== dateProp.id)
                .map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    End: {p.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onUpdateView({ timeline: { ...tlCfg, showTable: tlCfg.showTable === false } })
            }
            className="h-7 text-xs"
          >
            {tlCfg.showTable !== false ? "Hide sidebar" : "Show sidebar"}
          </Button>
          {!readOnlyMode && (
            <Button
              type="button"
              size="sm"
              onClick={() => onAddRowWithPreset({ [dateProp.id]: todayYmd })}
              className="h-7 gap-1 bg-brand-purple px-2.5 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
            >
              <PikaIcon icon={PlusIcon} className="size-3" aria-hidden="true" />
              <span>New</span>
            </Button>
          )}
        </div>
      </div>

      {/* Gantt Grid (Wheel pans left/right; Shift+Wheel always horizontal) */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <div
        ref={scrollRef}
        tabIndex={0}
        onKeyDown={handleViewportKeyDown}
        aria-label="Timeline canvas. Scroll mouse wheel to pan left and right. Use Arrow keys to scroll, Plus and Minus to zoom, and T for Today."
        className="relative max-h-[calc(100vh-18rem)] w-full overflow-auto rounded-xl border border-border/80 bg-card focus-visible:outline-2 focus-visible:outline-brand-purple"
      >
        <div style={{ width: `${sideWidth + trackWidth}px`, minWidth: "100%" }}>
          {/* Timeline Header */}
          <div className="sticky top-0 z-20 flex h-9 border-b border-border/80 bg-surface/95 text-[11px] font-medium text-muted-foreground backdrop-blur-sm">
            {sideWidth > 0 && (
              <div
                data-tl-sidebar="true"
                style={{ width: `${sideWidth}px`, minWidth: `${sideWidth}px` }}
                className="sticky left-0 z-30 flex items-center border-r border-border bg-surface px-3 font-medium shadow-[2px_0_6px_-2px_oklch(0_0_0/0.06)]"
              >
                <span className="w-[185px] shrink-0 truncate">{doc.props[0]?.name ?? "Task"}</span>
                {extraSideCols.map((col) => (
                  <span key={col.id} className="w-[105px] shrink-0 truncate pl-2">
                    {col.name}
                  </span>
                ))}
              </div>
            )}
            <div className="relative flex-1" style={{ width: `${trackWidth}px` }}>
              {ticks.map((t) =>
                t.label ? (
                  <div
                    key={t.idx}
                    style={{ left: `${t.left}px` }}
                    className={`absolute inset-y-0 flex items-center border-l pl-1.5 text-[10px] tabular-nums whitespace-nowrap ${
                      t.isMonthStart
                        ? "border-border font-semibold text-foreground"
                        : "border-border/40"
                    }`}
                  >
                    {t.label}
                  </div>
                ) : null,
              )}
            </div>
          </div>

          {timelineItems.length === 0 ? (
            <DbEmptyState
              hasActiveFilter={hasActiveFilter}
              itemLabel="timeline item"
              onAddRow={
                readOnlyMode ? undefined : () => onAddRowWithPreset({ [dateProp.id]: todayYmd })
              }
              onClearFilters={onClearFilters}
            />
          ) : (
            <div className="relative">
              {/* Orthogonal Dependency SVG Overlay */}
              {showDeps && doc.deps && (
                <svg
                  style={{
                    left: `${sideWidth}px`,
                    width: `${trackWidth}px`,
                    height: `${timelineItems.length * ROW_H}px`,
                  }}
                  className="pointer-events-none absolute top-0 z-10"
                >
                  {timelineItems.map((item) => {
                    if (item.kind !== "row" || !item.seq.row) return null;
                    const pred = item.seq.row;
                    const predIdx = rowIndexMap.get(pred.id);
                    const predSpan = getBarSpanForRow(pred, dateProp.id, endProp?.id);
                    if (predIdx === undefined || !predSpan) return null;
                    const succIds = Array.isArray(pred.props[doc.deps!.blockingProp])
                      ? (pred.props[doc.deps!.blockingProp] as string[])
                      : [];
                    return succIds.map((sid) => {
                      const succ = rows.find((r) => r.id === sid);
                      const succIdx = rowIndexMap.get(sid);
                      const succSpan = succ
                        ? getBarSpanForRow(succ, dateProp.id, endProp?.id)
                        : null;
                      if (!succ || succIdx === undefined || !succSpan) return null;
                      const x1 = (predSpan.endIdx + 1 - rangeStart) * unitSpec.pxPerDay;
                      const y1 = predIdx * ROW_H + ROW_H / 2;
                      const x2 = (succSpan.startIdx - rangeStart) * unitSpec.pxPerDay;
                      const y2 = succIdx * ROW_H + ROW_H / 2;
                      const conflict = succSpan.startIdx <= predSpan.endIdx;
                      const d = buildDependencyPath(x1, y1, x2, y2, ROW_H);
                      return (
                        <g
                          key={`${pred.id}->${sid}`}
                          onClick={(e) => {
                            if (readOnlyMode || !onUnlinkDependency) return;
                            e.stopPropagation();
                            onUnlinkDependency(pred.id, sid);
                          }}
                          className="pointer-events-auto cursor-pointer"
                        >
                          <title>
                            {pred.title || "Untitled"} → {succ.title || "Untitled"}
                            {conflict ? " (Overlapping)" : ""}
                            {!readOnlyMode ? " · Click to unlink" : ""}
                          </title>
                          <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
                          <path
                            d={d}
                            fill="none"
                            stroke={conflict ? "var(--destructive)" : "var(--brand-purple)"}
                            strokeWidth={1.6}
                            strokeOpacity={0.8}
                          />
                          <path
                            d={`M${Math.round(x2)},${Math.round(y2)}l-5,-3.5v7z`}
                            fill={conflict ? "var(--destructive)" : "var(--brand-purple)"}
                          />
                        </g>
                      );
                    });
                  })}
                  {depLinkDrag && (
                    <path
                      d={`M${depLinkDrag.fromX},${depLinkDrag.fromY}L${depLinkDrag.curX},${depLinkDrag.curY}`}
                      fill="none"
                      stroke="var(--brand-purple)"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                    />
                  )}
                </svg>
              )}

              {timelineItems.map((item) => {
                if (item.kind === "group") {
                  return (
                    <div
                      key={`tl-grp-${item.key}`}
                      style={{ height: `${ROW_H}px` }}
                      className="flex items-center border-b border-border/60 bg-surface/50 px-3 text-xs font-semibold text-foreground"
                    >
                      <span className="sticky left-3">{item.label}</span>
                    </div>
                  );
                }

                const row = item.seq.row!;
                const preview = dragPreview?.rowId === row.id ? dragPreview : null;
                const liveSpan = getBarSpanForRow(row, dateProp.id, endProp?.id);
                const startIdx = preview?.startIdx ?? liveSpan?.startIdx ?? null;
                const endIdx = preview?.endIdx ?? liveSpan?.endIdx ?? null;
                const accent = getRowAccentColor(doc, row);
                const vars = getNotionColorVars(accent);
                const barLeft = startIdx !== null ? (startIdx - rangeStart) * unitSpec.pxPerDay : 0;
                const barWidth =
                  startIdx !== null && endIdx !== null
                    ? Math.max(18, (endIdx - startIdx + 1) * unitSpec.pxPerDay)
                    : 0;
                const isDepHovered = depLinkDrag?.hoverRowId === row.id;
                const blockers = getRowBlockers(doc, row);

                return (
                  <div
                    key={row.id}
                    data-tl-row={row.id}
                    style={{ height: `${ROW_H}px` }}
                    className={`group flex border-b border-border/50 hover:bg-surface/40 ${
                      isDepHovered ? "bg-brand-purple-soft/50" : ""
                    }`}
                  >
                    {sideWidth > 0 && (
                      <div
                        data-tl-sidebar="true"
                        style={{ width: `${sideWidth}px`, minWidth: `${sideWidth}px` }}
                        className="sticky left-0 z-10 flex items-center border-r border-border/70 bg-card px-2.5 text-xs"
                      >
                        <div
                          style={{ paddingLeft: `${item.seq.depth * 14}px` }}
                          className="flex w-[195px] shrink-0 items-center gap-1"
                        >
                          {subTree &&
                            !groupProp &&
                            (item.seq.kidsCount > 0 || (onToggleSubOpen && !readOnlyMode)) && (
                              <button
                                type="button"
                                onClick={() => onToggleSubOpen?.(row.id)}
                                className={`inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground ${
                                  item.seq.kidsCount === 0 ? "opacity-0 group-hover:opacity-70" : ""
                                }`}
                              >
                                <PikaIcon
                                  icon={item.seq.open ? ChevronDownIcon : ChevronRightIcon}
                                  className="size-3"
                                />
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => onOpenRow(row.id)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 truncate text-left font-medium text-foreground hover:text-brand-purple"
                          >
                            {row.icon && <span className="shrink-0">{row.icon}</span>}
                            <span className="truncate">{row.title || "Untitled"}</span>
                          </button>
                          {blockers.length > 0 && (
                            <span
                              title={`Blocked by ${blockers.map((b) => b.title || "Untitled").join(", ")}`}
                              className="shrink-0 text-[10px] text-destructive"
                            >
                              !
                            </span>
                          )}
                        </div>
                        {extraSideCols.map((col) => (
                          <div key={col.id} className="w-[105px] shrink-0 truncate pl-2">
                            <DbCellValue
                              doc={doc}
                              row={row}
                              prop={col}
                              compact
                              readOnlyMode={readOnlyMode}
                              formulaCache={formulaCache}
                              externalDbs={externalDbs}
                              vaultFiles={vaultFiles}
                              onUpdateValue={onUpdateValue}
                              onOpenRow={onOpenRow}
                              onOpenVaultNote={() => {}}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      onClick={(e) => {
                        if (readOnlyMode || startIdx !== null) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const clickIdx =
                          rangeStart + Math.floor((e.clientX - rect.left) / unitSpec.pxPerDay);
                        const ymd = dayIndexToYmd(clickIdx);
                        onUpdateValue(row.id, dateProp.id, ymd);
                      }}
                      className={`relative flex-1 ${startIdx === null && !readOnlyMode ? "cursor-crosshair" : ""}`}
                      style={{ width: `${trackWidth}px` }}
                    >
                      {todayLeftPx >= 0 && todayLeftPx <= trackWidth && (
                        <div
                          style={{ left: `${todayLeftPx}px` }}
                          className="pointer-events-none absolute inset-y-0 z-0 w-px bg-destructive/65"
                        />
                      )}

                      {startIdx !== null && endIdx !== null ? (
                        <div
                          style={{
                            left: `${barLeft}px`,
                            width: `${barWidth}px`,
                            backgroundColor: vars.bg,
                            color: vars.fg,
                            borderColor: vars.fg,
                          }}
                          className="group/bar absolute top-1.5 z-10 flex h-7 items-center rounded-md border text-[11px] font-medium shadow-2xs select-none"
                        >
                          {!readOnlyMode && (
                            <button
                              type="button"
                              aria-label={`Resize start date for ${row.title || "Untitled"}`}
                              title="Drag or use Arrow Left/Right to change start date"
                              onPointerDown={(e) => startBarDrag(e, row, "left", startIdx, endIdx)}
                              onKeyDown={(e) => {
                                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const delta =
                                    (e.key === "ArrowLeft" ? -1 : 1) * (e.altKey ? 7 : 1);
                                  const nextStart = Math.min(endIdx, startIdx + delta);
                                  if (nextStart !== startIdx) {
                                    commitSpan(row.id, nextStart, endIdx);
                                    setTimelineNotice(
                                      `Start date updated to ${dayIndexToYmd(nextStart)}`,
                                    );
                                  }
                                }
                              }}
                              className="absolute inset-y-0 left-0 z-10 w-2 cursor-ew-resize rounded-l-md border-0 bg-transparent p-0 hover:bg-current/25 focus-visible:bg-current/25 focus-visible:outline-2 focus-visible:outline-brand-purple"
                            />
                          )}
                          <button
                            type="button"
                            onPointerDown={(e) => startBarDrag(e, row, "move", startIdx, endIdx)}
                            onClick={() => {
                              if (!barMovedRef.current) onOpenRow(row.id);
                            }}
                            onKeyDown={(e) => {
                              if (readOnlyMode) return;
                              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                                e.preventDefault();
                                e.stopPropagation();
                                const step = (e.key === "ArrowLeft" ? -1 : 1) * (e.altKey ? 7 : 1);
                                if (e.shiftKey) {
                                  const nextEnd = Math.max(startIdx, endIdx + step);
                                  commitSpan(row.id, startIdx, nextEnd);
                                  setTimelineNotice(
                                    `Resized ${row.title || "Untitled"} to end ${dayIndexToYmd(nextEnd)}`,
                                  );
                                } else {
                                  commitSpan(row.id, startIdx + step, endIdx + step);
                                  setTimelineNotice(
                                    `Moved ${row.title || "Untitled"} to ${dayIndexToYmd(startIdx + step)}`,
                                  );
                                }
                              }
                            }}
                            aria-label={`${row.title || "Untitled"} (${dayIndexToYmd(startIdx)} to ${dayIndexToYmd(endIdx)}). Press Enter to open, Arrow keys to move, Shift plus Arrow keys to resize.`}
                            title={`${row.title || "Untitled"} (${dayIndexToYmd(startIdx)} → ${dayIndexToYmd(endIdx)}) · Drag or use ←/→`}
                            className="flex h-full w-full cursor-grab items-center rounded-md border-0 bg-transparent px-2 text-left text-inherit active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-brand-purple"
                          >
                            <span
                              className={
                                barWidth < 52
                                  ? "ml-1.5 whitespace-nowrap text-foreground"
                                  : "truncate"
                              }
                            >
                              {row.icon ? `${row.icon} ` : ""}
                              {row.title || "Untitled"}
                            </span>
                          </button>
                          {!readOnlyMode && (
                            <button
                              type="button"
                              aria-label={`Resize end date for ${row.title || "Untitled"}`}
                              title="Drag or use Arrow Left/Right to change end date"
                              onPointerDown={(e) => startBarDrag(e, row, "right", startIdx, endIdx)}
                              onKeyDown={(e) => {
                                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const delta =
                                    (e.key === "ArrowLeft" ? -1 : 1) * (e.altKey ? 7 : 1);
                                  const nextEnd = Math.max(startIdx, endIdx + delta);
                                  if (nextEnd !== endIdx) {
                                    commitSpan(row.id, startIdx, nextEnd);
                                    setTimelineNotice(
                                      `End date updated to ${dayIndexToYmd(nextEnd)}`,
                                    );
                                  }
                                }
                              }}
                              className="absolute inset-y-0 right-0 z-10 w-2 cursor-ew-resize rounded-r-md border-0 bg-transparent p-0 hover:bg-current/25 focus-visible:bg-current/25 focus-visible:outline-2 focus-visible:outline-brand-purple"
                            />
                          )}
                          {!readOnlyMode && onLinkDependency && doc.deps && (
                            <button
                              type="button"
                              aria-label={`Link dependency from ${row.title || "item"}`}
                              title="Drag to another row to link dependency"
                              onPointerDown={(e) => {
                                const rowIdx = rowIndexMap.get(row.id) ?? 0;
                                startDepDotDrag(
                                  e,
                                  row.id,
                                  barLeft + barWidth + 4,
                                  rowIdx * ROW_H + ROW_H / 2,
                                );
                              }}
                              className="absolute -right-2.5 z-20 size-3 cursor-crosshair rounded-full border border-brand-purple bg-card opacity-0 transition-opacity group-hover/bar:opacity-100 group-focus-within/bar:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-purple"
                            />
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (readOnlyMode) onOpenRow(row.id);
                            else onUpdateValue(row.id, dateProp.id, todayYmd);
                          }}
                          className="absolute inset-y-1.5 left-3 cursor-pointer rounded px-2 text-[11px] text-muted-foreground/70 hover:bg-surface hover:text-brand-purple"
                        >
                          {readOnlyMode ? "No date" : "+ Schedule today"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const CHART_PALETTES: Record<NonNullable<DbChartConfig["palette"]>, readonly string[]> = {
  auto: [
    "var(--notion-t-purple)",
    "var(--notion-t-blue)",
    "var(--notion-t-green)",
    "var(--notion-t-orange)",
    "var(--notion-t-pink)",
    "var(--notion-t-red)",
    "var(--notion-t-yellow)",
    "var(--notion-t-gray)",
  ],
  mono: [
    "var(--foreground)",
    "oklch(0.45 0.01 280)",
    "oklch(0.58 0.01 280)",
    "oklch(0.7 0.01 280)",
    "oklch(0.8 0.01 280)",
  ],
  vivid: ["#7c3aed", "#2563eb", "#059669", "#d97706", "#db2777", "#dc2626", "#0891b2", "#4f46e5"],
  warm: ["#dc2626", "#ea580c", "#d97706", "#ca8a04", "#db2777", "#be123c"],
  cool: ["#2563eb", "#0891b2", "#0d9488", "#059669", "#4f46e5", "#7c3aed"],
};

const CHART_MAX_SERIES = 8;

function formatDateBucket(
  ymd: string,
  unit: NonNullable<DbChartConfig["xUnit"]>,
): { key: string; label: string; ord: string } {
  const [y, m] = [ymd.slice(0, 4), Number(ymd.slice(5, 7))];
  if (unit === "year") return { key: y, label: y, ord: y };
  if (unit === "month") {
    const dt = new Date(Number(y), (m || 1) - 1, 1);
    return {
      key: ymd.slice(0, 7),
      label: dt.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
      ord: ymd.slice(0, 7),
    };
  }
  if (unit === "week") {
    const dt = new Date(Number(y), (m || 1) - 1, Number(ymd.slice(8, 10)) || 1);
    dt.setDate(dt.getDate() - dt.getDay());
    const start = formatYmd(dt);
    return { key: start, label: `Wk ${start.slice(5)}`, ord: start };
  }
  return { key: ymd, label: ymd, ord: ymd };
}

export function DbChartView({
  doc,
  view,
  rows,
  hasActiveFilter = false,
  formulaCache,
  externalDbs,
  onUpdateView,
  onOpenRow,
  onClearFilters,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  rows: DbRow[];
  hasActiveFilter?: boolean;
  formulaCache: Map<string, FxValue>;
  externalDbs?: DbExternalDbMap;
  onUpdateView: (patch: Partial<DbView>) => void;
  onOpenRow?: (rowId: string) => void;
  onClearFilters?: () => void;
}) {
  const [drilldown, setDrilldown] = React.useState<{ label: string; rows: DbRow[] } | null>(null);

  const cfg: DbChartConfig = React.useMemo(
    () => ({
      kind: view.chart?.kind ?? "bar",
      xProp:
        view.chart?.xProp ??
        doc.props.find((p) => p.type === "status" || p.type === "select")?.id ??
        doc.props[0]?.id,
      yProp: view.chart?.yProp ?? "count",
      agg: view.chart?.agg ?? "count",
      groupProp: view.chart?.groupProp,
      xUnit: view.chart?.xUnit ?? "month",
      byGroup: view.chart?.byGroup,
      sort: view.chart?.sort ?? "default",
      omitEmpty: view.chart?.omitEmpty,
      palette: view.chart?.palette ?? "auto",
      height: view.chart?.height ?? "medium",
      showLegend: view.chart?.showLegend !== false,
      showValues: view.chart?.showValues !== false,
      showGrid: view.chart?.showGrid !== false,
    }),
    [doc.props, view.chart],
  );

  const xProp = doc.props.find((p) => p.id === cfg.xProp) ?? doc.props[0];
  const numericProps = React.useMemo(
    () =>
      doc.props.filter((p) => {
        const eff = effectivePropType(doc, p, formulaCache, externalDbs);
        return eff === "number" || eff === "unique_id";
      }),
    [doc, externalDbs, formulaCache],
  );
  const yProp = numericProps.find((p) => p.id === cfg.yProp) ?? null;
  const seriesProp =
    cfg.kind !== "donut" && cfg.groupProp && cfg.groupProp !== xProp?.id
      ? (doc.props.find((p) => p.id === cfg.groupProp) ?? null)
      : null;

  const isXDate = xProp && effectivePropType(doc, xProp, formulaCache, externalDbs) === "date";
  const paletteColors = CHART_PALETTES[cfg.palette ?? "auto"];

  const { chartRows, seriesList } = React.useMemo(() => {
    if (!xProp)
      return {
        chartRows: [],
        seriesList: [] as Array<{ key: string; label: string; color: string }>,
      };

    const extractKeys = (
      row: DbRow,
      prop: DbProperty,
    ): Array<{ key: string; label: string; color?: string; ord?: string | number }> => {
      const val = getRowPropValue(doc, row, prop, formulaCache, undefined, externalDbs);
      if (cfg.byGroup && prop.type === "status") {
        const opt = getPropOption(prop, val);
        if (!opt) return [];
        const g = opt.group ?? "todo";
        const colMap: Record<DbStatusGroup, DbOptionColor> = {
          todo: "default",
          doing: "blue",
          done: "green",
        };
        return [
          {
            key: `g:${g}`,
            label: DB_STATUS_GROUP_LABELS[g],
            color: getNotionColorVars(colMap[g]).fg,
            ord: ["todo", "doing", "done"].indexOf(g),
          },
        ];
      }
      if (isOptionProp(prop.type)) {
        const ids = Array.isArray(val) ? val.map(String) : val ? [String(val)] : [];
        return ids
          .map((id) => {
            const idx = (prop.options ?? []).findIndex((o) => o.id === id);
            const opt = prop.options?.[idx];
            return opt
              ? {
                  key: `o:${id}`,
                  label: opt.name,
                  color: getNotionColorVars(opt.color).fg,
                  ord: idx,
                }
              : null;
          })
          .filter((x): x is { key: string; label: string; color: string; ord: number } =>
            Boolean(x),
          );
      }
      if (prop.type === "relation") {
        const rels = getRelationRows(doc, row, prop, externalDbs);
        return rels.map((r) => ({ key: `r:${r.id}`, label: r.title || "Untitled" }));
      }
      if (prop.type === "files") {
        return getFileItems(val).map((f) => ({ key: `f:${f.name}`, label: f.name }));
      }
      if (prop.type === "person" || prop.type === "created_by" || prop.type === "last_edited_by") {
        const ids = Array.isArray(val) ? val.map(String) : [];
        return ids.map((id) => ({ key: `u:${id}`, label: getPersonName(doc, id) }));
      }
      const eff = effectivePropType(doc, prop, formulaCache, externalDbs);
      if (eff === "date") {
        const r = parseDateRangeValue(val);
        const ymd =
          r?.start.slice(0, 10) ??
          (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val) ? val.slice(0, 10) : "");
        return ymd ? [formatDateBucket(ymd, cfg.xUnit ?? "month")] : [];
      }
      if (eff === "checkbox") {
        return [
          { key: val ? "b:1" : "b:0", label: val ? "Checked" : "Unchecked", ord: val ? 0 : 1 },
        ];
      }
      const text = getPropDisplayText(doc, row, prop, formulaCache, externalDbs).trim();
      return text ? [{ key: `t:${text}`, label: text }] : [];
    };

    const aggVal = (nums: number[], count: number) => {
      if (!yProp || cfg.agg === "count") return count;
      if (nums.length === 0) return 0;
      if (cfg.agg === "avg")
        return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
      if (cfg.agg === "min") return Math.min(...nums);
      if (cfg.agg === "max") return Math.max(...nums);
      return Number(nums.reduce((a, b) => a + b, 0).toFixed(2));
    };

    const cats = new Map<
      string,
      {
        key: string;
        label: string;
        color: string;
        ord?: string | number;
        empty?: boolean;
        rows: DbRow[];
        nums: number[];
        bySer: Map<string, { nums: number[]; count: number }>;
      }
    >();
    const seriesMap = new Map<
      string,
      { key: string; label: string; color: string; ord?: string | number; count: number }
    >();

    for (const row of rows) {
      const numRaw =
        yProp && cfg.agg !== "count"
          ? getRowPropValue(doc, row, yProp, formulaCache, undefined, externalDbs)
          : 1;
      const num =
        yProp && cfg.agg !== "count"
          ? typeof numRaw === "number"
            ? numRaw
            : Number(String(numRaw ?? "").replace(/[,₹$₩%\s]/g, ""))
          : 1;
      if (
        yProp &&
        cfg.agg !== "count" &&
        (numRaw == null || numRaw === "" || !Number.isFinite(num))
      ) {
        continue;
      }

      let xs = extractKeys(row, xProp);
      if (xs.length === 0) {
        if (cfg.omitEmpty) continue;
        xs = [{ key: "__empty__", label: `No ${xProp.name}` }];
      }

      const ss = seriesProp
        ? extractKeys(row, seriesProp)
        : [{ key: "value", label: yProp ? `${yProp.name}` : "Count" }];
      const serItems =
        ss.length > 0 ? ss : [{ key: "__ser_empty__", label: `No ${seriesProp?.name ?? ""}` }];

      for (const x of xs) {
        let cat = cats.get(x.key);
        if (!cat) {
          cat = {
            key: x.key,
            label: x.label,
            color: x.color ?? paletteColors[cats.size % paletteColors.length],
            ord: x.ord,
            empty: x.key === "__empty__",
            rows: [],
            nums: [],
            bySer: new Map(),
          };
          cats.set(x.key, cat);
        }
        cat.rows.push(row);
        cat.nums.push(num);
        for (const s of serItems) {
          if (!seriesMap.has(s.key)) {
            seriesMap.set(s.key, {
              key: s.key,
              label: s.label,
              color: s.color ?? paletteColors[seriesMap.size % paletteColors.length],
              ord: s.ord,
              count: 0,
            });
          }
          seriesMap.get(s.key)!.count++;
          const cell = cat.bySer.get(s.key) ?? { nums: [], count: 0 };
          cell.nums.push(num);
          cell.count++;
          cat.bySer.set(s.key, cell);
        }
      }
    }

    // Fold >8 series into Other
    let finalSeries = Array.from(seriesMap.values());
    let foldedKeys = new Set<string>();
    if (finalSeries.length > CHART_MAX_SERIES) {
      const sortedByCount = [...finalSeries].sort((a, b) => b.count - a.count);
      const keepSet = new Set(sortedByCount.slice(0, CHART_MAX_SERIES - 1).map((s) => s.key));
      foldedKeys = new Set(finalSeries.filter((s) => !keepSet.has(s.key)).map((s) => s.key));
      finalSeries = [
        ...finalSeries.filter((s) => keepSet.has(s.key)),
        { key: "__other__", label: "Other", color: "var(--muted-foreground)", count: 0 },
      ];
    }

    const built = Array.from(cats.values()).map((cat) => {
      const total = aggVal(cat.nums, cat.rows.length);
      const entry: Record<string, string | number | DbRow[] | undefined> & {
        name: string;
        value: number;
        fill: string;
        __rows: DbRow[];
        __ord?: string | number;
      } = {
        name: cat.label,
        value: total,
        fill: cfg.palette && cfg.palette !== "auto" ? paletteColors[0] : cat.color,
        __rows: Array.from(new Set(cat.rows)),
        __ord: cat.ord,
      };
      if (seriesProp) {
        const otherNums: number[] = [];
        let otherCount = 0;
        for (const [sk, cell] of cat.bySer.entries()) {
          if (foldedKeys.has(sk)) {
            otherNums.push(...cell.nums);
            otherCount += cell.count;
          } else {
            entry[sk] = aggVal(cell.nums, cell.count);
          }
        }
        if (foldedKeys.size > 0) entry.__other__ = aggVal(otherNums, otherCount);
      }
      return entry;
    });

    if (cfg.sort === "val_desc") built.sort((a, b) => b.value - a.value);
    else if (cfg.sort === "val_asc") built.sort((a, b) => a.value - b.value);
    else if (cfg.sort === "label_asc") built.sort((a, b) => a.name.localeCompare(b.name));
    else if (cfg.sort === "label_desc") built.sort((a, b) => b.name.localeCompare(a.name));
    else {
      built.sort((a, b) => {
        if (a.__ord != null && b.__ord != null) {
          return a.__ord < b.__ord ? -1 : a.__ord > b.__ord ? 1 : 0;
        }
        return 0;
      });
    }

    return { chartRows: built, seriesList: finalSeries };
  }, [
    cfg.agg,
    cfg.byGroup,
    cfg.omitEmpty,
    cfg.palette,
    cfg.sort,
    cfg.xUnit,
    doc,
    externalDbs,
    formulaCache,
    paletteColors,
    rows,
    seriesProp,
    xProp,
    yProp,
  ]);

  const heightClass = cfg.height === "compact" ? "h-56" : cfg.height === "tall" ? "h-96" : "h-72";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 pb-2.5 text-xs">
        <NativeSelect
          size="sm"
          aria-label="Chart type"
          value={cfg.kind}
          onChange={(e) =>
            onUpdateView({ chart: { ...cfg, kind: e.target.value as DbChartConfig["kind"] } })
          }
          className="h-7 text-xs"
        >
          <NativeSelectOption value="bar">Bar</NativeSelectOption>
          <NativeSelectOption value="hbar">H-Bar</NativeSelectOption>
          <NativeSelectOption value="line">Line</NativeSelectOption>
          <NativeSelectOption value="donut">Donut</NativeSelectOption>
        </NativeSelect>

        <div className="flex items-center gap-1">
          <span className="text-muted-foreground">Group:</span>
          <NativeSelect
            size="sm"
            aria-label="X-axis property"
            value={xProp?.id ?? ""}
            onChange={(e) => onUpdateView({ chart: { ...cfg, xProp: e.target.value } })}
            className="h-7 text-xs"
          >
            {doc.props.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        {isXDate && (
          <NativeSelect
            size="sm"
            aria-label="Date unit"
            value={cfg.xUnit ?? "month"}
            onChange={(e) =>
              onUpdateView({
                chart: { ...cfg, xUnit: e.target.value as DbChartConfig["xUnit"] },
              })
            }
            className="h-7 text-xs"
          >
            <NativeSelectOption value="day">Day</NativeSelectOption>
            <NativeSelectOption value="week">Week</NativeSelectOption>
            <NativeSelectOption value="month">Month</NativeSelectOption>
            <NativeSelectOption value="year">Year</NativeSelectOption>
          </NativeSelect>
        )}

        {cfg.kind !== "donut" && (
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">Stack:</span>
            <NativeSelect
              size="sm"
              aria-label="Stack series property"
              value={cfg.groupProp ?? ""}
              onChange={(e) =>
                onUpdateView({ chart: { ...cfg, groupProp: e.target.value || undefined } })
              }
              className="h-7 text-xs"
            >
              <NativeSelectOption value="">None</NativeSelectOption>
              {doc.props
                .filter((p) => p.id !== xProp?.id)
                .map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </div>
        )}

        <div className="flex items-center gap-1">
          <span className="text-muted-foreground">Metric:</span>
          <NativeSelect
            size="sm"
            aria-label="Aggregation metric"
            value={cfg.agg}
            onChange={(e) =>
              onUpdateView({ chart: { ...cfg, agg: e.target.value as DbChartConfig["agg"] } })
            }
            className="h-7 text-xs"
          >
            <NativeSelectOption value="count">Count</NativeSelectOption>
            <NativeSelectOption value="sum">Sum</NativeSelectOption>
            <NativeSelectOption value="avg">Average</NativeSelectOption>
            <NativeSelectOption value="min">Min</NativeSelectOption>
            <NativeSelectOption value="max">Max</NativeSelectOption>
          </NativeSelect>
          {cfg.agg !== "count" && numericProps.length > 0 && (
            <NativeSelect
              size="sm"
              aria-label="Y-axis numeric property"
              value={yProp?.id ?? numericProps[0]?.id ?? ""}
              onChange={(e) => onUpdateView({ chart: { ...cfg, yProp: e.target.value } })}
              className="h-7 text-xs"
            >
              {numericProps.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </div>

        <NativeSelect
          size="sm"
          aria-label="Chart sort"
          value={cfg.sort ?? "default"}
          onChange={(e) =>
            onUpdateView({ chart: { ...cfg, sort: e.target.value as DbChartConfig["sort"] } })
          }
          className="h-7 text-xs"
        >
          <NativeSelectOption value="default">Sort: Default</NativeSelectOption>
          <NativeSelectOption value="val_desc">Value (High → Low)</NativeSelectOption>
          <NativeSelectOption value="val_asc">Value (Low → High)</NativeSelectOption>
          <NativeSelectOption value="label_asc">Label (A → Z)</NativeSelectOption>
          <NativeSelectOption value="label_desc">Label (Z → A)</NativeSelectOption>
        </NativeSelect>

        <NativeSelect
          size="sm"
          aria-label="Chart palette"
          value={cfg.palette ?? "auto"}
          onChange={(e) =>
            onUpdateView({
              chart: { ...cfg, palette: e.target.value as DbChartConfig["palette"] },
            })
          }
          className="h-7 text-xs"
        >
          <NativeSelectOption value="auto">Palette: Auto</NativeSelectOption>
          <NativeSelectOption value="vivid">Palette: Vivid</NativeSelectOption>
          <NativeSelectOption value="cool">Palette: Cool</NativeSelectOption>
          <NativeSelectOption value="warm">Palette: Warm</NativeSelectOption>
          <NativeSelectOption value="mono">Palette: Monochrome</NativeSelectOption>
        </NativeSelect>

        <label className="flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground hover:bg-surface/60">
          <Checkbox
            checked={Boolean(cfg.omitEmpty)}
            onCheckedChange={(checked) =>
              onUpdateView({ chart: { ...cfg, omitEmpty: Boolean(checked) } })
            }
          />
          <span>Omit empty</span>
        </label>
      </div>

      {rows.length === 0 ? (
        <DbEmptyState
          hasActiveFilter={hasActiveFilter}
          itemLabel="data point"
          onClearFilters={onClearFilters}
          className="py-8"
        />
      ) : chartRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
          <p className="text-xs font-medium text-foreground">No chart data to plot</p>
          <p className="max-w-xs text-[11px] leading-relaxed text-muted-foreground">
            The current rows don&apos;t have values for this chart configuration yet. Try a
            different X-axis, date unit, or add values to the plotted property.
          </p>
        </div>
      ) : (
        <ChartContainer config={{}} className={`${heightClass} w-full`}>
          {cfg.kind === "bar" ? (
            <BarChart data={chartRows} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
              {cfg.showGrid !== false && <CartesianGrid strokeDasharray="3 3" vertical={false} />}
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {seriesProp && cfg.showLegend !== false && <Legend />}
              {seriesProp ? (
                seriesList.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    stackId="stack"
                    fill={s.color}
                    radius={[3, 3, 0, 0]}
                    onClick={(item) => {
                      const matchedRows = (item?.payload as { __rows?: DbRow[] } | undefined)
                        ?.__rows;
                      if (matchedRows)
                        setDrilldown({
                          label: String(item.payload?.name ?? s.label),
                          rows: matchedRows,
                        });
                    }}
                  />
                ))
              ) : (
                <Bar
                  dataKey="value"
                  radius={[6, 6, 0, 0]}
                  onClick={(item) => {
                    const matchedRows = (item?.payload as { __rows?: DbRow[] } | undefined)?.__rows;
                    if (matchedRows)
                      setDrilldown({ label: String(item.payload?.name ?? ""), rows: matchedRows });
                  }}
                >
                  {cfg.showValues !== false && (
                    <LabelList dataKey="value" position="top" fontSize={10} />
                  )}
                  {chartRows.map((entry, idx) => (
                    <Cell key={entry.name} fill={paletteColors[idx % paletteColors.length]} />
                  ))}
                </Bar>
              )}
            </BarChart>
          ) : cfg.kind === "hbar" ? (
            <BarChart
              data={chartRows}
              layout="vertical"
              margin={{ top: 10, right: 20, left: 20, bottom: 4 }}
            >
              {cfg.showGrid !== false && <CartesianGrid strokeDasharray="3 3" horizontal={false} />}
              <XAxis type="number" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis
                dataKey="name"
                type="category"
                tickLine={false}
                axisLine={false}
                fontSize={11}
                width={100}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              {seriesProp && cfg.showLegend !== false && <Legend />}
              {seriesProp ? (
                seriesList.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    stackId="stack"
                    fill={s.color}
                    radius={[0, 3, 3, 0]}
                  />
                ))
              ) : (
                <Bar
                  dataKey="value"
                  radius={[0, 6, 6, 0]}
                  onClick={(item) => {
                    const matchedRows = (item?.payload as { __rows?: DbRow[] } | undefined)?.__rows;
                    if (matchedRows)
                      setDrilldown({ label: String(item.payload?.name ?? ""), rows: matchedRows });
                  }}
                >
                  {chartRows.map((entry, idx) => (
                    <Cell key={entry.name} fill={paletteColors[idx % paletteColors.length]} />
                  ))}
                </Bar>
              )}
            </BarChart>
          ) : cfg.kind === "line" ? (
            <LineChart data={chartRows} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
              {cfg.showGrid !== false && <CartesianGrid strokeDasharray="3 3" vertical={false} />}
              <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} />
              <ChartTooltip content={<ChartTooltipContent />} />
              {seriesProp ? (
                seriesList.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                ))
              ) : (
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={paletteColors[0]}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              )}
            </LineChart>
          ) : (
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent />} />
              {cfg.showLegend !== false && <Legend />}
              <Pie
                data={chartRows}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={96}
                paddingAngle={2}
                onClick={(entry) => {
                  const matchedRows = (entry as { __rows?: DbRow[] } | undefined)?.__rows;
                  if (matchedRows)
                    setDrilldown({ label: String(entry?.name ?? ""), rows: matchedRows });
                }}
              >
                {chartRows.map((entry, idx) => (
                  <Cell key={entry.name} fill={paletteColors[idx % paletteColors.length]} />
                ))}
              </Pie>
            </PieChart>
          )}
        </ChartContainer>
      )}

      {/* Drilldown Modal */}
      <Dialog open={Boolean(drilldown)} onOpenChange={(o) => !o && setDrilldown(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {drilldown?.label} ({drilldown?.rows.length ?? 0} rows)
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {(drilldown?.rows ?? []).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setDrilldown(null);
                  onOpenRow?.(r.id);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border/60 bg-surface/40 px-3 py-2 text-left text-xs hover:border-brand-purple/40 hover:text-brand-purple"
              >
                <span>{r.icon || "📄"}</span>
                <span className="truncate font-medium">{r.title || "Untitled"}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function DbFormView({
  doc,
  view,
  externalDbs,
  vaultFiles = [],
  onUpdateView,
  onAddProperty,
  onSubmitNewRow,
  onOpenRow,
}: {
  doc: ModusDatabaseDoc;
  view: DbView;
  externalDbs?: DbExternalDbMap;
  vaultFiles?: VaultFileRecord[];
  onUpdateView?: (patch: Partial<DbView>) => void;
  onAddProperty?: (type: DbProperty["type"], name?: string) => DbProperty | null;
  onSubmitNewRow: (title: string, preset: Record<string, DbPropValue>) => DbRow | void;
  onOpenRow?: (rowId: string) => void;
}) {
  const [mode, setMode] = React.useState<"fill" | "build">("fill");
  const [titleVal, setTitleVal] = React.useState("");
  const [values, setValues] = React.useState<Record<string, DbPropValue>>({});
  const [errorMsg, setErrorMsg] = React.useState("");
  const [submittedRow, setSubmittedRow] = React.useState<DbRow | null | "ok">(null);
  const [draftTimestamp] = React.useState(() => new Date().toISOString());

  const candidateProps = React.useMemo(
    () => doc.props.filter((p) => p.type === "title" || !DB_READONLY_PROPS.has(p.type)),
    [doc.props],
  );

  const configuredFields = React.useMemo<DbFormField[]>(() => {
    const fields = view.form?.fields;
    if (fields && fields.length > 0) {
      return fields.filter((f) => candidateProps.some((p) => p.id === f.prop));
    }
    return candidateProps.map((p) => ({ prop: p.id, required: p.type === "title" }));
  }, [candidateProps, view.form]);

  const includedPropIds = new Set(configuredFields.map((f) => f.prop));
  const missingCandidateProps = candidateProps.filter((p) => !includedPropIds.has(p.id));

  const updateFields = (fields: DbFormField[]) => {
    onUpdateView?.({
      form: { ...view.form, fields },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of configuredFields) {
      if (!f.required) continue;
      const p = doc.props.find((x) => x.id === f.prop);
      if (!p) continue;
      if (p.type === "title" && !titleVal.trim()) {
        setErrorMsg(`Please fill out "${f.label || p.name}".`);
        return;
      }
      if (p.type !== "title") {
        const v = values[p.id];
        const empty = v == null || v === "" || (Array.isArray(v) && v.length === 0);
        if (empty) {
          setErrorMsg(`Please fill out "${f.label || p.name}".`);
          return;
        }
      }
    }
    setErrorMsg("");
    const created = onSubmitNewRow(titleVal.trim() || "Untitled submission", values);
    setTitleVal("");
    setValues({});
    setSubmittedRow(created ?? "ok");
  };

  if (submittedRow && mode === "fill") {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <span className="flex size-11 items-center justify-center rounded-full bg-success/12 text-success">
          <PikaIcon icon={CheckTickCircleIcon} className="size-6" aria-hidden="true" />
        </span>
        <h3 className="font-heading text-lg font-semibold text-foreground">Response recorded</h3>
        <p className="text-xs text-muted-foreground">
          Your entry has been saved directly into <strong>{doc.title}</strong>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {typeof submittedRow === "object" && onOpenRow && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenRow(submittedRow.id)}
              className="h-8 text-xs"
            >
              Open created row
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => setSubmittedRow(null)}
            className="h-8 rounded-lg bg-brand-purple text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
          >
            Submit another response
          </Button>
        </div>
      </div>
    );
  }

  // Synthesize transient draft row so DbCellValue works identically inside Form
  const draftRow: DbRow = {
    id: "__form_draft__",
    title: titleVal,
    props: values,
    body: "",
    createdAt: draftTimestamp,
    updatedAt: draftTimestamp,
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3">
      {onUpdateView && (
        <div className="flex items-center justify-between rounded-xl border border-border/75 bg-surface/50 px-3 py-1.5 text-xs">
          <span className="font-medium text-muted-foreground">Form mode</span>
          <div className="flex items-center gap-1 rounded-lg bg-card p-0.5">
            <button
              type="button"
              onClick={() => setMode("fill")}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                mode === "fill"
                  ? "bg-brand-purple text-brand-purple-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Fill
            </button>
            <button
              type="button"
              onClick={() => setMode("build")}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                mode === "build"
                  ? "bg-brand-purple text-brand-purple-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Build
            </button>
          </div>
        </div>
      )}

      {mode === "build" && onUpdateView ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
          <div className="space-y-2 border-b border-border/60 pb-3">
            <Input
              value={view.form?.title ?? ""}
              onChange={(e) => onUpdateView({ form: { ...view.form, title: e.target.value } })}
              placeholder={`${doc.title} Form`}
              className="font-heading text-base font-semibold"
            />
            <Input
              value={view.form?.description ?? ""}
              onChange={(e) =>
                onUpdateView({ form: { ...view.form, description: e.target.value } })
              }
              placeholder="Form description…"
              className="text-xs"
            />
          </div>

          <div className="space-y-2">
            {configuredFields.map((field, idx) => {
              const prop = doc.props.find((p) => p.id === field.prop);
              if (!prop) return null;
              return (
                <div
                  key={field.prop}
                  className="flex flex-col gap-2 rounded-xl border border-border/75 bg-surface/40 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {prop.name}{" "}
                      <span className="font-normal text-muted-foreground">
                        ({DB_PROP_LABELS[prop.type]})
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...configuredFields];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          updateFields(next);
                        }}
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-card disabled:opacity-35"
                      >
                        <PikaIcon icon={ArrowUpIcon} className="size-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === configuredFields.length - 1}
                        onClick={() => {
                          const next = [...configuredFields];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          updateFields(next);
                        }}
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-card disabled:opacity-35"
                      >
                        <PikaIcon icon={ArrowDownIcon} className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateFields(configuredFields.filter((f) => f.prop !== field.prop))
                        }
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-destructive"
                      >
                        <PikaIcon icon={MultipleCrossCancelIcon} className="size-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      value={field.label ?? ""}
                      onChange={(e) =>
                        updateFields(
                          configuredFields.map((f) =>
                            f.prop === field.prop ? { ...f, label: e.target.value } : f,
                          ),
                        )
                      }
                      placeholder={`Custom label (${prop.name})`}
                      className="h-7 bg-card text-xs"
                    />
                    <Input
                      value={field.description ?? ""}
                      onChange={(e) =>
                        updateFields(
                          configuredFields.map((f) =>
                            f.prop === field.prop ? { ...f, description: e.target.value } : f,
                          ),
                        )
                      }
                      placeholder="Helper hint…"
                      className="h-7 bg-card text-xs"
                    />
                  </div>
                  <label className="flex w-fit cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Checkbox
                      checked={Boolean(field.required)}
                      onCheckedChange={(c) =>
                        updateFields(
                          configuredFields.map((f) =>
                            f.prop === field.prop ? { ...f, required: Boolean(c) } : f,
                          ),
                        )
                      }
                    />
                    <span>Required field</span>
                  </label>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
            {missingCandidateProps.length > 0 && (
              <NativeSelect
                size="sm"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  updateFields([...configuredFields, { prop: e.target.value }]);
                }}
                className="h-8 text-xs"
              >
                <NativeSelectOption value="">+ Add existing field…</NativeSelectOption>
                {missingCandidateProps.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {p.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
            {onAddProperty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const created = onAddProperty("text");
                  if (created) updateFields([...configuredFields, { prop: created.id }]);
                }}
                className="h-8 gap-1 text-xs"
              >
                <PikaIcon icon={PlusIcon} className="size-3.5" />
                <span>Create text field</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-6 shadow-xs"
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

          {errorMsg && (
            <p
              id="db-form-error"
              role="alert"
              aria-live="polite"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              {errorMsg}
            </p>
          )}

          {configuredFields.map((field) => {
            const prop = doc.props.find((p) => p.id === field.prop);
            if (!prop) return null;
            const inputId = `db-form-${prop.id}`;
            const displayLabel = field.label || prop.name;
            const isMissingRequired = Boolean(
              errorMsg && field.required && prop.type === "title" && !titleVal.trim(),
            );
            return (
              <div key={prop.id} className="space-y-1.5">
                <label htmlFor={inputId} className="block text-xs font-medium text-foreground">
                  {displayLabel} {field.required && <span className="text-destructive">*</span>}
                </label>
                {field.description && (
                  <p className="text-[11px] text-muted-foreground">{field.description}</p>
                )}
                {prop.type === "title" ? (
                  <Input
                    id={inputId}
                    value={titleVal}
                    aria-invalid={field.required ? isMissingRequired : undefined}
                    aria-describedby={isMissingRequired ? "db-form-error" : undefined}
                    onChange={(e) => setTitleVal(e.target.value)}
                    placeholder="Enter title…"
                    className="text-sm"
                  />
                ) : (
                  <div className="rounded-lg border border-input bg-background px-2.5 py-1.5">
                    <DbCellValue
                      doc={doc}
                      row={draftRow}
                      prop={prop}
                      externalDbs={externalDbs}
                      vaultFiles={vaultFiles}
                      onUpdateValue={(_rid, propId, nextVal) =>
                        setValues((prev) => ({ ...prev, [propId]: nextVal }))
                      }
                      onOpenVaultNote={() => {}}
                    />
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between border-t border-border/60 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTitleVal("");
                setValues({});
                setErrorMsg("");
              }}
              className="text-xs text-muted-foreground"
            >
              Clear form
            </Button>
            <Button
              type="submit"
              className="rounded-lg bg-brand-purple px-5 text-xs font-medium text-brand-purple-foreground hover:bg-brand-purple/90"
            >
              Submit
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function DbFeedView({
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
  onOpenVaultNote,
  onExecuteButton,
  onUpdatePeople,
  onCreateLinkedRow,
  onClearFilters,
}: {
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
  onAddRow: () => void;
  onOpenRow: (rowId: string) => void;
  onDuplicateRow?: (rowId: string) => void;
  onDeleteRow?: (rowId: string) => void;
  onOpenVaultNote: (target: string) => void;
  onExecuteButton?: (rowId: string, prop: DbProperty) => void;
  onUpdatePeople?: (people: DbPerson[], defaultPersonId?: string) => void;
  onCreateLinkedRow?: (targetDbPath: string, title: string) => DbRow | null;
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
        className="group flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-brand-purple/40"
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
          <div className="flex items-center gap-1.5">
            <time
              dateTime={row.updatedAt}
              className="shrink-0 text-[11px] tabular-nums text-muted-foreground"
            >
              {new Date(row.updatedAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </time>
            <div className="opacity-0 transition-opacity group-hover:opacity-100">
              <DbRowActionsMenu
                row={row}
                doc={doc}
                readOnlyMode={readOnlyMode}
                onOpenRow={onOpenRow}
                onDuplicateRow={onDuplicateRow}
                onDeleteRow={onDeleteRow}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shownProps.map((prop) => {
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
              <div key={prop.id} className="inline-flex items-center gap-1 text-xs">
                <span className="text-[11px] text-muted-foreground">{prop.name}:</span>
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
          onAddRow={readOnlyMode ? undefined : onAddRow}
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

      {!readOnlyMode && (
        <Button
          type="button"
          variant="outline"
          onClick={onAddRow}
          className="h-9 gap-1.5 border-dashed text-xs text-muted-foreground hover:text-brand-purple"
        >
          <PikaIcon icon={PlusIcon} className="size-3.5" aria-hidden="true" />
          <span>Add update</span>
        </Button>
      )}
    </div>
  );
}
